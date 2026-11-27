import { NextResponse } from "next/server";
import { getSaml, identityFromProfile, safeReturnPath } from "@/lib/saml";
import { cookieOptions, createSession, sessionCookieName } from "@/lib/session";
import { lookupAvatar } from "@/lib/authentik";
import { appUrl } from "@/lib/env";

// Assertion Consumer Service: authentik posts the signed SAML response here.
export async function POST(req: Request) {
  const base = appUrl();
  const fail = (code: string) => NextResponse.redirect(new URL(`/signin?error=${code}`, base), { status: 303 });

  const form = await req.formData().catch(() => null);
  const SAMLResponse = form?.get("SAMLResponse");
  if (typeof SAMLResponse !== "string") return fail("missing");

  let result;
  try {
    const saml = await getSaml();
    result = await saml.validatePostResponseAsync({ SAMLResponse });
  } catch (err) {
    console.error("[saml] rejected a sign-in response:", err);
    return fail("rejected");
  }

  // A logout response posted to the ACS by mistake: treat it as signed out.
  if (result.loggedOut || !result.profile) {
    return NextResponse.redirect(new URL("/signin?signedOut=1", base), { status: 303 });
  }

  const identity = identityFromProfile(result.profile);

  // Optional extra gate on top of authentik's own application bindings.
  const required = process.env.PORTAL_USER_GROUP?.trim();
  if (required && !identity.groups.includes(required)) {
    console.warn(`[saml] ${identity.username} signed in but isn't in ${required}`);
    return fail("not-allowed");
  }

  const image = await lookupAvatar(identity.username).catch(() => null);
  const { token, maxAge } = await createSession({ ...identity, image });

  const relay = form?.get("RelayState");
  const res = NextResponse.redirect(new URL(safeReturnPath(relay), base), { status: 303 });
  res.cookies.set(sessionCookieName(), token, cookieOptions(maxAge));
  return res;
}
