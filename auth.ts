// Sign-in state for server components, route handlers and server actions.
// Same shape as before (session.user.id / name / email / image / groups),
// now backed by SAML sign-in through authentik.

import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cookieOptions, deleteSession, findSession, sessionCookieName } from "@/lib/session";
import { getSaml, safeReturnPath } from "@/lib/saml";

export type PortalSession = {
  user: {
    id: string; // authentik username
    username: string;
    name: string | null;
    email: string | null;
    image: string | null;
    groups: string[];
    nameId: string;
  };
  expires: string;
};

export const auth = cache(async (): Promise<PortalSession | null> => {
  const store = await cookies();
  const row = await findSession(store.get(sessionCookieName())?.value);
  if (!row) return null;

  let groups: string[] = [];
  try {
    groups = JSON.parse(row.groups);
  } catch {}

  return {
    user: {
      id: row.userId,
      username: row.userId,
      name: row.name,
      email: row.email,
      image: row.image,
      groups,
      nameId: row.nameId,
    },
    expires: row.expiresAt.toISOString(),
  };
});

export function signInUrl(returnTo = "/") {
  return `/api/auth/saml/login?callbackUrl=${encodeURIComponent(safeReturnPath(returnTo))}`;
}

// Ends the portal session, then asks authentik to end its side too (SAML
// Single Logout). Whether that also signs you out of authentik and other
// apps is set by the provider's invalidation flow in authentik. Falls back
// to a local sign-out if authentik can't be reached.
export async function signOutEverywhere(): Promise<never> {
  const store = await cookies();
  const name = sessionCookieName();
  const row = await deleteSession(store.get(name)?.value);
  store.set(name, "", cookieOptions(0));

  let logoutUrl: string | null = null;
  if (row && process.env.SAML_SINGLE_LOGOUT !== "false") {
    try {
      const saml = await getSaml();
      logoutUrl = await saml.getLogoutUrlAsync(
        {
          issuer: saml.options.issuer,
          nameID: row.nameId,
          nameIDFormat: row.nameIdFormat ?? "urn:oasis:names:tc:SAML:2.0:nameid-format:persistent",
          sessionIndex: row.sessionIndex ?? undefined,
        },
        "/signin?signedOut=1",
        {}
      );
    } catch (err) {
      console.error("[auth] couldn't build the SAML logout request, signing out locally:", err);
    }
  }

  redirect(logoutUrl ?? "/signin?signedOut=1");
}
