import { NextResponse } from "next/server";
import { getSaml, safeReturnPath } from "@/lib/saml";
import { appUrl } from "@/lib/env";

// Starts an SP-initiated sign-in: sends the browser to authentik with a
// signed-in-to-come request. RelayState carries where to land afterwards.
export async function GET(req: Request) {
  const returnTo = safeReturnPath(new URL(req.url).searchParams.get("callbackUrl"));
  try {
    const saml = await getSaml();
    const url = await saml.getAuthorizeUrlAsync(returnTo, {});
    return NextResponse.redirect(url, { status: 302 });
  } catch (err) {
    console.error("[saml] couldn't start sign-in:", err);
    return NextResponse.redirect(new URL("/signin?error=config", appUrl()), { status: 303 });
  }
}
