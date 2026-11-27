import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { imapConfigured, pollMailbox } from "@/lib/imap";

// "Check mailbox now" on the ticket queue.
export async function POST() {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!imapConfigured()) return NextResponse.json({ error: "The support mailbox is not configured. Set the IMAP_ settings in .env." }, { status: 400 });
  return NextResponse.json(await pollMailbox());
}
