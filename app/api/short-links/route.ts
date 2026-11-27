import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { generateShortCode, isValidCustomCode, isValidTargetUrl } from "@/lib/shortlink";

export async function GET() {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const links = await prisma.shortLink.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(links);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  if (!body.targetUrl || !isValidTargetUrl(body.targetUrl)) {
    return NextResponse.json({ error: "A valid http(s) target URL is required" }, { status: 400 });
  }

  const customCode: string | undefined = body.code?.trim() || undefined;
  if (customCode && !isValidCustomCode(customCode)) {
    return NextResponse.json(
      { error: "Custom codes must be 3-32 characters (letters, numbers, - or _)" },
      { status: 400 }
    );
  }

  if (customCode) {
    const existing = await prisma.shortLink.findUnique({ where: { code: customCode } });
    if (existing) return NextResponse.json({ error: "That code is already in use" }, { status: 409 });
  }

  let code = customCode;
  if (!code) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateShortCode();
      const existing = await prisma.shortLink.findUnique({ where: { code: candidate } });
      if (!existing) {
        code = candidate;
        break;
      }
    }
    if (!code) return NextResponse.json({ error: "Couldn't generate a unique code, try again" }, { status: 500 });
  }

  const link = await prisma.shortLink.create({
    data: {
      code,
      targetUrl: body.targetUrl,
      createdBy: session.user.id,
    },
  });

  return NextResponse.json(link, { status: 201 });
}
