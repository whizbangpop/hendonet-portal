import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const ids = body.ids;
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string")) {
    return NextResponse.json({ error: "ids must be an array of strings" }, { status: 400 });
  }

  await prisma.$transaction(
    ids.map((id, index) => prisma.homeLink.update({ where: { id }, data: { order: index } }))
  );

  return NextResponse.json({ ok: true });
}
