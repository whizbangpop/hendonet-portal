import { STATUS_LABEL, PRIORITY_LABEL, type TicketPriority, type TicketStatus } from "@/lib/ticket-meta";

// Status as bold coloured text after a small filled square, like the printer
// status in the label printing system. The square's fill differs per state.
const STATUS_STYLE: Record<TicketStatus, { text: string; sq: string }> = {
  open: { text: "text-(--flame-text)", sq: "bg-(--flame)" },
  waiting: { text: "text-(--ink-muted)", sq: "bg-white" },
  resolved: { text: "text-(--ok)", sq: "bg-[#00aa00]" },
};

export function TicketStatusPill({ status, view = "agent" }: { status: string; view?: "agent" | "requester" }) {
  const s = (status in STATUS_STYLE ? status : "open") as TicketStatus;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] font-bold ${STATUS_STYLE[s].text}`}>
      <span className={`h-[9px] w-[9px] shrink-0 border border-[#333333] ${STATUS_STYLE[s].sq}`} aria-hidden />
      {STATUS_LABEL[s][view]}
    </span>
  );
}

export function PriorityTag({ priority }: { priority: string }) {
  const p = (priority in PRIORITY_LABEL ? priority : "normal") as TicketPriority;
  if (p === "urgent") {
    return <span className="whitespace-nowrap bg-(--danger) px-1.5 text-[10px] font-bold leading-[15px] text-white">URGENT</span>;
  }
  if (p === "high") return <span className="text-[11px] font-bold text-(--danger-text)">High</span>;
  return <span className="text-[11px] text-(--ink-muted)">{PRIORITY_LABEL[p]}</span>;
}
