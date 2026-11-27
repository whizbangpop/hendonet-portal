import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { isValidLinkHref } from "@/lib/shortlink";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  if (!body.name || !body.href) {
    return NextResponse.json({ error: "name and href are required" }, { status: 400 });
  }
  if (!isValidLinkHref(body.href)) {
    return NextResponse.json({ error: "The address must be an http(s) URL or a site path starting with /." }, { status: 400 });
  }

  const last = await prisma.homeLink.findFirst({ orderBy: { order: "desc" } });

  const link = await prisma.homeLink.create({
    data: {
      name: body.name,
      description: body.description || null,
      href: body.href,
      icon: body.icon || null,
      groups: JSON.stringify(Array.isArray(body.groups) ? body.groups : []),
      openInNewTab: body.openInNewTab !== false,
      order: (last?.order ?? -1) + 1,
      createdBy: session.user.id,
    },
  });

  return NextResponse.json(link, { status: 201 });
}
