"use client";

import { useState } from "react";
import { Button } from "@/app/components/ui/Button";
import { FilePicker } from "@/app/components/FilePicker";
import { PRIORITY_HINT, PRIORITY_LABEL, TICKET_PRIORITIES, type TicketPriority } from "@/lib/ticket-meta";

const input = "min-h-[22px] w-full border border-(--control) bg-white px-1 py-0.5 text-[12px] focus:outline focus:outline-1 focus:outline-(--navy)";

// Labels on the left, fields on the right, like the label printing system.
export function TicketForm({
  categories,
  maxFiles,
  maxMb,
  onCreated,
  onCancel,
}: {
  categories: string[];
  maxFiles: number;
  maxMb: number;
  onCreated: (number: number) => void;
  onCancel?: () => void;
}) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<TicketPriority>("normal");
  const [category, setCategory] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!subject.trim() || !body.trim()) {
      setError("Subject and Description are required.");
      return;
    }
    setSending(true);
    const data = new FormData();
    data.set("subject", subject);
    data.set("body", body);
    data.set("priority", priority);
    if (category) data.set("category", category);
    for (const f of files) data.append("files", f);

    const res = await fetch("/api/tickets", { method: "POST", body: data }).catch(() => null);
    setSending(false);
    const json = await res?.json().catch(() => ({}));
    if (res?.ok && json?.number) onCreated(json.number);
    else setError(json?.error ?? "The request could not be sent. Check your connection and try again.");
  }

  const row = "grid grid-cols-1 gap-1 py-1 sm:grid-cols-[110px_1fr] sm:gap-2";
  const lbl = "pt-[3px] sm:text-right";

  return (
    <form onSubmit={submit} noValidate>
      <div className={row}>
        <label htmlFor="t-subject" className={lbl}>
          <span className="font-bold text-(--danger)">*</span> Subject:
        </label>
        <input id="t-subject" className={input} value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} autoFocus required />
      </div>
      <div className={row}>
        <label htmlFor="t-body" className={lbl}>
          <span className="font-bold text-(--danger)">*</span> Description:
        </label>
        <div>
          <textarea id="t-body" className={`${input} min-h-32 resize-y`} value={body} onChange={(e) => setBody(e.target.value)} required />
          <div className="text-[10px] text-(--ink-muted)">Describe what you were doing, what happened, and when it started.</div>
        </div>
      </div>
      {categories.length > 0 && (
        <div className={row}>
          <label htmlFor="t-cat" className={lbl}>
            Category:
          </label>
          <select id="t-cat" className={`${input} sm:w-64`} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">-- Select --</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className={row}>
        <label htmlFor="t-pri" className={lbl}>
          Priority:
        </label>
        <select id="t-pri" className={`${input} sm:w-64`} value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)}>
          {TICKET_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABEL[p]} - {PRIORITY_HINT[p]}
            </option>
          ))}
        </select>
      </div>
      <div className={row}>
        <span className={lbl}>Attachments:</span>
        <FilePicker files={files} onChange={setFiles} maxFiles={maxFiles} maxMb={maxMb} />
      </div>

      <p className="mt-1 text-[10px] text-(--ink-muted)">
        <span className="font-bold text-(--danger)">*</span> Required field
      </p>

      {error && (
        <p role="alert" className="msg-err mt-2">
          Error: {error}
        </p>
      )}

      <div className="mt-2 flex flex-wrap justify-end gap-2 border-t border-(--line) pt-2">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={sending}>
          {sending ? "Submitting..." : "Submit Request"}
        </Button>
      </div>
    </form>
  );
}
