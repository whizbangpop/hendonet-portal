// The help desk: creating tickets, adding replies and notes, and the emails
// that go with them. Tickets come in from the Get help button, from the
// support mailbox (see lib/imap.ts) and from forms set to open a ticket.

import "server-only";
import type { Ticket, TicketMessage } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { addressOf, defaultFrom, newMessageId, sendEmail } from "@/lib/mailer";
import { storeAttachment, type IncomingFile } from "@/lib/attachments";
import { appUrlOrNull, envFlag } from "@/lib/env";
import { isAdmin } from "@/lib/authz";
import type { PortalSession } from "@/auth";
import { STATUS_LABEL, type TicketPriority, type TicketStatus } from "@/lib/ticket-meta";

const FIRST_NUMBER = 1001;

// ---- Configuration ---------------------------------------------------------

export function subjectTag() {
  return process.env.TICKET_SUBJECT_TAG?.trim() || "HendoNET";
}

export function ticketCategories(): string[] {
  return (process.env.TICKET_CATEGORIES ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
}

function ticketsFrom() {
  return process.env.TICKETS_FROM?.trim() || defaultFrom();
}

// Where people's email replies should go: the mailbox the portal reads.
function ticketsReplyTo() {
  return process.env.TICKETS_REPLY_TO?.trim() || process.env.IMAP_USER?.trim() || undefined;
}

function teamAddress() {
  return process.env.TICKETS_NOTIFY_EMAIL?.trim() || null;
}

export const REPLY_MARKER = "Reply above this line";

export function taggedSubject(ticket: Pick<Ticket, "number" | "subject">) {
  return `[${subjectTag()} #${ticket.number}] ${ticket.subject}`;
}

export function ticketNumberFromSubject(subject: string | undefined | null): number | null {
  if (!subject) return null;
  const tag = subjectTag().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = subject.match(new RegExp(`\\[${tag}\\s*#(\\d+)\\]`, "i"));
  return m ? Number(m[1]) : null;
}

// Addresses the portal itself sends from: mail from these is never imported,
// which stops the help desk replying to itself in a loop.
export function ownAddresses(): Set<string> {
  return new Set(
    [ticketsFrom(), defaultFrom(), ticketsReplyTo(), process.env.IMAP_USER]
      .map((a) => addressOf(a))
      .filter((a): a is string => !!a)
  );
}

// ---- Access --------------------------------------------------------------

export function canViewTicket(
  session: PortalSession | null,
  ticket: Pick<Ticket, "requesterId" | "requesterEmail">
) {
  if (!session?.user) return false;
  if (isAdmin(session)) return true;
  if (ticket.requesterId && ticket.requesterId === session.user.id) return true;
  return !!session.user.email && ticket.requesterEmail === session.user.email.toLowerCase();
}

export function myTicketsWhere(session: PortalSession) {
  const or: { requesterId?: string; requesterEmail?: string }[] = [{ requesterId: session.user.id }];
  if (session.user.email) or.push({ requesterEmail: session.user.email.toLowerCase() });
  return { OR: or };
}

// ---- Creating ------------------------------------------------------------

export type NewTicket = {
  subject: string;
  body: string;
  source: "web" | "email" | "form";
  priority?: TicketPriority;
  category?: string | null;
  requester: { id?: string | null; name?: string | null; email: string };
  submissionId?: string | null;
  emailMessageId?: string | null;
  files?: IncomingFile[];
};

async function nextNumber() {
  const last = await prisma.ticket.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
  return Math.max(FIRST_NUMBER, (last?.number ?? FIRST_NUMBER - 1) + 1);
}

export async function createTicket(input: NewTicket) {
  const subject = input.subject.trim().slice(0, 200) || "(no subject)";
  const email = input.requester.email.trim().toLowerCase();

  // The number is unique; if two tickets arrive at once, retry with the next.
  let ticket: Ticket | null = null;
  for (let attempt = 0; attempt < 5 && !ticket; attempt++) {
    try {
      ticket = await prisma.ticket.create({
        data: {
          number: (await nextNumber()) + attempt,
          subject,
          priority: input.priority ?? "normal",
          category: input.category || null,
          source: input.source,
          requesterId: input.requester.id ?? null,
          requesterName: input.requester.name ?? null,
          requesterEmail: email,
          submissionId: input.submissionId ?? null,
        },
      });
    } catch (err) {
      if (!String(err).includes("Unique constraint") || attempt === 4) throw err;
    }
  }
  if (!ticket) throw new Error("Couldn't create the ticket");

  const message = await addMessage(ticket, {
    authorType: "requester",
    authorId: input.requester.id ?? null,
    authorName: input.requester.name ?? null,
    authorEmail: email,
    body: input.body,
    via: input.source === "email" ? "email" : "web",
    emailMessageId: input.emailMessageId ?? null,
    files: input.files,
    notify: false,
  });

  notifyNewTicket(ticket, message).catch((err) => console.error(`[tickets] notifications for #${ticket.number} failed:`, err));
  return ticket;
}

// ---- Messages ------------------------------------------------------------

export type NewMessage = {
  authorType: "requester" | "agent" | "system" | "other";
  authorId?: string | null;
  authorName?: string | null;
  authorEmail?: string | null;
  body: string;
  internal?: boolean;
  via: "web" | "email" | "system";
  emailMessageId?: string | null;
  files?: IncomingFile[];
  // Send the usual emails for this message (default true).
  notify?: boolean;
  // Status to move the ticket to after this message, if any.
  status?: TicketStatus;
};

export async function addMessage(ticket: Ticket, input: NewMessage) {
  const message = await prisma.ticketMessage.create({
    data: {
      ticketId: ticket.id,
      authorType: input.authorType,
      authorId: input.authorId ?? null,
      authorName: input.authorName ?? null,
      authorEmail: input.authorEmail?.toLowerCase() ?? null,
      body: input.body.trim(),
      internal: !!input.internal,
      via: input.via,
      emailMessageId: input.emailMessageId ?? null,
    },
  });

  for (const file of input.files ?? []) {
    const stored = await storeAttachment(ticket.id, file);
    await prisma.ticketAttachment.create({ data: { messageId: message.id, ...stored } });
  }

  // Requester replies reopen a ticket; agent replies default to waiting on
  // them unless the agent picked something else. Internal notes change nothing.
  let status: TicketStatus | undefined = input.status;
  if (!status && !input.internal) {
    if (input.authorType === "requester" && ticket.status !== "open") status = "open";
    if (input.authorType === "agent" && ticket.status === "open") status = "waiting";
  }

  const updated = await prisma.ticket.update({
    where: { id: ticket.id },
    data: {
      lastActivityAt: new Date(),
      ...(status ? { status, resolvedAt: status === "resolved" ? new Date() : null } : {}),
    },
  });

  if (input.notify !== false) {
    notifyMessage(updated, message).catch((err) =>
      console.error(`[tickets] notifications for #${ticket.number} failed:`, err)
    );
  }
  return message;
}

export async function setStatus(
  ticket: Ticket,
  status: TicketStatus,
  by: { id: string; name: string | null; email: string | null; isAgent: boolean }
) {
  if (ticket.status === status) return ticket;
  const label = by.isAgent ? STATUS_LABEL[status].agent : STATUS_LABEL[status].requester;
  const who = by.name ?? by.id;

  const message = await prisma.ticketMessage.create({
    data: {
      ticketId: ticket.id,
      authorType: "system",
      authorId: by.id,
      authorName: who,
      body: status === "resolved" ? `Status changed to Resolved by ${who}` : status === "open" ? `Ticket reopened by ${who}` : `Status changed to ${label} by ${who}`,
      via: "system",
    },
  });

  const updated = await prisma.ticket.update({
    where: { id: ticket.id },
    data: { status, lastActivityAt: new Date(), resolvedAt: status === "resolved" ? new Date() : null },
  });

  // Let the requester know when the help desk closes something off.
  if (by.isAgent && status === "resolved") {
    emailRequester(updated, message, [
      `Ticket #${updated.number} has been marked as resolved.`,
      "",
      "If the problem is not resolved, reply to this email and the ticket will be reopened.",
    ]).catch((err) => console.error(`[tickets] resolve email for #${updated.number} failed:`, err));
  }
  return updated;
}

// ---- Email ---------------------------------------------------------------

function ticketLink(ticket: Pick<Ticket, "number">, admin = false) {
  const base = appUrlOrNull();
  return base ? `${base}${admin ? "/admin" : ""}/tickets/${ticket.number}` : null;
}

async function threadReferences(ticket: Ticket) {
  const ids = await prisma.ticketMessage.findMany({
    where: { ticketId: ticket.id, emailMessageId: { not: null } },
    orderBy: { createdAt: "asc" },
    select: { emailMessageId: true },
  });
  return ids.map((m) => m.emailMessageId!).slice(-10);
}

async function emailRequester(ticket: Ticket, message: TicketMessage, lines: string[]) {
  const refs = await threadReferences(ticket);
  const link = ticketLink(ticket);
  const messageId = newMessageId(`ticket-${ticket.number}`);

  const text = [
    `## ${REPLY_MARKER} ##`,
    "",
    ...lines,
    "",
    "--",
    link ? `View this ticket: ${link}` : `Ticket #${ticket.number}`,
  ].join("\n");

  const sent = await sendEmail({
    to: ticket.requesterName ? `${ticket.requesterName} <${ticket.requesterEmail}>` : ticket.requesterEmail,
    from: ticketsFrom(),
    replyTo: ticketsReplyTo(),
    subject: taggedSubject(ticket),
    text,
    messageId,
    inReplyTo: refs.at(-1),
    references: refs,
    headers: { "Auto-Submitted": "auto-replied", "X-Portal-Ticket": String(ticket.number) },
  });

  // Remember the Message-ID so a reply to this email threads onto the ticket.
  if (sent && !message.emailMessageId) {
    await prisma.ticketMessage.update({ where: { id: message.id }, data: { emailMessageId: sent } }).catch(() => {});
  }
}

async function emailTeam(ticket: Ticket, subjectPrefix: string, lines: string[], to?: string | null) {
  const address = to ?? teamAddress();
  if (!address) return;
  const link = ticketLink(ticket, true);
  await sendEmail({
    to: address,
    from: ticketsFrom(),
    subject: `[${subjectTag()} #${ticket.number}] ${subjectPrefix}: ${ticket.subject}`,
    text: [...lines, "", link ? `View in the Help Desk: ${link}` : `Ticket #${ticket.number}`].join("\n"),
    headers: { "Auto-Submitted": "auto-generated", "X-Portal-Ticket": String(ticket.number) },
  });
}

async function notifyNewTicket(ticket: Ticket, message: TicketMessage) {
  const tasks: Promise<unknown>[] = [];

  if (envFlag("TICKET_SEND_ACK", true)) {
    tasks.push(
      emailRequester(ticket, message, [
        `Your support request has been logged as ticket #${ticket.number}.`,
        "",
        "To add information, reply to this email. Please keep the ticket number in the subject line.",
        "",
        "Your request:",
        "",
        message.body,
      ])
    );
  }

  tasks.push(
    emailTeam(ticket, "New ticket", [
      `${ticket.requesterName ?? ticket.requesterEmail} <${ticket.requesterEmail}> raised a ticket ${
        ticket.source === "email" ? "by email" : ticket.source === "form" ? "from a form" : "in the portal"
      }.`,
      `Priority: ${ticket.priority}${ticket.category ? ` · ${ticket.category}` : ""}`,
      "",
      message.body,
    ])
  );

  for (const r of await Promise.allSettled(tasks)) {
    if (r.status === "rejected") console.error(`[tickets] email for #${ticket.number} failed:`, r.reason);
  }
}

async function notifyMessage(ticket: Ticket, message: TicketMessage) {
  if (message.internal || message.authorType === "system") return;

  if (message.authorType === "agent") {
    await emailRequester(ticket, message, [message.body]);
    return;
  }

  // Requester replied: tell whoever has it, or the team if nobody does.
  await emailTeam(
    ticket,
    "New reply",
    [`${ticket.requesterName ?? ticket.requesterEmail} replied:`, "", message.body],
    ticket.assigneeEmail
  );
}

// ---- Parsing email replies -------------------------------------------------

// Keeps what the person wrote and drops the quoted history underneath.
export function stripQuotedReply(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes(REPLY_MARKER)) break;
    if (/^-{2,}\s*Original Message\s*-{2,}/i.test(line)) break;
    if (/^_{5,}\s*$/.test(line) && /^(From|De|Von):/i.test(lines[i + 1] ?? "")) break;
    if (/^On .+(wrote|écrit|schrieb):?\s*$/i.test(line)) break;
    if (/^On .+/i.test(line) && /wrote:\s*$/i.test(lines[i + 1] ?? "")) break;
    if (/^From: .+/i.test(line) && /^(Sent|Date): /i.test(lines[i + 1] ?? "")) break;
    if (/^>/.test(line)) continue;
    out.push(line);
  }
  // Drop a trailing signature delimiter and anything after it.
  const sig = out.findIndex((l) => l === "-- ");
  const kept = sig >= 0 ? out.slice(0, sig) : out;
  return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function cleanSubject(subject: string | undefined | null) {
  let s = (subject ?? "").trim();
  const tag = subjectTag().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  s = s.replace(new RegExp(`\\[${tag}\\s*#\\d+\\]\\s*`, "ig"), "");
  // Strip any run of Re:/Fwd: prefixes, in a few languages.
  s = s.replace(/^((re|fw|fwd|aw|wg|sv|vs|tr)(\[\d+\])?\s*:\s*)+/i, "");
  return s.trim() || "(no subject)";
}
