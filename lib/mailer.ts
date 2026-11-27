import "server-only";
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";

let transporter: ReturnType<typeof nodemailer.createTransport> | null | undefined;

function getTransporter() {
  if (transporter !== undefined) return transporter;

  const { EMAIL_SERVER_HOST, EMAIL_SERVER_PORT, EMAIL_SERVER_USER, EMAIL_SERVER_PASSWORD } = process.env;
  if (!EMAIL_SERVER_HOST) {
    transporter = null;
    return transporter;
  }

  transporter = nodemailer.createTransport({
    host: EMAIL_SERVER_HOST,
    port: Number(EMAIL_SERVER_PORT ?? 587),
    secure: Number(EMAIL_SERVER_PORT) === 465,
    auth: EMAIL_SERVER_USER ? { user: EMAIL_SERVER_USER, pass: EMAIL_SERVER_PASSWORD } : undefined,
  });
  return transporter;
}

export function mailConfigured() {
  return !!process.env.EMAIL_SERVER_HOST;
}

export function defaultFrom() {
  return process.env.EMAIL_FROM ?? "HendoNET Portal <no-reply@localhost>";
}

// Pulls the bare address out of `Name <addr@host>`.
export function addressOf(value: string | undefined | null): string | null {
  if (!value) return null;
  const m = value.match(/<([^>]+)>/);
  return (m ? m[1] : value).trim().toLowerCase() || null;
}

export function newMessageId(prefix = "portal") {
  const domain = addressOf(process.env.TICKETS_FROM ?? defaultFrom())?.split("@")[1] ?? "localhost";
  return `<${prefix}.${randomUUID()}@${domain}>`;
}

export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
  from?: string;
  replyTo?: string;
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
  headers?: Record<string, string>;
};

// Returns the Message-ID used, or null if email isn't configured.
export async function sendEmail(mail: OutgoingEmail): Promise<string | null> {
  const t = getTransporter();
  if (!t) {
    console.warn(`[mailer] EMAIL_SERVER_HOST is not configured, skipping email to ${mail.to}: "${mail.subject}"`);
    return null;
  }

  const messageId = mail.messageId ?? newMessageId();
  await t.sendMail({
    from: mail.from ?? defaultFrom(),
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    replyTo: mail.replyTo,
    messageId,
    inReplyTo: mail.inReplyTo,
    references: mail.references,
    headers: mail.headers,
  });
  return messageId;
}
