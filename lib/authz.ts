import { auth, signInUrl, type PortalSession } from "@/auth";
import { redirect } from "next/navigation";
import { adminGroup } from "@/lib/env";

export async function requireUser(returnTo = "/") {
  const session = await auth();
  if (!session?.user) redirect(`/signin?callbackUrl=${encodeURIComponent(returnTo)}`);
  return session;
}

export async function requireAdmin() {
  const session = await requireUser();
  if (!isAdmin(session)) redirect("/?error=not-authorized");
  return session;
}

export function isAdmin(session: Pick<PortalSession, "user"> | null) {
  return !!session?.user?.groups?.includes(adminGroup());
}

export { signInUrl };
