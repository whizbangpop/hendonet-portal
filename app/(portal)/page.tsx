import Link from "next/link";
import { requireUser, isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { attachmentLimits } from "@/lib/attachments";
import { myTicketsWhere, ticketCategories } from "@/lib/tickets";
import { SSO_NAME } from "@/lib/brand";
import { PROFILE_FORM_ID, profileUpdatesAvailable } from "@/lib/profile";
import { GetHelpButton } from "@/app/components/GetHelpButton";
import { LinkIcon } from "@/app/components/LinkIcon";
import { TicketStatusPill, PriorityTag } from "@/app/components/StatusPill";
import { formatDateTime } from "@/lib/format";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await requireUser();
  const { user } = session;
  const admin = isAdmin(session);
  const { error } = await searchParams;
  const { maxFiles, maxBytes } = attachmentLimits();

  const [pendingAssignments, homeLinks, openTickets, desk] = await Promise.all([
    prisma.formAssignment.findMany({
      where: { userId: user.id, completedAt: null },
      include: { form: { select: { id: true, title: true, description: true } } },
      orderBy: { assignedAt: "asc" },
    }),
    prisma.homeLink.findMany({ orderBy: { order: "asc" } }),
    prisma.ticket.findMany({
      where: { ...myTicketsWhere(session), status: { not: "resolved" } },
      orderBy: { lastActivityAt: "desc" },
      take: 8,
    }),
    admin
      ? Promise.all([
          prisma.ticket.count({ where: { status: "open" } }),
          prisma.ticket.count({ where: { status: "open", assigneeId: null } }),
          prisma.submission.count({ where: { status: "pending" } }),
        ])
      : null,
  ]);

  const visibleLinks = homeLinks.filter((link) => {
    const groups: string[] = JSON.parse(link.groups || "[]");
    return groups.length === 0 || groups.some((g) => user.groups.includes(g));
  });

  return (
    <div className="space-y-3">
      {error === "not-authorized" && (
        <p role="alert" className="msg-err">
          Error: You do not have permission to view that page. It is restricted to portal administrators.
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[1fr_280px]">
        {/* ---- Main column ---- */}
        <div className="min-w-0 space-y-3">
          {pendingAssignments.length > 0 && (
            <section className="box">
              <div className="box-title">Action Required: Forms to Complete ({pendingAssignments.length})</div>
              <table className="data-grid">
                <thead>
                  <tr>
                    <th>Form</th>
                    <th>Description</th>
                    <th className="w-px">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingAssignments.map((a) => (
                    <tr key={a.id}>
                      <td className="font-bold">{a.form.title}</td>
                      <td>{a.form.description || "-"}</td>
                      <td className="whitespace-nowrap">
                        <Link href={`/forms/${a.form.id}`}>Complete form</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <section className="box">
            <div className="box-title">Available Services</div>
            {visibleLinks.length === 0 ? (
              <p className="box-body text-(--ink-muted)">
                No services have been set up for your account.{admin && " Add them under Admin, Home Links."}
              </p>
            ) : (
              <table className="data-grid">
                <thead>
                  <tr>
                    <th className="w-[30%]">Service</th>
                    <th>Description</th>
                    <th className="w-px">Access</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleLinks.map((link) => (
                    <tr key={link.id}>
                      <td>
                        <span className="flex items-center gap-2">
                          <span className="inline-grid h-[18px] w-[18px] shrink-0 place-items-center border border-(--line-strong) bg-(--header-bg) text-[10px] text-(--navy)">
                            {link.icon ? <LinkIcon icon={link.icon} /> : <b>{link.name[0]}</b>}
                          </span>
                          <b>{link.name}</b>
                        </span>
                      </td>
                      <td>{link.description || "-"}</td>
                      <td className="whitespace-nowrap">
                        <a
                          href={link.href}
                          target={link.openInNewTab ? "_blank" : undefined}
                          rel={link.openInNewTab ? "noopener noreferrer" : undefined}
                        >
                          Open{link.openInNewTab ? " (new window)" : ""}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="box">
            <div className="box-title">
              <span>My Open Tickets</span>
              <Link href="/tickets" className="text-[11px] font-normal">
                View all tickets
              </Link>
            </div>
            {openTickets.length === 0 ? (
              <p className="box-body text-(--ink-muted)">You have no open tickets.</p>
            ) : (
              <table className="data-grid">
                <thead>
                  <tr>
                    <th className="w-px">Ticket</th>
                    <th>Subject</th>
                    <th>Priority</th>
                    <th>Last Updated</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {openTickets.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <Link href={`/tickets/${t.number}`}>#{t.number}</Link>
                      </td>
                      <td>{t.subject}</td>
                      <td>
                        <PriorityTag priority={t.priority} />
                      </td>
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

        {/* ---- Sidebar ---- */}
        <aside className="space-y-3">
          <section className="box">
            <div className="box-title">Support</div>
            <div className="box-body space-y-2">
              <p>Report a problem, ask a question or request access to a service.</p>
              <GetHelpButton categories={ticketCategories()} maxFiles={maxFiles} maxMb={Math.round(maxBytes / 1024 / 1024)} className="w-full" />
              <p className="text-[10px] text-(--ink-muted)">You can also email the support mailbox. Replies are added to your ticket.</p>
            </div>
          </section>

          {desk && (
            <section className="box">
              <div className="box-title">Administration</div>
              <table className="data-grid">
                <tbody>
                  <tr>
                    <td>
                      <Link href="/admin/tickets">Open tickets</Link>
                    </td>
                    <td className="w-px text-right font-bold">{desk[0]}</td>
                  </tr>
                  <tr>
                    <td>
                      <Link href="/admin/tickets">Unassigned</Link>
                    </td>
                    <td className="text-right font-bold">{desk[1]}</td>
                  </tr>
                  <tr>
                    <td>
                      <Link href="/admin/forms">Submissions to review</Link>
                    </td>
                    <td className="text-right font-bold">{desk[2]}</td>
                  </tr>
                </tbody>
              </table>
            </section>
          )}

          <section className="box">
            <div className="box-title">My Account</div>
            <div className="box-body">
              <table className="info w-full">
                <tbody>
                  <tr>
                    <th>Name:</th>
                    <td className="break-all">{user.name ?? "-"}</td>
                  </tr>
                  <tr>
                    <th>Username:</th>
                    <td className="break-all">{user.username}</td>
                  </tr>
                  <tr>
                    <th>Email:</th>
                    <td className="break-all">{user.email ?? "-"}</td>
                  </tr>
                  <tr>
                    <th>Groups:</th>
                    <td>{user.groups.length ? user.groups.join(", ") : "None"}</td>
                  </tr>
                  <tr>
                    <th>Session ends:</th>
                    <td>{formatDateTime(new Date(session.expires))}</td>
                  </tr>
                </tbody>
              </table>
              <div className="mt-2 space-y-1 border-t border-(--line) pt-1.5">
                {profileUpdatesAvailable() && (
                  <Link href={`/forms/${PROFILE_FORM_ID}`} className="block">
                    Request a change to my details
                  </Link>
                )}
                <p className="text-[10px] text-(--ink-muted)">Account details are held in {SSO_NAME}. Changes are applied after approval.</p>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
