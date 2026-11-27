import { appUrlOrNull } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/mailer";
import type { Form, FormAssignment } from "@/generated/prisma/client";

// An assigned form is reachable by its assignee even if the form itself
// isn't published — an admin should be able to push a form at one specific
// person without exposing it to everyone under /forms.
export async function canAccessForm(formId: string, userId: string, published: boolean) {
  if (published) return true;
  const assignment = await prisma.formAssignment.findFirst({
    where: { formId, userId },
    select: { id: true },
  });
  return !!assignment;
}

// "Completed" means submitted, not approved — approval is a separate,
// existing admin workflow that shouldn't gate the assignment badge.
export async function completeAssignmentIfPending(formId: string, userId: string, submissionId: string) {
  const pending = await prisma.formAssignment.findFirst({
    where: { formId, userId, completedAt: null },
  });
  if (!pending) return;

  await prisma.formAssignment.update({
    where: { id: pending.id },
    data: { completedAt: new Date(), submissionId },
  });
}

export async function sendAssignmentEmail(assignment: FormAssignment, form: Pick<Form, "id" | "title">) {
  const base = appUrlOrNull();
  const link = base ? `${base}/forms/${form.id}` : null;

  const text = link
    ? `You have been assigned the following form to complete: "${form.title}".\n\nComplete the form here: ${link}`
    : `You have been assigned the following form to complete: "${form.title}".\n\nSign in to the portal; the form is listed under Action Required on the Home page.`;

  await sendEmail({
    to: assignment.userEmail,
    subject: `Form assigned: ${form.title}`,
    text,
  });
}
