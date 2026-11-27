import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { canViewTicket } from "@/lib/tickets";
import { INLINE_TYPES, readAttachment } from "@/lib/attachments";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const { id } = await params;
  const att = await prisma.ticketAttachment.findUnique({
    where: { id },
    include: { message: { include: { ticket: true } } },
  });
  if (!att || !canViewTicket(session, att.message.ticket)) return new Response("Not found", { status: 404 });
  if (att.message.internal && !isAdmin(session)) return new Response("Not found", { status: 404 });

  let data: Buffer;
  try {
    data = await readAttachment(att.storagePath);
  } catch {
    return new Response("That file is missing from storage.", { status: 410 });
  }

  const inline = INLINE_TYPES.has(att.contentType);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": inline ? att.contentType : "application/octet-stream",
      "Content-Length": String(data.length),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(att.filename)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
