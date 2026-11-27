import Link from "next/link";
import { requireUser } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { attachmentLimits } from "@/lib/attachments";
import { myTicketsWhere, ticketCategories } from "@/lib/tickets";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/app/components/PageHeader";
import { GetHelpButton } from "@/app/components/GetHelpButton";
import { TicketStatusPill, PriorityTag } from "@/app/components/StatusPill";
import { SubTabs } from "@/app/components/SubTabs";

export const metadata = { title: "My Tickets" };

export default async function MyTicketsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const session = await requireUser("/tickets");
  const { show } = await searchParams;
  const showSorted = show === "sorted";
  const { maxFiles, maxBytes } = attachmentLimits();

  const [tickets, openCount, sortedCount] = await Promise.all([
    prisma.ticket.findMany({
      where: { ...myTicketsWhere(session), status: showSorted ? "resolved" : { not: "resolved" } },
      orderBy: { lastActivityAt: "desc" },
      include: { _count: { select: { messages: { where: { internal: false, authorType: { not: "system" } } } } } },
    }),
    prisma.ticket.count({ where: { ...myTicketsWhere(session), status: { not: "resolved" } } }),
    prisma.ticket.count({ where: { ...myTicketsWhere(session), status: "resolved" } }),
  ]);

  return (
    <div className="space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "My Tickets" }]}
        title="My Tickets"
        description="Support requests you have raised, from this portal, by email or from a form."
        actions={<GetHelpButton categories={ticketCategories()} maxFiles={maxFiles} maxMb={Math.round(maxBytes / 1024 / 1024)} />}
      />

      <section className="box">
        <SubTabs
          tabs={[
            { href: "/tickets", label: `Open (${openCount})`, active: !showSorted },
            { href: "/tickets?show=sorted", label: `Resolved (${sortedCount})`, active: showSorted },
          ]}
        />
        {tickets.length === 0 ? (
          <p className="box-body text-(--ink-muted)">{showSorted ? "No resolved tickets found." : "You have no open tickets."}</p>
        ) : (
          <table className="data-grid">
            <thead>
              <tr>
                <th className="w-px">Ticket</th>
                <th>Subject</th>
                <th>Category</th>
                <th>Priority</th>
                <th className="w-px">Messages</th>
                <th>Last Updated</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.id}>
                  <td>
                    <Link href={`/tickets/${t.number}`}>#{t.number}</Link>
                  </td>
                  <td>
                    <Link href={`/tickets/${t.number}`} className="text-(--ink) no-underline visited:text-(--ink) hover:underline">
                      {t.subject}
                    </Link>
                  </td>
                  <td>{t.category ?? "-"}</td>
                  <td>
                    <PriorityTag priority={t.priority} />
                  </td>
                  <td className="text-right">{t._count.messages}</td>
                  <td className="whitespace-nowrap">{formatDateTime(t.lastActivityAt)}</td>
                  <td>
                    <TicketStatusPill status={t.status} view="requester" />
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
