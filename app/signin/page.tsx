import { redirect } from "next/navigation";
import { auth, signInUrl } from "@/auth";
import { safeReturnPath } from "@/lib/saml";
import { PORTAL_NAME, PORTAL_VERSION, SSO_NAME } from "@/lib/brand";
import { buttonClassName } from "@/app/components/ui/Button";

export const metadata = { title: "Sign In" };

const ERRORS: Record<string, string> = {
  config: "Single sign-on is not configured on this server. Administrators: check the SAML settings and the server log.",
  rejected: `The response from ${SSO_NAME} could not be verified, so you have not been signed in. Try again. If the problem continues, the server clock or SAML certificates may be out of date.`,
  missing: "The sign-in did not complete. Try again.",
  "not-allowed": "Your account does not have access to this portal. Contact the system administrator to request access.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string; signedOut?: string }>;
}) {
  const { callbackUrl, error, signedOut } = await searchParams;
  const returnTo = safeReturnPath(callbackUrl);
  if (await auth()) redirect(returnTo);

  return (
    <>
      <div className="border-b border-(--line-strong) bg-white px-3 py-2 text-[18px] font-bold text-(--navy)">{PORTAL_NAME}</div>
      <div className="h-[26px] border-b-[3px] border-(--box-title) bg-(--navy)" />
      <main className="flex flex-1 items-start justify-center px-3 pt-16">
        <div className="box w-full max-w-[420px]">
          <div className="box-title">{signedOut ? "Signed Out" : "Sign In"}</div>
          <div className="box-body space-y-3">
            {signedOut ? (
              <p className="msg-ok">You have been signed out of the portal.</p>
            ) : (
              <p>This system is for authorised users of HendoNET and {SSO_NAME} services. Sign in with your {SSO_NAME} account to continue.</p>
            )}

            {error && (
              <p role="alert" className="msg-err">
                Error: {ERRORS[error] ?? "Sign-in failed. Try again."}
              </p>
            )}

            <table className="info">
              <tbody>
                <tr>
                  <th>Authentication:</th>
                  <td>{SSO_NAME} single sign-on (SAML)</td>
                </tr>
                <tr>
                  <th>Methods:</th>
                  <td>Passkey, password and second factor</td>
                </tr>
              </tbody>
            </table>

            <div className="border-t border-(--line) pt-2 text-right">
              <a href={signInUrl(returnTo)} className={buttonClassName("primary")}>
                {signedOut ? "Sign In Again" : `Sign In with ${SSO_NAME}`}
              </a>
            </div>
          </div>
        </div>
      </main>
      <footer className="border-t border-(--line-strong) px-3 py-1.5 text-[10px] text-[#666666]">
        {PORTAL_NAME} v{PORTAL_VERSION}
      </footer>
    </>
  );
}
