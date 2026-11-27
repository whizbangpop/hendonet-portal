import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { isValidCustomCode, isValidTargetUrl } from "@/lib/shortlink";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const body = await req.json();

  if (body.targetUrl !== undefined && !isValidTargetUrl(body.targetUrl)) {
    return NextResponse.json({ error: "A valid http(s) target URL is required" }, { status: 400 });
  }
  if (body.code !== undefined && !isValidCustomCode(body.code)) {
    return NextResponse.json(
      { error: "Codes must be 3-32 characters (letters, numbers, - or _)" },
      { status: 400 }
    );
  }

  if (body.code !== undefined) {
    const existing = await prisma.shortLink.findUnique({ where: { code: body.code } });
    if (existing && existing.id !== id) {
      return NextResponse.json({ error: "That code is already in use" }, { status: 409 });
    }
  }

  const link = await prisma.shortLink.update({
    where: { id },
    data: {
      ...(body.targetUrl !== undefined ? { targetUrl: body.targetUrl } : {}),
      ...(body.code !== undefined ? { code: body.code } : {}),
    },
  });

  return NextResponse.json(link);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  await prisma.shortLink.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
