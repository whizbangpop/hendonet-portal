"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/app/components/ui/Button";
import { FilePicker } from "@/app/components/FilePicker";
import { STATUS_LABEL, type TicketStatus } from "@/lib/ticket-meta";

export function ReplyBox({
  ticketNumber,
  view,
  maxFiles,
  maxMb,
  requesterName,
  resolved,
  asRequester = false,
}: {
  ticketNumber: number;
  view: "agent" | "requester";
  maxFiles: number;
  maxMb: number;
  requesterName?: string | null;
  resolved?: boolean;
  asRequester?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"reply" | "note">("reply");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<TicketStatus>("waiting");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const note = view === "agent" && mode === "note";

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() && files.length === 0) return;
    setSending(true);
    setError(null);
    const data = new FormData();
    data.set("body", body);
    if (view === "agent") {
      data.set("internal", String(note));
      if (!note) data.set("status", status);
    }
    if (asRequester) data.set("asRequester", "true");
    for (const f of files) data.append("files", f);

    const res = await fetch(`/api/tickets/${ticketNumber}/messages`, { method: "POST", body: data }).catch(() => null);
    setSending(false);
    if (res?.ok) {
      setBody("");
      setFiles([]);
      router.refresh();
    } else {
      const json = await res?.json().catch(() => ({}));
      setError(json?.error ?? "The message could not be sent. Try again.");
    }
  }

  const title = view === "agent" ? (note ? "Add Internal Note" : "Reply to Requester") : resolved ? "Reopen Ticket" : "Add Reply";

  return (
    <form onSubmit={send} className={`box ${note ? "border-[#cc9900]" : ""}`}>
      <div className={`box-title ${note ? "bg-[#cc9900]!" : ""}`}>{title}</div>
      {view === "agent" && (
        <div className="flex flex-wrap gap-4 border-b border-(--line) bg-(--surface-alt) px-2 py-1">
          <label className="flex cursor-pointer items-center gap-1">
            <input type="radio" name={`mode-${ticketNumber}`} checked={mode === "reply"} onChange={() => setMode("reply")} />
            Reply to {requesterName ?? "requester"} (sent by email)
          </label>
          <label className="flex cursor-pointer items-center gap-1">
            <input type="radio" name={`mode-${ticketNumber}`} checked={mode === "note"} onChange={() => setMode("note")} />
            Internal note (help desk only)
          </label>
        </div>
      )}
      <div className={`box-body space-y-2 ${note ? "bg-(--flame-soft)" : ""}`}>
        <label htmlFor={`reply-${ticketNumber}`} className="sr-only">
          {note ? "Internal note" : "Your reply"}
        </label>
        <textarea
          id={`reply-${ticketNumber}`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={resolved && view === "requester" ? "Replying will reopen this ticket." : ""}
          className="min-h-28 w-full resize-y border border-(--control) bg-white px-1 py-0.5 text-[12px] placeholder:text-[#999999] focus:outline focus:outline-1 focus:outline-(--navy)"
        />
        <FilePicker files={files} onChange={setFiles} maxFiles={maxFiles} maxMb={maxMb} compact />
        {error && <p className="msg-err">Error: {error}</p>}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-(--line) pt-2">
          {view === "agent" && !note && (
            <label className="flex items-center gap-1.5">
              Set status to:
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TicketStatus)}
                className="min-h-[22px] cursor-pointer border border-(--control) bg-white px-0.5 text-[12px]"
              >
                {(["waiting", "open", "resolved"] as const).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s].agent}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Button type="submit" disabled={sending || (!body.trim() && files.length === 0)}>
            {sending ? "Sending..." : note ? "Save Note" : "Send Reply"}
          </Button>
        </div>
      </div>
    </form>
  );
}
