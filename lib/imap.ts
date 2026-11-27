// Turns email into tickets. Every IMAP_POLL_SECONDS the portal opens
// IMAP_FOLDER, reads unread mail, and either adds it to the ticket it's a
// reply to or opens a new ticket. Handled mail is marked read and, if
// IMAP_PROCESSED_FOLDER is set, moved there.

import "server-only";
import { ImapFlow } from "imapflow";
import { simpleParser, type ParsedMail } from "mailparser";
import { prisma } from "@/lib/prisma";
import { addressOf } from "@/lib/mailer";
import { attachmentLimits, type IncomingFile } from "@/lib/attachments";
import { envFlag, envInt } from "@/lib/env";
import {
  addMessage,
  cleanSubject,
  createTicket,
  ownAddresses,
  stripQuotedReply,
  ticketCategories,
  ticketNumberFromSubject,
} from "@/lib/tickets";
import { getSetting, setSetting } from "@/lib/settings";

export type MailboxStatus = {
  lastRunAt: string;
  ok: boolean;
  error?: string;
  imported: number;
  replies: number;
  skipped: number;
};

export function imapConfigured() {
  return !!(process.env.IMAP_HOST && process.env.IMAP_USER && process.env.IMAP_PASSWORD);
}

export function imapSettings() {
  return {
    host: process.env.IMAP_HOST ?? "",
    port: envInt("IMAP_PORT", 993),
    secure: envFlag("IMAP_SECURE", true),
    folder: process.env.IMAP_FOLDER?.trim() || "INBOX",
    processedFolder: process.env.IMAP_PROCESSED_FOLDER?.trim() || null,
    pollSeconds: envInt("IMAP_POLL_SECONDS", 60),
  };
}

