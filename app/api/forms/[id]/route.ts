import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { canAccessForm } from "@/lib/assignments";
import { isPriority } from "@/lib/ticket-meta";
import { currentProfile, profileFields, profileUpdatesAvailable } from "@/lib/profile";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const admin = isAdmin(session);
  if (!admin && !(await canAccessForm(id, session.user.id, form.published))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Only admins see the internal fields (notification email, webhook URL,
  // who created it). Everyone filling the form in sees just what they need,
  // so a published form never leaks the team's address or internal URLs.
  const publicForm = {
    id: form.id,
    kind: form.kind,
    title: form.title,
    description: form.description,
    fields: form.fields,
    published: form.published,
  };

  // Update My Details: fields come from configuration, values from authentik.
  if (form.kind === "profile") {
    const fields = profileFields().map((f) => ({ id: f.id, label: f.label, type: f.type, required: f.required, hint: f.hint }));
    if (!profileUpdatesAvailable()) {
      return NextResponse.json({ error: "Profile updates are not available: the authentik API is not configured." }, { status: 424 });
    }
    try {
      const prefill = await currentProfile(session.user.id);
      return NextResponse.json({ ...publicForm, fields: JSON.stringify(fields), prefill });
    } catch (err) {
      console.error("[profile] couldn't read details from authentik:", err);
      return NextResponse.json({ ...publicForm, fields: JSON.stringify(fields), prefillError: "Your current details could not be loaded from myHearth. Try again later." }, { status: 424 });
    }
  }
  return NextResponse.json(admin ? form : publicForm);
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const body = await req.json();
  const existing = await prisma.form.findUnique({ where: { id }, select: { kind: true } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const form = await prisma.form.update({
    where: { id },
    data: {
      title: body.title,
      description: body.description ?? null,
      // The built-in profile form's fields are fixed by configuration.
      ...(existing.kind === "profile" ? {} : { fields: JSON.stringify(body.fields ?? []) }),
      published: !!body.published,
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
  return NextResponse.json(form);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const form = await prisma.form.findUnique({ where: { id }, select: { kind: true } });
  if (form?.kind === "profile") {
    return NextResponse.json({ error: "The Update My Details form is built in and cannot be deleted. Set it to Assigned only to hide it." }, { status: 400 });
  }
  await prisma.form.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
