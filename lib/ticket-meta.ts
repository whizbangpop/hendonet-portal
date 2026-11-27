// Labels and options shared by the server and the browser.

export const TICKET_STATUSES = ["open", "waiting", "resolved"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

// What the person who raised it sees, and what the help desk sees.
export const STATUS_LABEL: Record<TicketStatus, { requester: string; agent: string }> = {
  open: { requester: "Open", agent: "Open" },
  waiting: { requester: "Awaiting Your Reply", agent: "Awaiting Customer" },
  resolved: { requester: "Resolved", agent: "Resolved" },
};

export const PRIORITY_LABEL: Record<TicketPriority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

export const PRIORITY_HINT: Record<TicketPriority, string> = {
  low: "No impact on use",
  normal: "Minor problem",
  high: "Unable to use a service",
  urgent: "Service outage",
};

export function isStatus(v: unknown): v is TicketStatus {
  return typeof v === "string" && (TICKET_STATUSES as readonly string[]).includes(v);
}

export function isPriority(v: unknown): v is TicketPriority {
  return typeof v === "string" && (TICKET_PRIORITIES as readonly string[]).includes(v);
}

export function formatTicketNumber(n: number) {
  return `#${n}`;
}
