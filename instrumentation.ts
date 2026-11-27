// Runs once when the server starts. Starts the support mailbox poller,
// which turns email in IMAP_FOLDER into tickets.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.IMAP_POLL_DISABLED === "true") return;

  const { startMailboxPoller } = await import("@/lib/imap");
  startMailboxPoller();
}
