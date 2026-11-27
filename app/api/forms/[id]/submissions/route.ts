import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { notifyFormEvent } from "@/lib/notifications";
import { createTicket } from "@/lib/tickets";
import { parseFields, formatFieldAnswer } from "@/lib/form-fields";
import { isPriority } from "@/lib/ticket-meta";
import { canAccessForm, completeAssignmentIfPending } from "@/lib/assignments";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const submissions = await prisma.submission.findMany({
    where: { formId: id },
    orderBy: { submittedAt: "desc" },
  });
  return NextResponse.json(submissions);
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const form = await prisma.form.findUnique({ where: { id } });
  if (!form || !(await canAccessForm(id, session.user.id, form.published))) {
    return NextResponse.json({ error: "Form not available" }, { status: 404 });
  }

  const body = await req.json();
  const submission = await prisma.submission.create({
    data: {
      formId: form.id,
      submittedBy: session.user.id,
      submitterName: session.user.name ?? null,
      submitterEmail: session.user.email ?? null,
      data: JSON.stringify(body.data ?? {}),
      status: "pending",
    },
  });

  completeAssignmentIfPending(form.id, session.user.id, submission.id).catch((err) =>
    console.error("[assignments] failed to mark assignment complete:", err)
  );

  notifyFormEvent(form, "submission", submission).catch((err) =>
    console.error("[notifications] unhandled error:", err)
  );

  // Open a help desk ticket for the submission, if the form asks for one.
  if (form.ticketEnabled && session.user.email) {
    const values = JSON.parse(submission.data || "{}");
    const answers = parseFields(form.fields)
      .map((f) => `${f.label}: ${formatFieldAnswer(f, values[f.id])}`)
      .join("\n");
    createTicket({
      subject: `${form.title}: ${session.user.name ?? session.user.id}`,
      body: `Submitted through the "${form.title}" form.\n\n${answers}`,
      source: "form",
      priority: isPriority(form.ticketPriority) ? form.ticketPriority : "normal",
      category: form.ticketCategory,
      requester: { id: session.user.id, name: session.user.name, email: session.user.email },
      submissionId: submission.id,
    }).catch((err) => console.error("[tickets] couldn't open a ticket for a form submission:", err));
  }

  return NextResponse.json(submission, { status: 201 });
}
