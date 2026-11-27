import { formatDateTime, formatSize } from "@/lib/format";

export type ThreadMessage = {
  id: string;
  authorType: string;
  authorName: string | null;
  authorEmail: string | null;
  body: string;
  internal: boolean;
  via: string;
  createdAt: Date;
  attachments: { id: string; filename: string; size: number; contentType: string }[];
};

// The conversation on a ticket, oldest first, as a list of message boxes
// each with a grey header row. The requester's view never receives internal
// notes; the help desk sees them in yellow.
export function TicketThread({
  messages,
  view,
  requesterEmail,
}: {
  messages: ThreadMessage[];
  view: "agent" | "requester";
  requesterEmail: string;
}) {
  return (
    <ol className="space-y-2">
      {messages.map((m) => {
        if (m.authorType === "system") {
          return (
            <li key={m.id} className="msg-info text-[11px]">
              <b>System:</b> {m.body} <span className="text-(--ink-muted)">({formatDateTime(m.createdAt)})</span>
            </li>
          );
        }

        const fromHelpDesk = m.authorType === "agent";
        const name =
          view === "requester" && fromHelpDesk ? `${m.authorName ?? "Support"} (Help Desk)` : m.authorName ?? m.authorEmail ?? "Unknown";
        const isRequester = m.authorType === "requester" && m.authorEmail === requesterEmail;

        return (
          <li key={m.id} className={`border ${m.internal ? "border-[#cc9900] bg-(--flame-soft)" : "border-(--line-strong) bg-white"}`}>
            <div
              className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b px-2 py-1 text-[11px] ${
                m.internal ? "border-[#cc9900] bg-[#ffeb99]" : fromHelpDesk ? "border-(--line-strong) bg-(--ember-soft)" : "border-(--line-strong) bg-(--header-bg)"
              }`}
            >
              <b>{name}</b>
              {view === "agent" && m.authorEmail && !fromHelpDesk && <span className="text-(--ink-muted)">&lt;{m.authorEmail}&gt;</span>}
              {view === "agent" && isRequester && <span className="text-(--ink-muted)">[Requester]</span>}
              {view === "agent" && fromHelpDesk && !m.internal && <span className="text-(--ink-muted)">[Help Desk]</span>}
              {m.internal && <b className="text-(--flame-text)">[INTERNAL NOTE - not visible to requester]</b>}
              <span className="ml-auto text-(--ink-muted)">
                {formatDateTime(m.createdAt)} via {m.via === "email" ? "Email" : m.via === "web" ? "Portal" : m.via}
              </span>
            </div>
            <div className="prose-plain p-2">{m.body}</div>
            {m.attachments.length > 0 && (
              <div className="border-t border-dashed border-(--line) px-2 py-1 text-[11px]">
                <b>Attachments:</b>{" "}
                {m.attachments.map((a, i) => (
                  <span key={a.id}>
                    {i > 0 && ", "}
                    <a href={`/api/tickets/attachments/${a.id}`} target="_blank" rel="noopener">
                      {a.filename}
                    </a>{" "}
                    <span className="text-(--ink-muted)">({formatSize(a.size)})</span>
                  </span>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
