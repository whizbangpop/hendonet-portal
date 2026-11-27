import Link from "next/link";
import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { imapConfigured, imapSettings, mailboxStatus } from "@/lib/imap";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/app/components/PageHeader";
import { PriorityTag, TicketStatusPill } from "@/app/components/StatusPill";
import { CheckMailboxButton } from "@/app/components/TicketActions";
import { STATUS_LABEL, isStatus } from "@/lib/ticket-meta";

export const metadata = { title: "Help Desk" };

type Search = { status?: string; who?: string; q?: string };

const PRIORITY_ORDER: Record<string, number> = { urgent: 0, high: 1, normal: 2, low: 3 };

export default async function HelpDeskPage({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const status = sp.status === "all" ? "all" : isStatus(sp.status) ? sp.status : "open";
  const who = sp.who === "mine" || sp.who === "unassigned" ? sp.who : "any";
  const q = (sp.q ?? "").trim();
  const asNumber = Number(q.replace(/^#/, ""));

  const where = {
    ...(status !== "all" ? { status } : {}),
    ...(who === "mine" ? { assigneeId: session.user.id } : who === "unassigned" ? { assigneeId: null } : {}),
    ...(q
      ? {
          OR: [
            { subject: { contains: q } },
            { requesterEmail: { contains: q.toLowerCase() } },
            { requesterName: { contains: q } },
            ...(Number.isInteger(asNumber) && asNumber > 0 ? [{ number: asNumber }] : []),
          ],
        }
      : {}),
  };

  const [tickets, counts, mailbox] = await Promise.all([
    prisma.ticket.findMany({ where, orderBy: { lastActivityAt: "desc" }, take: 200 }),
    prisma.ticket.groupBy({ by: ["status"], _count: true }),
    imapConfigured() ? mailboxStatus() : null,
  ]);
  // Open work goes most urgent first; everything else most recent first.
  if (status === "open") tickets.sort((a, b) => (PRIORITY_ORDER[a.priority] ?? 2) - (PRIORITY_ORDER[b.priority] ?? 2));

  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const href = (patch: Partial<Search>) => {
    const p = new URLSearchParams();
    const next = { status, who, q, ...patch };
    if (next.status !== "open") p.set("status", next.status!);
    if (next.who !== "any") p.set("who", next.who!);
    if (next.q) p.set("q", next.q);
    const s = p.toString();
    return `/admin/tickets${s ? `?${s}` : ""}`;
  };
  const filter = (active: boolean) => (active ? "font-bold text-(--ink) no-underline visited:text-(--ink)" : "");

  return (
    <div className="space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Help Desk" }]}
        title="Help Desk"
        description="Tickets raised from the Request Support button, the support mailbox and forms."
      />

      <section className="box">
        <div className="box-title">Support Mailbox (IMAP)</div>
        <div className="box-body flex flex-wrap items-center justify-between gap-2">
          {imapConfigured() ? (
            <>
              <table className="info">
                <tbody>
                  <tr>
                    <th>Folder:</th>
                    <td className="font-mono">{imapSettings().folder}</td>
                  </tr>
                  <tr>
                    <th>Status:</th>
                    <td>
                      {!mailbox ? (
                        <span className="text-(--ink-muted)">Not checked yet</span>
                      ) : mailbox.ok ? (
                        <span className="font-bold text-(--ok)">OK</span>
                      ) : (
                        <span className="font-bold text-(--danger)">CONNECTION FAILED</span>
                      )}
                      {mailbox && <span className="text-(--ink-muted)"> - last checked {formatDateTime(new Date(mailbox.lastRunAt))}</span>}
                    </td>
                  </tr>
                  {mailbox && !mailbox.ok && (
                    <tr>
                      <th>Error:</th>
                      <td className="text-(--danger)">{mailbox.error}</td>
                    </tr>
                  )}
                </tbody>
              </table>
              <CheckMailboxButton />
            </>
          ) : (
            <p className="msg-info w-full">
              Email intake is not configured. Tickets can only be raised from the portal and forms. Set the IMAP_ settings to enable it.
            </p>
          )}
        </div>
      </section>

      <section className="box">
        <div className="box-title">Ticket Queue</div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--line-strong) bg-(--surface-alt) px-2 py-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold">Status:</span>
            {(["open", "waiting", "resolved"] as const).map((s) => (
              <Link key={s} href={href({ status: s })} className={filter(status === s)}>
                {STATUS_LABEL[s].agent} ({count(s)})
              </Link>
            ))}
            <Link href={href({ status: "all" })} className={filter(status === "all")}>
              All
            </Link>
            <span className="text-(--line-strong)">|</span>
            <span className="font-bold">Assigned:</span>
            {(
              [
                ["any", "Anyone"],
                ["mine", "Me"],
                ["unassigned", "Unassigned"],
              ] as const
            ).map(([w, label]) => (
              <Link key={w} href={href({ who: w })} className={filter(who === w)}>
                {label}
              </Link>
            ))}
          </div>
          <form action="/admin/tickets" className="flex items-center gap-1">
            {status !== "open" && <input type="hidden" name="status" value={status} />}
            {who !== "any" && <input type="hidden" name="who" value={who} />}
            <label htmlFor="q" className="font-bold">
              Search:
            </label>
            <input
              id="q"
              name="q"
              defaultValue={q}
              placeholder="Subject, name or #1042"
              className="min-h-[22px] w-48 border border-(--control) bg-white px-1 text-[12px] placeholder:text-[#999999]"
            />
            <button type="submit" className="btn btn-sm">
              Go
            </button>
          </form>
        </div>

        {tickets.length === 0 ? (
          <p className="box-body text-(--ink-muted)">No tickets match the current filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-grid min-w-[760px]">
              <thead>
                <tr>
                  <th className="w-px">Ticket</th>
                  <th>Subject</th>
                  <th>Requester</th>
                  <th>Source</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned To</th>
                  <th>Last Activity</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <Link href={`/admin/tickets/${t.number}`}>#{t.number}</Link>
                    </td>
                    <td className="max-w-[300px]">
                      <Link href={`/admin/tickets/${t.number}`} className="text-(--ink) no-underline visited:text-(--ink) hover:underline">
                        {t.subject}
                      </Link>
                    </td>
                    <td className="max-w-[180px] truncate" title={t.requesterEmail}>
                      {t.requesterName ?? t.requesterEmail}
                    </td>
                    <td>{t.source === "email" ? "Email" : t.source === "form" ? "Form" : "Portal"}</td>
                    <td>{t.category ?? "-"}</td>
                    <td>
                      <PriorityTag priority={t.priority} />
                    </td>
                    <td>
                      <TicketStatusPill status={t.status} />
                    </td>
                    <td>{t.assigneeId === session.user.id ? <b>Me</b> : t.assigneeName ?? <span className="text-(--ink-muted)">Unassigned</span>}</td>
                    <td className="whitespace-nowrap">{formatDateTime(t.lastActivityAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-(--line) bg-(--surface-alt) px-2 py-1 text-[10px] text-(--ink-muted)">
          {tickets.length} ticket{tickets.length === 1 ? "" : "s"} shown{tickets.length === 200 ? " (limit reached, refine the search)" : ""}.
        </div>
      </section>
    </div>
  );
}
