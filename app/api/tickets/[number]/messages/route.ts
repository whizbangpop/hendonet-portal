import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { addMessage, canViewTicket } from "@/lib/tickets";
import { filesFromForm, UploadError } from "@/lib/attachments";
import { isStatus } from "@/lib/ticket-meta";

// Add a reply (or, for the help desk, an internal note) to a ticket.
export async function POST(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const session = await auth();
  const n = Number((await params).number);
  const ticket = Number.isInteger(n) ? await prisma.ticket.findUnique({ where: { number: n } }) : null;
  if (!session || !ticket || !canViewTicket(session, ticket)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Expected a form" }, { status: 400 });

  const admin = isAdmin(session);
  // An admin replying to their own ticket is still the requester there.
  const asAgent = admin && !(ticket.requesterId === session.user.id && form.get("asRequester") === "true");
  const body = String(form.get("body") ?? "").trim();
  const internal = asAgent && form.get("internal") === "true";
  const status = form.get("status");

  try {
    const files = await filesFromForm(form);
    if (!body && files.length === 0) return NextResponse.json({ error: "Write something first." }, { status: 400 });

    const message = await addMessage(ticket, {
      authorType: asAgent ? "agent" : "requester",
      authorId: session.user.id,
      authorName: session.user.name,
      authorEmail: session.user.email,
      body: body || "(see attached)",
      internal,
      via: "web",
      files,
      status: asAgent && !internal && isStatus(status) ? status : undefined,
    });
    return NextResponse.json({ id: message.id }, { status: 201 });
  } catch (err) {
    if (err instanceof UploadError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[tickets] reply failed:", err);
    return NextResponse.json({ error: "Something went wrong saving that. Try again in a moment." }, { status: 500 });
  }
}
