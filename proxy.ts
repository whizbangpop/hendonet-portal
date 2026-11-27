import { NextResponse, type NextRequest } from "next/server";

// A quick first gate: pages need a session cookie, otherwise go to sign-in.
// The real check (is the session valid, is it an admin) happens in each
// page and API route, because this only sees that a cookie exists.
const COOKIES = ["__Host-portal_session", "portal_session"];

export function proxy(req: NextRequest) {
  const hasSession = COOKIES.some((c) => req.cookies.has(c));
  if (hasSession) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/signin";
  url.search = "";
  const returnTo = req.nextUrl.pathname + req.nextUrl.search;
  if (returnTo !== "/") url.searchParams.set("callbackUrl", returnTo);
  return NextResponse.redirect(url);
}

export const config = {
  // Public: sign-in, SAML endpoints, all API routes (they answer 401
  // themselves), short links, Next.js assets and icons.
  matcher: ["/((?!api/|signin|s/|_next/static|_next/image|icon\\.svg|favicon\\.ico).*)"],
};
