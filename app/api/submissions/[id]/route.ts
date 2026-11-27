import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { notifyFormEvent } from "@/lib/notifications";
import { addMessage } from "@/lib/tickets";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const body = await req.json(); // { status: "approved" | "rejected", reviewNotes？ }
  const submission = await prisma.submission.update({
    where: { id },
    data: {
      status: body.status,
      reviewNotes: body.reviewNotes ?? null,
      reviewedBy: session!.user.id,
      reviewedAt: new Date(),
    },
    include: { form: true, ticket: true },
  });

  if (body.status === "approved" || body.status === "rejected") {
    notifyFormEvent(submission.form, body.status, submission).catch((err) =>
      console.error("[notifications] unhandled error:", err)
    );

    // Tell the requester on the linked ticket, which also emails them.
    if (submission.ticket) {
      const notes = submission.reviewNotes ? `\n\nNotes: ${submission.reviewNotes}` : "";
      addMessage(submission.ticket, {
        authorType: "agent",
        authorId: session!.user.id,
        authorName: session!.user.name,
        authorEmail: session!.user.email,
        body: `Your "${submission.form.title}" request has been ${body.status}.${notes}`,
        via: "web",
        status: "resolved",
      }).catch((err) => console.error("[tickets] couldn't post the review outcome:", err));
    }
  }

  return NextResponse.json(submission);
}
