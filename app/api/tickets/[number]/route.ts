import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { canViewTicket, setStatus, ticketCategories } from "@/lib/tickets";
import { deleteTicketFiles } from "@/lib/attachments";
import { isPriority, isStatus } from "@/lib/ticket-meta";

async function load(params: Promise<{ number: string }>) {
  const n = Number((await params).number);
  if (!Number.isInteger(n)) return null;
  return prisma.ticket.findUnique({ where: { number: n } });
}

// Requesters can mark their own ticket sorted or reopen it. The help desk
// can also change priority, category and who it's assigned to.
export async function PATCH(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const session = await auth();
  const ticket = await load(params);
  if (!ticket || !canViewTicket(session, ticket)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const admin = isAdmin(session);
  const body = await req.json().catch(() => ({}));
  let updated = ticket;

  if (body.status !== undefined) {
    if (!isStatus(body.status)) return NextResponse.json({ error: "Unknown status" }, { status: 400 });
    if (!admin && body.status === "waiting") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    updated = await setStatus(updated, body.status, {
      id: session!.user.id,
      name: session!.user.name,
      email: session!.user.email,
      isAgent: admin,
    });
  }

  if (admin) {
    const data: Record<string, unknown> = {};
    if (body.priority !== undefined) {
      if (!isPriority(body.priority)) return NextResponse.json({ error: "Unknown priority" }, { status: 400 });
      data.priority = body.priority;
    }
    if (body.category !== undefined) {
      data.category = body.category && ticketCategories().includes(body.category) ? body.category : null;
    }
    if (body.assignee !== undefined) {
      const a = body.assignee;
      data.assigneeId = a?.id ?? null;
      data.assigneeName = a?.name ?? null;
      data.assigneeEmail = a?.email ?? null;
    }
    if (Object.keys(data).length > 0) {
      updated = await prisma.ticket.update({ where: { id: ticket.id }, data });
    }
  } else if (body.priority !== undefined || body.category !== undefined || body.assignee !== undefined) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(updated);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ number: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const ticket = await load(params);
  if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.ticket.delete({ where: { id: ticket.id } });
  await deleteTicketFiles(ticket.id).catch((err) => console.error("[tickets] couldn't delete files:", err));
  return NextResponse.json({ ok: true });
}
