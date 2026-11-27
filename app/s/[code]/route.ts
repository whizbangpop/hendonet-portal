import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;

  const link = await prisma.shortLink.findUnique({ where: { code } });
  if (!link) return new Response("Short link not found", { status: 404 });

  await prisma.shortLink.update({ where: { code }, data: { clicks: { increment: 1 } } });

  return NextResponse.redirect(link.targetUrl, { status: 302 });
}
