import { NextResponse } from "next/server";
import { getSaml, safeReturnPath } from "@/lib/saml";
import { cookieOptions, revokeSessionsFor, sessionCookieName } from "@/lib/session";
import { appUrl } from "@/lib/env";

// Single Logout Service.
// - GET with SAMLResponse: authentik confirming our own sign-out request.
// - GET with SAMLRequest: authentik signing someone out (front-channel).
// - POST with SAMLRequest: authentik signing someone out server-to-server
//   (back-channel); the matching sessions stop working immediately.

function signedOut(base: string, relay?: string) {
  const target = relay && relay !== "/" ? safeReturnPath(relay) : "/signin?signedOut=1";
  const res = NextResponse.redirect(new URL(target, base), { status: 303 });
  res.cookies.set(sessionCookieName(), "", cookieOptions(0));
  return res;
}

export async function GET(req: Request) {
  const base = appUrl();
  const url = new URL(req.url);
  const originalQuery = url.search.replace(/^\?/, "");

  try {
    const saml = await getSaml();
    const { profile, loggedOut, relayState } = await saml.validateRedirectAsync(originalQuery);

    if (url.searchParams.has("SAMLRequest") && profile) {
      await revokeSessionsFor(profile.nameID, profile.sessionIndex);
      const back = await saml.getLogoutResponseUrlAsync(profile, relayState ?? "", {}, true);
      const res = NextResponse.redirect(back, { status: 302 });
      res.cookies.set(sessionCookieName(), "", cookieOptions(0));
      return res;
    }

    if (loggedOut) return signedOut(base, relayState);
  } catch (err) {
    console.error("[saml] couldn't validate a logout message:", err);
  }
  return signedOut(base);
}

export async function POST(req: Request) {
  const base = appUrl();
  const form = await req.formData().catch(() => null);
  const SAMLRequest = form?.get("SAMLRequest");
  const SAMLResponse = form?.get("SAMLResponse");

  try {
    const saml = await getSaml();

    if (typeof SAMLRequest === "string") {
      const { profile } = await saml.validatePostRequestAsync({ SAMLRequest });
      const count = await revokeSessionsFor(profile.nameID, profile.sessionIndex);
      console.info(`[saml] authentik ended ${count} session(s) for ${profile.nameID}`);
      const res = new NextResponse("Signed out.", { status: 200, headers: { "Content-Type": "text/plain" } });
      res.cookies.set(sessionCookieName(), "", cookieOptions(0));
      return res;
    }

    if (typeof SAMLResponse === "string") {
      await saml.validatePostResponseAsync({ SAMLResponse });
      return signedOut(base);
    }
  } catch (err) {
    console.error("[saml] couldn't validate a logout message:", err);
    return new NextResponse("Invalid logout message.", { status: 400 });
  }
  return new NextResponse("Nothing to do.", { status: 400 });
}
