import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { notifyFormEvent } from "@/lib/notifications";
import { addMessage } from "@/lib/tickets";
import { sendEmail } from "@/lib/mailer";
import { appUrlOrNull } from "@/lib/env";
import { PORTAL_NAME, SSO_NAME } from "@/lib/brand";
import { applyProfileChanges, changesAsText, describeChanges, parseValues } from "@/lib/profile";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const body = await req.json().catch(() => ({})); // { status: "approved" | "rejected", reviewNotes? }
  const status = body.status;
  if (status !== "approved" && status !== "rejected") {
    return NextResponse.json({ error: "Status must be approved or rejected." }, { status: 400 });
  }
  const reviewNotes = typeof body.reviewNotes === "string" && body.reviewNotes.trim() ? body.reviewNotes.trim() : null;

  const existing = await prisma.submission.findUnique({ where: { id }, include: { form: true } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.status !== "pending") {
    return NextResponse.json({ error: `This submission has already been ${existing.status}.` }, { status: 409 });
  }

  // Update My Details: write the approved changes to authentik first. If that
  // fails the request stays pending, so it can be approved again once fixed.
  const isProfile = existing.form.kind === "profile";
  const changes = isProfile ? describeChanges(parseValues(existing.previousData), parseValues(existing.data)) : [];
  if (isProfile && status === "approved") {
    try {
      await applyProfileChanges(existing.submittedBy, parseValues(existing.data));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[profile] couldn't update ${existing.submittedBy} in authentik:`, err);
      await prisma.submission.update({ where: { id }, data: { syncError: message } }).catch(() => {});
      return NextResponse.json(
        { error: `The changes could not be saved to ${SSO_NAME}, so the request is still pending. ${message}` },
        { status: 502 }
      );
    }
  }

  const submission = await prisma.submission.update({
    where: { id },
    data: {
      status,
      reviewNotes,
      reviewedBy: session!.user.id,
      reviewedAt: new Date(),
      ...(isProfile && status === "approved" ? { syncedAt: new Date(), syncError: null } : {}),
    },
    include: { form: true, ticket: true },
  });

  notifyFormEvent(submission.form, status, submission).catch((err) => console.error("[notifications] unhandled error:", err));

  const notes = reviewNotes ? `\n\nNotes: ${reviewNotes}` : "";
  const outcome = isProfile
    ? status === "approved"
      ? `Your request to update your details has been approved, and your ${SSO_NAME} account has been updated:\n\n${changesAsText(changes)}${notes}`
      : `Your request to update your details has been rejected. No changes have been made to your ${SSO_NAME} account.\n\nRequested changes:\n${changesAsText(changes)}${notes}`
    : `Your "${submission.form.title}" request has been ${status}.${notes}`;

  if (submission.ticket) {
    // Posting on the linked ticket also emails the person.
    addMessage(submission.ticket, {
      authorType: "agent",
      authorId: session!.user.id,
      authorName: session!.user.name,
      authorEmail: session!.user.email,
      body: outcome,
      via: "web",
      status: "resolved",
    }).catch((err) => console.error("[tickets] couldn't post the review outcome:", err));
  } else if (isProfile && submission.submitterEmail) {
    sendProfileOutcomeEmail(submission.submitterEmail, outcome).catch((err) =>
      console.error("[profile] couldn't email the outcome:", err)
    );
  }

  // An email change is security-relevant: tell the new address as well, and
  // the old one if the ticket didn't already go there.
  if (isProfile && status === "approved") {
    const emailChange = changes.find((c) => c.id === "email");
    if (emailChange?.to) {
      sendProfileOutcomeEmail(
        emailChange.to,
        `The email address on your ${SSO_NAME} account has been changed from ${emailChange.from || "(none)"} to ${emailChange.to}, following your request in the ${PORTAL_NAME}.\n\nIf you did not ask for this, contact the help desk straight away.`
      ).catch((err) => console.error("[profile] couldn't email the new address:", err));
    }
  }

  return NextResponse.json(submission);
}

async function sendProfileOutcomeEmail(to: string, text: string) {
  const link = appUrlOrNull();
  await sendEmail({
    to,
    subject: `${PORTAL_NAME}: update to your details`,
    text: link ? `${text}\n\n--\n${PORTAL_NAME}: ${link}` : text,
  });
}