export async function mailboxStatus(): Promise<MailboxStatus | null> {
  const raw = await getSetting("mailbox");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// ---- Deciding what to do with one email ------------------------------------

type Outcome = "created" | "reply" | "skipped";

function header(mail: ParsedMail, name: string): string {
  const v = mail.headers.get(name);
  if (v == null) return "";
  if (typeof v === "string") return v.toLowerCase();
  if (typeof v === "object" && "value" in v) return String(v.value).toLowerCase();
  return String(v).toLowerCase();
}

// Auto-replies, bounces and bulk mail never become tickets; answering them
// is how help desks end up emailing each other forever.
export function skipReason(mail: ParsedMail, from: string | null): string | null {
  if (!from) return "no sender";
  if (ownAddresses().has(from)) return "sent by the portal itself";
  if (/^(mailer-daemon|postmaster|no-?reply|do-?not-?reply)@/i.test(from)) return "automatic sender";
  const auto = header(mail, "auto-submitted");
  if (auto && auto !== "no") return `Auto-Submitted: ${auto}`;
  if (["bulk", "junk", "list"].includes(header(mail, "precedence"))) return "bulk mail";
  if (header(mail, "x-autoreply") || header(mail, "x-autorespond")) return "auto-reply";
  if (header(mail, "x-portal-ticket") || header(mail, "x-hearth-ticket")) return "a copy of a portal email";
  return null;
}

// Optional allow-list for *new* tickets. Replies to an existing ticket are
// always taken (from anyone but the requester they become internal notes).
export function senderAllowed(from: string): boolean {
  const allowed = (process.env.IMAP_ALLOWED_SENDERS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return true;
  return allowed.some((rule) => (rule.startsWith("@") ? from.endsWith(rule) : from === rule));
}

function bodyText(mail: ParsedMail) {
  if (mail.text?.trim()) return mail.text;
  if (typeof mail.html === "string") {
    return mail.html
      .replace(/<(br|\/p|\/div|\/li|\/h\d)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">");
  }
  return "";
}

function attachmentsOf(mail: ParsedMail): { files: IncomingFile[]; dropped: string[] } {
  const { maxBytes, maxFiles } = attachmentLimits();
  const files: IncomingFile[] = [];
  const dropped: string[] = [];
  for (const a of mail.attachments ?? []) {
    // Skip images embedded in signatures and the like.
    if (a.related || (a.contentDisposition === "inline" && !a.filename)) continue;
    const name = a.filename ?? "attachment";
    if (a.size > maxBytes || files.length >= maxFiles) {
      dropped.push(name);
      continue;
    }
    files.push({ filename: name, contentType: a.contentType, data: a.content });
  }
  return { files, dropped };
}

async function findThread(mail: ParsedMail) {
  const number = ticketNumberFromSubject(mail.subject);
  if (number) {
    const t = await prisma.ticket.findUnique({ where: { number } });
    if (t) return t;
  }
  const refs = [
    ...(mail.inReplyTo ? [mail.inReplyTo] : []),
    ...(Array.isArray(mail.references) ? mail.references : mail.references ? [mail.references] : []),
  ];
  if (refs.length === 0) return null;
  const msg = await prisma.ticketMessage.findFirst({
    where: { emailMessageId: { in: refs } },
    include: { ticket: true },
  });
  return msg?.ticket ?? null;
}

export async function processEmail(source: Buffer | string): Promise<{ outcome: Outcome; detail: string }> {
  const mail = await simpleParser(source);
  const sender = mail.from?.value?.[0];
  const from = addressOf(sender?.address);
  const messageId = mail.messageId ?? null;

  if (messageId && (await prisma.ticketMessage.findUnique({ where: { emailMessageId: messageId } }))) {
    return { outcome: "skipped", detail: `already imported ${messageId}` };
  }

  const reason = skipReason(mail, from);
  if (reason) return { outcome: "skipped", detail: `${from ?? "unknown"}: ${reason}` };

  const { files, dropped } = attachmentsOf(mail);
  const droppedNote = dropped.length
    ? `\n\n(Attachments left out because they were too big or too many: ${dropped.join(", ")})`
    : "";
  const existing = await findThread(mail);

  if (existing) {
    const body = stripQuotedReply(bodyText(mail)) || "(empty reply)";
    const isRequester = from === existing.requesterEmail;
    await addMessage(existing, {
      // Mail from anyone other than the requester lands as an internal note,
      // so a stranger who knows a ticket number can't talk to the requester.
      authorType: isRequester ? "requester" : "other",
      authorName: sender?.name || null,
      authorEmail: from,
      body: isRequester ? body + droppedNote : `Email from ${sender?.name ? `${sender.name} <${from}>` : from}, (not the original requester):\n\n${body}${droppedNote}`,
      internal: !isRequester,
      via: "email",
      emailMessageId: messageId,
      files,
    });
    return { outcome: "reply", detail: `#${existing.number} from ${from}` };
  }

  if (!senderAllowed(from!)) return { outcome: "skipped", detail: `${from}: not in IMAP_ALLOWED_SENDERS` };

  const categories = ticketCategories();
  const ticket = await createTicket({
    subject: cleanSubject(mail.subject),
    body: (stripQuotedReply(bodyText(mail)) || "(no message)") + droppedNote,
    source: "email",
    category: categories.includes("Email") ? "Email" : null,
    requester: { name: sender?.name || null, email: from! },
    emailMessageId: messageId,
    files,
  });
  return { outcome: "created", detail: `#${ticket.number} from ${from}` };
}

// ---- Polling --------------------------------------------------------------

const g = globalThis as unknown as { __hearthImapRunning?: boolean; __hearthImapTimer?: NodeJS.Timeout };

export async function pollMailbox(): Promise<MailboxStatus> {
  if (!imapConfigured()) throw new Error("IMAP isn't configured");
  if (g.__hearthImapRunning) {
    return (await mailboxStatus()) ?? { lastRunAt: new Date().toISOString(), ok: true, imported: 0, replies: 0, skipped: 0 };
  }
  g.__hearthImapRunning = true;

  const cfg = imapSettings();
  const status: MailboxStatus = { lastRunAt: new Date().toISOString(), ok: true, imported: 0, replies: 0, skipped: 0 };
  const client = new ImapFlow({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: { user: process.env.IMAP_USER!, pass: process.env.IMAP_PASSWORD! },
    logger: false,
    socketTimeout: 60_000,
  });

  try {
    await client.connect();
    const lock = await client.getMailboxLock(cfg.folder);
    try {
      const found = await client.search({ seen: false }, { uid: true });
      const uids = Array.isArray(found) ? found : [];

      for (const uid of uids) {
        try {
          const msg = await client.fetchOne(String(uid), { source: true }, { uid: true });
          if (!msg || !msg.source) continue;
          const { outcome, detail } = await processEmail(msg.source);
          if (outcome === "created") status.imported++;
          else if (outcome === "reply") status.replies++;
          else status.skipped++;
          console.info(`[imap] ${outcome}: ${detail}`);
        } catch (err) {
          // Still mark it read below, or it would be retried forever. The
          // log line says which message to handle by hand.
          status.skipped++;
          console.error(`[imap] couldn't process message uid ${uid}, marking it read:`, err);
        }

        await client.messageFlagsAdd(String(uid), ["\\Seen"], { uid: true });
        if (cfg.processedFolder) {
          await client.messageMove(String(uid), cfg.processedFolder, { uid: true }).catch((err: unknown) => {
            console.error(`[imap] couldn't move uid ${uid} to ${cfg.processedFolder}:`, err);
          });
        }
      }
    } finally {
      lock.release();
    }
    await client.logout();
  } catch (err) {
    status.ok = false;
    status.error = err instanceof Error ? err.message : String(err);
    console.error("[imap] mailbox check failed:", err);
    client.close();
  } finally {
    g.__hearthImapRunning = false;
  }

  await setSetting("mailbox", JSON.stringify(status)).catch(() => {});
  return status;
}

export function startMailboxPoller() {
  if (!imapConfigured() || g.__hearthImapTimer) return;
  const { pollSeconds, folder, host } = imapSettings();
  console.info(`[imap] checking ${folder} on ${host} every ${pollSeconds}s`);

  const tick = () => pollMailbox().catch((err) => console.error("[imap] poll error:", err));
  setTimeout(tick, 5_000);
  g.__hearthImapTimer = setInterval(tick, pollSeconds * 1000);
  g.__hearthImapTimer.unref?.();
}
