"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/app/components/PageHeader";
import { Badge } from "@/app/components/ui/Badge";
import { Button } from "@/app/components/ui/Button";
import { parseFields, formatFieldAnswer, type FormField } from "@/lib/form-fields";

type Submission = {
  id: string;
  data: string;
  status: string;
  submitterName?: string;
  submitterEmail?: string;
  submittedAt: string;
  previousData?: string | null;
  syncedAt?: string | null;
  syncError?: string | null;
};

const STATUS_TONE = {
  approved: "success",
  rejected: "danger",
  pending: "warning",
} as const;

export default function SubmissionsPage() {
  const { id } = useParams<{ id: string }>();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [formTitle, setFormTitle] = useState<string | null>(null);
  const [formFields, setFormFields] = useState<Record<string, FormField>>({});
  const [isProfile, setIsProfile] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`/api/forms/${id}/submissions`).then((r) => r.json()),
      fetch(`/api/forms/${id}`).then((r) => r.json()),
    ]).then(([subs, form]) => {
      if (cancelled) return;
      setSubmissions(Array.isArray(subs) ? subs : []);
      setFormTitle(form.title ?? null);
      setFormFields(Object.fromEntries(parseFields(form.fields ?? "[]").map((f) => [f.id, f])));
      setIsProfile(form.kind === "profile");
    });
    return () => {
      cancelled = true;
    };
  }, [id, version]);

  async function review(submissionId: string, status: "approved" | "rejected") {
    if (isProfile && status === "approved" && !window.confirm("Approve and apply these changes to the user's account now?")) return;
    setReviewError(null);
    const res = await fetch(`/api/submissions/${submissionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).catch(() => null);
    if (!res?.ok) {
      const json = await res?.json().catch(() => ({}));
      setReviewError(json?.error ?? "The decision could not be saved. Try again.");
    }
    setVersion((v) => v + 1);
  }

  return (
    <div className="space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Form Admin", href: "/admin/forms" }, { label: formTitle ?? "..." }, { label: "Submissions" }]}
        title={formTitle ? `Submissions: ${formTitle}` : "Submissions"}
      />

      {reviewError && <p className="msg-err">Error: {reviewError}</p>}
      {isProfile && (
        <p className="msg-info">These are requests to update account details. Approving a request applies the changes to the user&apos;s account in authentik and emails them a summary.</p>
      )}

      <section className="box">
        <div className="box-title">All Submissions ({submissions.length})</div>
        {submissions.length === 0 ? (
          <p className="box-body text-(--ink-muted)">No submissions have been received for this form.</p>
        ) : (
          <table className="data-grid">
            <thead>
              <tr>
                <th>Submitted</th>
                <th>Submitted By</th>
                <th>Answers</th>
                <th>Status</th>
                <th className="w-px">Decision</th>
              </tr>
            </thead>
            <tbody>
              {submissions.map((s) => (
                <tr key={s.id}>
                  <td className="whitespace-nowrap">
                    {new Date(s.submittedAt).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" }).replace(",", "")}
                  </td>
                  <td>
                    {s.submitterName ?? "-"}
                    {s.submitterEmail && <div className="text-(--ink-muted)">{s.submitterEmail}</div>}
                  </td>
                  <td>
                    <table className="info">
                      <tbody>
                        {Object.entries(JSON.parse(s.data)).map(([fieldId, value]) => {
                          const before = s.previousData ? (JSON.parse(s.previousData)[fieldId] ?? "") : null;
                          return (
                            <tr key={fieldId}>
                              <th className="text-left! font-normal! text-(--ink-muted)!">{formFields[fieldId]?.label ?? fieldId}:</th>
                              <td className="wrap-break-word">
                                {before !== null ? (
                                  <>
                                    <span className="text-(--ink-muted)">{before || "(blank)"}</span> -&gt; <b>{String(value) || "(blank)"}</b>
                                  </>
                                ) : (
                                  formatFieldAnswer(formFields[fieldId], value)
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </td>
                  <td>
                    <Badge tone={STATUS_TONE[s.status as keyof typeof STATUS_TONE] ?? "neutral"}>{s.status.toUpperCase()}</Badge>
                    {s.syncedAt && <div className="mt-0.5 text-[10px] text-(--ok)">Account updated</div>}
                    {s.status === "pending" && s.syncError && (
                      <div className="mt-0.5 max-w-[200px] text-[10px] text-(--danger)">Update failed: {s.syncError}</div>
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    {s.status === "pending" ? (
                      <span className="flex gap-1">
                        <Button variant="success" size="sm" onClick={() => review(s.id, "approved")}>
                          {isProfile ? "Approve & Apply" : "Approve"}
                        </Button>
                        <Button variant="danger" size="sm" onClick={() => review(s.id, "rejected")}>
                          Reject
                        </Button>
                      </span>
                    ) : (
                      "-"
                    )}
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
