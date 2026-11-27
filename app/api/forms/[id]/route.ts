import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { canAccessForm } from "@/lib/assignments";
import { isPriority } from "@/lib/ticket-meta";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isAdmin(session) && !(await canAccessForm(id, session.user.id, form.published))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json(form);
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const body = await req.json();
  const form = await prisma.form.update({
    where: { id },
    data: {
      title: body.title,
      description: body.description ?? null,
      fields: JSON.stringify(body.fields ?? []),
      published: !!body.published,
      notifyEmail: body.notifyEmail ?? null,
      notifyWebhookUrl: body.notifyWebhookUrl ?? null,
      notifyOnSubmission: !!body.notifyOnSubmission,
      notifyOnApproval: !!body.notifyOnApproval,
      notifyOnRejection: !!body.notifyOnRejection,
      ticketEnabled: !!body.ticketEnabled,
      ticketPriority: isPriority(body.ticketPriority) ? body.ticketPriority : "normal",
      ticketCategory: typeof body.ticketCategory === "string" && body.ticketCategory ? body.ticketCategory : null,
    },
  });
  return NextResponse.json(form);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  await prisma.form.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
