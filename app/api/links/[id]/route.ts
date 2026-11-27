import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const body = await req.json();

  const link = await prisma.homeLink.update({
    where: { id },
    data: {
      name: body.name,
      description: body.description || null,
      href: body.href,
      icon: body.icon || null,
      groups: JSON.stringify(Array.isArray(body.groups) ? body.groups : []),
      openInNewTab: body.openInNewTab !== false,
      ...(typeof body.order === "number" ? { order: body.order } : {}),
    },
  });

  return NextResponse.json(link);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  await prisma.homeLink.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
