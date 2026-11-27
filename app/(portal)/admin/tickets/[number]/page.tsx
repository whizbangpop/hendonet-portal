import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { attachmentLimits } from "@/lib/attachments";
import { ticketCategories } from "@/lib/tickets";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/app/components/PageHeader";
import { TicketThread } from "@/app/components/TicketThread";
import { ReplyBox } from "@/app/components/ReplyBox";
import { AgentControls, DeleteTicketButton } from "@/app/components/TicketActions";
import { PriorityTag, TicketStatusPill } from "@/app/components/StatusPill";
import { Card } from "@/app/components/ui/Card";

export async function generateMetadata({ params }: { params: Promise<{ number: string }> }) {
  return { title: `Ticket #${(await params).number} - Help Desk` };
}

const SOURCE: Record<string, string> = { web: "Portal", email: "Email", form: "Form" };

export default async function AgentTicketPage({ params }: { params: Promise<{ number: string }> }) {
  const session = await requireAdmin();
  const n = Number((await params).number);
  if (!Number.isInteger(n)) notFound();

  const ticket = await prisma.ticket.findUnique({
    where: { number: n },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        include: { attachments: { select: { id: true, filename: true, size: true, contentType: true } } },
      },
      submission: { select: { id: true, formId: true, status: true, form: { select: { title: true } } } },
    },
  });
  if (!ticket) notFound();

  const others = await prisma.ticket.count({
    where: { requesterEmail: ticket.requesterEmail, id: { not: ticket.id } },
  });
  const { maxFiles, maxBytes } = attachmentLimits();

  return (
    <div className="space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Help Desk", href: "/admin/tickets" }, { label: `#${ticket.number}` }]}
        title={`Ticket #${ticket.number}: ${ticket.subject}`}
        actions={<DeleteTicketButton number={ticket.number} />}
      />

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-3">
          <TicketThread messages={ticket.messages} view="agent" requesterEmail={ticket.requesterEmail} />
          <ReplyBox
            ticketNumber={ticket.number}
            view="agent"
            requesterName={ticket.requesterName}
            maxFiles={maxFiles}
            maxMb={Math.round(maxBytes / 1024 / 1024)}
          />
        </div>

        <aside className="space-y-3">
          <Card title="Ticket Properties">
            <table className="info mb-2 w-full">
              <tbody>
                <tr>
                  <th>Status:</th>
                  <td>
                    <TicketStatusPill status={ticket.status} />
                  </td>
                </tr>
                <tr>
                  <th>Priority:</th>
                  <td>
                    <PriorityTag priority={ticket.priority} />
                  </td>
                </tr>
                <tr>
                  <th>Source:</th>
                  <td>{SOURCE[ticket.source] ?? ticket.source}</td>
                </tr>
                <tr>
                  <th>Opened:</th>
                  <td>{formatDateTime(ticket.createdAt)}</td>
                </tr>
              </tbody>
            </table>
            <div className="section-bar -mx-2 mb-2">Update</div>
            <AgentControls
              number={ticket.number}
              status={ticket.status}
              priority={ticket.priority}
              category={ticket.category}
              categories={ticketCategories()}
              assignee={ticket.assigneeId ? { id: ticket.assigneeId, name: ticket.assigneeName } : null}
              me={{ id: session.user.id, name: session.user.name, email: session.user.email }}
            />
          </Card>

          <Card title="Requester">
            <table className="info w-full">
              <tbody>
                <tr>
                  <th>Name:</th>
                  <td>{ticket.requesterName ?? "-"}</td>
                </tr>
                <tr>
                  <th>Email:</th>
                  <td className="break-all">
                    <a href={`mailto:${ticket.requesterEmail}`}>{ticket.requesterEmail}</a>
                  </td>
                </tr>
                <tr>
                  <th>Username:</th>
                  <td>{ticket.requesterId ?? "- (email only)"}</td>
                </tr>
                <tr>
                  <th>Other tickets:</th>
                  <td>
                    {others > 0 ? (
                      <Link href={`/admin/tickets?status=all&q=${encodeURIComponent(ticket.requesterEmail)}`}>{others}</Link>
                    ) : (
                      "0"
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </Card>

          {ticket.submission && (
            <Card title="Linked Form Submission">
              <p>
                <Link href={`/admin/forms/${ticket.submission.formId}/submissions`}>{ticket.submission.form.title}</Link> (
                {ticket.submission.status})
              </p>
              <p className="mt-1.5 text-[11px] text-(--ink-muted)">Approving or rejecting the submission adds the outcome to this ticket and emails the requester.</p>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
