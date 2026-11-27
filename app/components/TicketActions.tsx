"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/app/components/ui/Button";
import { UserPicker, type PickedUser } from "@/app/components/UserPicker";
import { PRIORITY_LABEL, STATUS_LABEL, TICKET_PRIORITIES, TICKET_STATUSES } from "@/lib/ticket-meta";

async function patch(number: number, body: Record<string, unknown>) {
  const res = await fetch(`/api/tickets/${number}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  return !!res?.ok;
}

// For the person who raised it: mark it sorted, or bring it back.
export function RequesterStatusButton({ number, status }: { number: number; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const resolved = status === "resolved";
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        if (await patch(number, { status: resolved ? "open" : "resolved" })) router.refresh();
        setBusy(false);
      }}
    >
      {resolved ? "Reopen Ticket" : "Close Ticket (Resolved)"}
    </Button>
  );
}

// The help desk's side panel: status, priority, category and assignee.
export function AgentControls({
  number,
  status,
  priority,
  category,
  categories,
  assignee,
  me,
}: {
  number: number;
  status: string;
  priority: string;
  category: string | null;
  categories: string[];
  assignee: { id: string; name: string | null } | null;
  me: { id: string; name: string | null; email: string | null };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState(false);

  async function update(body: Record<string, unknown>) {
    setBusy(true);
    setError(false);
    const ok = await patch(number, body);
    setBusy(false);
    if (ok) router.refresh();
    else setError(true);
  }

  const sel = "min-h-[22px] w-full cursor-pointer border border-(--control) bg-white px-0.5 text-[12px]";

  return (
    <div className="space-y-2">
      <table className="info w-full">
        <tbody>
          <tr>
            <th className="pt-[5px]!">
              <label htmlFor={`st-${number}`}>Status:</label>
            </th>
            <td>
              <select id={`st-${number}`} className={sel} value={status} disabled={busy} onChange={(e) => update({ status: e.target.value })}>
                {TICKET_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s].agent}
                  </option>
                ))}
              </select>
            </td>
          </tr>
          <tr>
            <th className="pt-[5px]!">
              <label htmlFor={`pr-${number}`}>Priority:</label>
            </th>
            <td>
              <select id={`pr-${number}`} className={sel} value={priority} disabled={busy} onChange={(e) => update({ priority: e.target.value })}>
                {TICKET_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABEL[p]}
                  </option>
                ))}
              </select>
            </td>
          </tr>
          {categories.length > 0 && (
            <tr>
              <th className="pt-[5px]!">
                <label htmlFor={`ca-${number}`}>Category:</label>
              </th>
              <td>
                <select
                  id={`ca-${number}`}
                  className={sel}
                  value={category ?? ""}
                  disabled={busy}
                  onChange={(e) => update({ category: e.target.value || null })}
                >
                  <option value="">-- None --</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          )}
          <tr>
            <th>Assigned to:</th>
            <td>
              <b className={assignee ? "" : "font-normal text-(--ink-muted)"}>{assignee ? assignee.name ?? assignee.id : "Unassigned"}</b>
            </td>
          </tr>
        </tbody>
      </table>

      {picking ? (
        <div className="space-y-1.5 border-t border-(--line) pt-2">
          <UserPicker
            onSelect={(u: PickedUser | null) => {
              if (!u) return;
              setPicking(false);
              update({ assignee: { id: u.id, name: u.name, email: u.email } });
            }}
          />
          <Button variant="secondary" size="sm" onClick={() => setPicking(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1 border-t border-(--line) pt-2">
          {assignee?.id !== me.id && (
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => update({ assignee: me })}>
              Assign to Me
            </Button>
          )}
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => setPicking(true)}>
            Assign to...
          </Button>
          {assignee && (
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => update({ assignee: null })}>
              Unassign
            </Button>
          )}
        </div>
      )}
      {error && <p className="msg-err">Error: The change could not be saved. Try again.</p>}
    </div>
  );
}

export function DeleteTicketButton({ number }: { number: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="danger"
      size="sm"
      disabled={busy}
      onClick={async () => {
        if (!window.confirm(`Delete ticket #${number} and all of its attachments? This cannot be undone.`)) return;
        setBusy(true);
        const res = await fetch(`/api/tickets/${number}`, { method: "DELETE" }).catch(() => null);
        if (res?.ok) {
          router.push("/admin/tickets");
          router.refresh();
        } else setBusy(false);
      }}
    >
      Delete Ticket
    </Button>
  );
}

export function CheckMailboxButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        size="sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setResult(null);
          const res = await fetch("/api/tickets/mailbox", { method: "POST" }).catch(() => null);
          const json = await res?.json().catch(() => ({}));
          setBusy(false);
          if (res?.ok && json?.ok) {
            const n = (json.imported ?? 0) + (json.replies ?? 0);
            setResult(n === 0 ? "No new messages." : `${n} new ${n === 1 ? "message" : "messages"} processed.`);
            router.refresh();
          } else setResult(json?.error ?? "Error: could not connect to the mailbox.");
        }}
      >
        {busy ? "Checking..." : "Check Mailbox Now"}
      </Button>
      {result && <span className="text-[11px]">{result}</span>}
    </span>
  );
}
