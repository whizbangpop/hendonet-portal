import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ReviewQueue, type QueueSubmission } from "@/app/components/ReviewQueue";
import { PageHeader } from "@/app/components/PageHeader";
import { buttonClassName } from "@/app/components/ui/Button";
import { formatDateTime } from "@/lib/format";
import { DeleteFormButton } from "@/app/components/DeleteFormButton";
import { Badge } from "@/app/components/ui/Badge";
import { parseFields, formatFieldAnswer } from "@/lib/form-fields";
import { describeChanges, parseValues } from "@/lib/profile";

export const metadata = { title: "Form Admin" };

export default async function AdminFormsPage() {
  const [forms, pendingSubmissions] = await Promise.all([
    prisma.form.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.submission.findMany({
      where: { status: "pending" },
      orderBy: { submittedAt: "asc" },
      include: { form: { select: { title: true, fields: true, kind: true } } },
    }),
  ]);

  const queueItems: QueueSubmission[] = pendingSubmissions.map((s) => {
    if (s.form.kind === "profile") {
      return {
        id: s.id,
        formTitle: s.form.title,
        answers: describeChanges(parseValues(s.previousData), parseValues(s.data)).map((c) => ({
          label: c.label,
          value: `${c.from || "(blank)"}  ->  ${c.to || "(blank)"}`,
        })),
        submitterName: s.submitterName,
        submitterEmail: s.submitterEmail,
        submittedAtLabel: formatDateTime(s.submittedAt),
        isProfile: true,
        syncError: s.syncError,
      };
    }
    const fieldsById = Object.fromEntries(parseFields(s.form.fields).map((f) => [f.id, f]));
    const values = JSON.parse(s.data || "{}");
    const answers = Object.entries(values).map(([fieldId, value]) => ({
      label: fieldsById[fieldId]?.label ?? fieldId,
      value: formatFieldAnswer(fieldsById[fieldId], value),
    }));

    return {
      id: s.id,
      formTitle: s.form.title,
      answers,
      submitterName: s.submitterName,
      submitterEmail: s.submitterEmail,
      // Fixed locale so this string is deterministic across server/client
      // (avoids a hydration mismatch from differing default locales).
      submittedAtLabel: formatDateTime(s.submittedAt),
    };
  });

  return (
    <div className="space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Form Admin" }]}
        title="Form Admin"
        description="Create forms, assign them to users, and approve or reject submissions."
        actions={
          <Link href="/admin/forms/new" className={buttonClassName("primary", "sm")}>
            Create New Form
          </Link>
        }
      />

      <section className="box">
        <div className="box-title">Submissions Awaiting Review ({queueItems.length})</div>
        <ReviewQueue initialSubmissions={queueItems} />
      </section>

      <section className="box">
        <div className="box-title">Forms ({forms.length})</div>
        {forms.length === 0 ? (
          <p className="box-body text-(--ink-muted)">No forms have been created. Use Create New Form to add one.</p>
        ) : (
          <table className="data-grid">
            <thead>
              <tr>
                <th>Title</th>
                <th>Description</th>
                <th>Visibility</th>
                <th>Help Desk</th>
                <th>Type</th>
                <th>Created</th>
                <th className="w-px">Actions</th>
              </tr>
            </thead>
            <tbody>
              {forms.map((form) => (
                <tr key={form.id}>
                  <td className="font-bold">
                    <Link href={`/admin/forms/${form.id}/submissions`}>{form.title}</Link>
                  </td>
                  <td>{form.description || "-"}</td>
                  <td>
                    <Badge tone={form.published ? "success" : "neutral"}>{form.published ? "Public" : "Assigned only"}</Badge>
                  </td>
                  <td>{form.ticketEnabled ? "Creates ticket" : "-"}</td>
                  <td>{form.kind === "profile" ? <b>Update details (built-in)</b> : "Custom"}</td>
                  <td className="whitespace-nowrap">{formatDateTime(form.createdAt)}</td>
                  <td className="whitespace-nowrap">
                    <span className="flex items-center gap-2 text-[11px]">
                      <Link href={`/admin/forms/${form.id}/submissions`}>Submissions</Link>
                      <Link href={`/admin/forms/${form.id}/assignments`}>Assign</Link>
                      <Link href={`/admin/forms/${form.id}/edit`}>Edit</Link>
                      {form.kind !== "profile" && <DeleteFormButton formId={form.id} formTitle={form.title} />}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
