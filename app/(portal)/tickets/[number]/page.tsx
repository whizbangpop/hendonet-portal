import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { requireUser, isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { attachmentLimits } from "@/lib/attachments";
import { canViewTicket } from "@/lib/tickets";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/app/components/PageHeader";
import { TicketThread } from "@/app/components/TicketThread";
import { ReplyBox } from "@/app/components/ReplyBox";
import { RequesterStatusButton } from "@/app/components/TicketActions";
import { TicketStatusPill, PriorityTag } from "@/app/components/StatusPill";

export async function generateMetadata({ params }: { params: Promise<{ number: string }> }) {
  return { title: `Ticket #${(await params).number}` };
}

export default async function TicketPage({
  params,
  searchParams,
}: {
  params: Promise<{ number: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  const { number } = await params;
  const session = await requireUser(`/tickets/${number}`);
  const n = Number(number);
  if (!Number.isInteger(n)) notFound();

  const ticket = await prisma.ticket.findUnique({
    where: { number: n },
    include: {
      messages: {
        where: { internal: false },
        orderBy: { createdAt: "asc" },
        include: { attachments: { select: { id: true, filename: true, size: true, contentType: true } } },
      },
    },
  });
  if (!ticket || !canViewTicket(session, ticket)) notFound();

  const mine = ticket.requesterId === session.user.id || ticket.requesterEmail === session.user.email?.toLowerCase();
  // Admins looking at someone else's ticket get the help desk view.
  if (!mine && isAdmin(session)) redirect(`/admin/tickets/${ticket.number}`);

  const { new: justCreated } = await searchParams;
  const { maxFiles, maxBytes } = attachmentLimits();

  return (
    <div className="space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "My Tickets", href: "/tickets" }, { label: `#${ticket.number}` }]}
        title={`Ticket #${ticket.number}: ${ticket.subject}`}
        actions={<RequesterStatusButton number={ticket.number} status={ticket.status} />}
      />

      {justCreated && (
        <p className="msg-ok">
          Ticket <b>#{ticket.number}</b> has been created. A confirmation has been sent to your email address. You can reply here or to that email.
        </p>
      )}
      {ticket.status === "waiting" && <p className="msg-warn">The help desk is waiting for your reply. Add a reply below.</p>}

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[1fr_260px]">
        <div className="min-w-0 space-y-3">
          <TicketThread messages={ticket.messages} view="requester" requesterEmail={ticket.requesterEmail} />
          <ReplyBox
            ticketNumber={ticket.number}
            view="requester"
            maxFiles={maxFiles}
            maxMb={Math.round(maxBytes / 1024 / 1024)}
            resolved={ticket.status === "resolved"}
            asRequester
          />
        </div>
        <aside className="box">
          <div className="box-title">Ticket Details</div>
          <div className="box-body">
            <table className="info w-full">
              <tbody>
                <tr>
                  <th>Number:</th>
                  <td>#{ticket.number}</td>
                </tr>
                <tr>
                  <th>Status:</th>
                  <td>
                    <TicketStatusPill status={ticket.status} view="requester" />
                  </td>
                </tr>
                <tr>
                  <th>Priority:</th>
                  <td>
                    <PriorityTag priority={ticket.priority} />
                  </td>
                </tr>
                <tr>
                  <th>Category:</th>
                  <td>{ticket.category ?? "-"}</td>
                </tr>
                <tr>
                  <th>Opened:</th>
                  <td>{formatDateTime(ticket.createdAt)}</td>
                </tr>
                <tr>
                  <th>Updated:</th>
                  <td>{formatDateTime(ticket.lastActivityAt)}</td>
                </tr>
                <tr>
                  <th>Assigned to:</th>
                  <td>{ticket.assigneeName ?? "Unassigned"}</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-2 border-t border-(--line) pt-1.5">
              <Link href="/tickets">Return to My Tickets</Link>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
