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
  // Update My Details requests: approving writes the changes to authentik.
  isProfile?: boolean;
  syncError?: string | null;
};

export function ReviewQueue({ initialSubmissions }: { initialSubmissions: QueueSubmission[] }) {
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function review(s: QueueSubmission, status: "approved" | "rejected") {
    if (s.isProfile && status === "approved" && !window.confirm(`Approve and apply these changes to ${s.submitterName ?? "this user"}'s account now?`)) return;
    setPendingId(s.id);
    setErrors((e) => {
      const next = { ...e };
      delete next[s.id];
      return next;
    });
    const res = await fetch(`/api/submissions/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).catch(() => null);
    setPendingId(null);
    if (res?.ok) {
      setSubmissions((subs) => subs.filter((x) => x.id !== s.id));
    } else {
      const json = await res?.json().catch(() => ({}));
      setErrors((e) => ({ ...e, [s.id]: json?.error ?? "The decision could not be saved. Try again." }));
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
            <td>
              <b>{s.formTitle}</b>
              {s.isProfile && <div className="text-[10px] text-(--ink-muted)">Approving updates the account automatically.</div>}
            </td>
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
              {(errors[s.id] || s.syncError) && <p className="msg-err mt-1">Error: {errors[s.id] ?? `Last attempt to update the account failed: ${s.syncError}`}</p>}
            </td>
            <td className="whitespace-nowrap">
              <span className="flex gap-1">
                <Button variant="success" size="sm" onClick={() => review(s, "approved")} disabled={pendingId === s.id}>
                  {s.isProfile ? "Approve & Apply" : "Approve"}
                </Button>
                <Button variant="danger" size="sm" onClick={() => review(s, "rejected")} disabled={pendingId === s.id}>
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
