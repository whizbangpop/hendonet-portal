import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const assignment = await prisma.formAssignment.findUnique({ where: { id } });
  if (!assignment) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (assignment.completedAt) {
    return NextResponse.json({ error: "Can't cancel a completed assignment" }, { status: 400 });
  }

  await prisma.formAssignment.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
