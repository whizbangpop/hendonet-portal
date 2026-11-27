import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { isPriority } from "@/lib/ticket-meta";

export async function GET() {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const forms = isAdmin(session)
        ? await prisma.form.findMany({ orderBy: { createdAt: "desc" } })
        : await prisma.form.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } })

    return NextResponse.json(forms);
};

export async function POST(req: Request) {
    const session = await auth();
    if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json();
    const form = await prisma.form.create({
        data: {
        title: body.title,
        description: body.description ?? null,
        fields: JSON.stringify(body.fields ?? []),
        published: !!body.published,
        createdBy: session!.user.id,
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

    return NextResponse.json(form, { status: 201 });
}