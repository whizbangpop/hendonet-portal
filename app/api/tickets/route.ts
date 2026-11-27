import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { createTicket, ticketCategories } from "@/lib/tickets";
import { filesFromForm, UploadError } from "@/lib/attachments";
import { isPriority } from "@/lib/ticket-meta";

// The Get help button posts here.
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!session.user.email) {
    return NextResponse.json(
      { error: "Your account has no email address, so replies cannot be sent to you. Add an email address to your myHearth account and try again." },
      { status: 400 }
    );
  }

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Expected a form" }, { status: 400 });

  const subject = String(form.get("subject") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  if (!subject || !body) return NextResponse.json({ error: "Add a short summary and tell us what's going on." }, { status: 400 });

  const priority = form.get("priority");
  const category = String(form.get("category") ?? "").trim();

  try {
    const files = await filesFromForm(form);
    const ticket = await createTicket({
      subject,
      body,
      source: "web",
      priority: isPriority(priority) ? priority : "normal",
      category: ticketCategories().includes(category) ? category : null,
      requester: { id: session.user.id, name: session.user.name, email: session.user.email },
      files,
    });
    return NextResponse.json({ number: ticket.number }, { status: 201 });
  } catch (err) {
    if (err instanceof UploadError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[tickets] create failed:", err);
    return NextResponse.json({ error: "Something went wrong saving that. Try again in a moment." }, { status: 500 });
  }
}
