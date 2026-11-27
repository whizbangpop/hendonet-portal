import { sendEmail } from "@/lib/mailer";
import type { Form, Submission } from "@/generated/prisma/client";

type NotifyEvent = "submission" | "approved" | "rejected";

const EVENT_LABEL: Record<NotifyEvent, string> = {
  submission: "New submission",
  approved: "Submission approved",
  rejected: "Submission rejected",
};

type NotifiableForm = Pick<
  Form,
  "id" | "title" | "notifyEmail" | "notifyWebhookUrl" | "notifyOnSubmission" | "notifyOnApproval" | "notifyOnRejection"
>;

type NotifiableSubmission = Pick<Submission, "id" | "status" | "submitterName" | "submitterEmail">;

export async function notifyFormEvent(form: NotifiableForm, event: NotifyEvent, submission: NotifiableSubmission) {
  const enabled =
    (event === "submission" && form.notifyOnSubmission) ||
    (event === "approved" && form.notifyOnApproval) ||
    (event === "rejected" && form.notifyOnRejection);

  if (!enabled) return;
  if (!form.notifyEmail && !form.notifyWebhookUrl) return;

  const label = EVENT_LABEL[event];
  const summary = `${label} for "${form.title}" from ${submission.submitterName ?? "someone"} (${submission.submitterEmail ?? "no email"}).`;

  const tasks: Promise<unknown>[] = [];

  if (form.notifyEmail) {
    tasks.push(
      sendEmail({
        to: form.notifyEmail,
        subject: `${label}: ${form.title}`,
        text: `${summary}\n\nSubmission ID: ${submission.id}`,
      })
    );
  }

  if (form.notifyWebhookUrl) {
    tasks.push(
      fetch(form.notifyWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event,
          formId: form.id,
          formTitle: form.title,
          submission: {
            id: submission.id,
            status: submission.status,
            submitterName: submission.submitterName,
            submitterEmail: submission.submitterEmail,
          },
        }),
      })
    );
  }

  const results = await Promise.allSettled(tasks);
  for (const result of results) {
    if (result.status === "rejected") {
      console.error(`[notifications] delivery failed for form ${form.id} (${event}):`, result.reason);
    }
  }
}
