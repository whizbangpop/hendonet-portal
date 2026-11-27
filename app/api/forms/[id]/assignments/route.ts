import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { sendAssignmentEmail } from "@/lib/assignments";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) return NextResponse.json({ error: "Form not found" }, { status: 404 });

  const body = await req.json();
  const userId = typeof body.userId === "string" ? body.userId : null;
  const userEmail = typeof body.userEmail === "string" ? body.userEmail : null;
  const userName = typeof body.userName === "string" ? body.userName : null;
  if (!userId || !userEmail) {
    return NextResponse.json({ error: "userId and userEmail are required" }, { status: 400 });
  }

  const existing = await prisma.formAssignment.findFirst({
    where: { formId: id, userId, completedAt: null },
  });
  if (existing) {
    return NextResponse.json({ error: "This form is already assigned to that user" }, { status: 409 });
  }

  const assignment = await prisma.formAssignment.create({
    data: {
      formId: id,
      userId,
      userEmail,
      userName,
      assignedBy: session.user.id,
    },
  });

  sendAssignmentEmail(assignment, form).catch((err) =>
    console.error("[assignments] failed to send assignment email:", err)
  );

  return NextResponse.json(assignment, { status: 201 });
}
