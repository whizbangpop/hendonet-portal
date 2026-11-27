// Server-side sessions. The browser holds a random token in an httpOnly
// cookie; the database holds its hash and who it belongs to. Ending a
// session (sign-out here, or a logout from authentik) deletes or revokes
// the row, so the cookie stops working everywhere straight away.

import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { envInt, isSecureOrigin } from "@/lib/env";
import type { SamlIdentity } from "@/lib/saml";

export function sessionCookieName() {
  // __Host- cookies can only be set over HTTPS, for this exact host.
  return isSecureOrigin() ? "__Host-portal_session" : "portal_session";
}

export function sessionMaxAgeSeconds() {
  return envInt("SESSION_MAX_AGE_HOURS", 12) * 60 * 60;
}

export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: isSecureOrigin(),
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(identity: SamlIdentity & { image?: string | null }) {
  const token = randomBytes(32).toString("base64url");
  const maxAge = sessionMaxAgeSeconds();

  await prisma.session.create({
    data: {
      id: hashToken(token),
      userId: identity.username,
      nameId: identity.nameId,
      nameIdFormat: identity.nameIdFormat,
      sessionIndex: identity.sessionIndex,
      name: identity.name,
      email: identity.email,
      image: identity.image ?? null,
      groups: JSON.stringify(identity.groups),
      expiresAt: new Date(Date.now() + maxAge * 1000),
    },
  });

  // Tidy up: expired and revoked rows are no use to anyone.
  prisma.session
    .deleteMany({ where: { OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { not: null } }] } })
    .catch(() => {});

  return { token, maxAge };
}

export async function findSession(token: string | undefined) {
  if (!token) return null;
  const row = await prisma.session.findUnique({ where: { id: hashToken(token) } });
  if (!row || row.revokedAt || row.expiresAt < new Date()) return null;
  return row;
}

export async function deleteSession(token: string | undefined) {
  if (!token) return null;
  const id = hashToken(token);
  const row = await prisma.session.findUnique({ where: { id } });
  if (row) await prisma.session.delete({ where: { id } }).catch(() => {});
  return row;
}

// Called when authentik tells us a session has ended. With a SessionIndex
// only that sign-in ends; without one, all of that person's sessions do.
export async function revokeSessionsFor(nameId: string, sessionIndex?: string | null) {
  const result = await prisma.session.updateMany({
    where: { nameId, revokedAt: null, ...(sessionIndex ? { sessionIndex } : {}) },
    data: { revokedAt: new Date() },
  });
  return result.count;
}
