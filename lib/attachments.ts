import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataDir, envInt } from "@/lib/env";

export function attachmentLimits() {
  return {
    maxBytes: envInt("ATTACHMENT_MAX_MB", 10) * 1024 * 1024,
    maxFiles: envInt("ATTACHMENT_MAX_FILES", 5),
  };
}

function root() {
  return path.join(dataDir(), "attachments");
}

export function safeFilename(name: string | undefined | null) {
  const base = (name ?? "").split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[^\w.\- ()+]/g, "_").replace(/^\.+/, "").slice(0, 120).trim();
  return cleaned || "attachment";
}

export type IncomingFile = { filename: string; contentType: string; data: Buffer };

// Writes a file under DATA_DIR/attachments/<ticketId>/ and returns what to
// store in TicketAttachment. Names on disk are random, never user-chosen.
export async function storeAttachment(ticketId: string, file: IncomingFile) {
  const filename = safeFilename(file.filename);
  const ext = path.extname(filename).slice(0, 16).replace(/[^\w.]/g, "");
  const rel = path.join(ticketId.replace(/[^\w-]/g, ""), `${randomUUID()}${ext}`);
  const abs = path.join(root(), rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, file.data);
  return {
    filename,
    contentType: file.contentType || "application/octet-stream",
    size: file.data.length,
    storagePath: rel,
  };
}

export async function readAttachment(storagePath: string) {
  const abs = path.resolve(root(), storagePath);
  if (!abs.startsWith(root() + path.sep)) throw new Error("Bad attachment path");
  return readFile(abs);
}

export async function deleteTicketFiles(ticketId: string) {
  await rm(path.join(root(), ticketId.replace(/[^\w-]/g, "")), { recursive: true, force: true });
}

// Browsers may show these inline; everything else downloads, so an
// uploaded HTML or SVG file can never run in the portal's origin.
export const INLINE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "application/pdf", "text/plain"]);

// Reads files from a multipart form, enforcing the size and count limits.
export async function filesFromForm(form: FormData, field = "files") {
  const { maxBytes, maxFiles } = attachmentLimits();
  const files = form.getAll(field).filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f);
  const real = files.filter((f) => f.size > 0);
  if (real.length > maxFiles) throw new UploadError(`You can attach up to ${maxFiles} files.`);

  const out: IncomingFile[] = [];
  for (const f of real) {
    if (f.size > maxBytes) {
      throw new UploadError(`${f.name} is too big. The limit is ${Math.round(maxBytes / 1024 / 1024)} MB per file.`);
    }
    out.push({ filename: f.name, contentType: f.type, data: Buffer.from(await f.arrayBuffer()) });
  }
  return out;
}

export class UploadError extends Error {}
