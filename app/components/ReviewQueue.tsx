"use client";

import { useState } from "react";
import { Button } from "@/app/components/ui/Button";

export type QueueSubmission = {
  id: string;
  formTitle: string;
  // Pre-formatted on the server: field IDs resolved to their labels, and
  // checkbox values resolved to Yes/No.
  answers: { label: string; value: string }[];
  submitterName?: string | null;
  submitterEmail?: string | null;
  // Pre-formatted on the server so the client never redoes locale-dependent
  // formatting (which would mismatch the SSR output and fail hydration).
  submittedAtLabel: string;
};

export function ReviewQueue({ initialSubmissions }: { initialSubmissions: QueueSubmission[] }) {
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function review(id: string, status: "approved" | "rejected") {
    setPendingId(id);
    const res = await fetch(`/api/submissions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setPendingId(null);
    if (res.ok) {
      setSubmissions((subs) => subs.filter((s) => s.id !== id));
    }
  }

  if (submissions.length === 0) {
    return <p className="box-body text-(--ink-muted)">No submissions are awaiting review.</p>;
  }

  return (
    <table className="data-grid">
      <thead>
        <tr>
          <th>Form</th>
          <th>Submitted By</th>
          <th>Date</th>
          <th>Answers</th>
          <th className="w-px">Decision</th>
        </tr>
      </thead>
      <tbody>
        {submissions.map((s) => (
          <tr key={s.id}>
            <td className="font-bold">{s.formTitle}</td>
            <td>
              {s.submitterName ?? "-"}
              {s.submitterEmail && <div className="text-(--ink-muted)">{s.submitterEmail}</div>}
            </td>
            <td className="whitespace-nowrap">{s.submittedAtLabel}</td>
            <td>
              <table className="info">
                <tbody>
                  {s.answers.map((a, i) => (
                    <tr key={i}>
                      <th className="text-left! font-normal! text-(--ink-muted)!">{a.label}:</th>
                      <td className="wrap-break-word">{a.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </td>
            <td className="whitespace-nowrap">
              <span className="flex gap-1">
                <Button variant="success" size="sm" onClick={() => review(s.id, "approved")} disabled={pendingId === s.id}>
                  Approve
                </Button>
                <Button variant="danger" size="sm" onClick={() => review(s.id, "rejected")} disabled={pendingId === s.id}>
                  Reject
                </Button>
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
