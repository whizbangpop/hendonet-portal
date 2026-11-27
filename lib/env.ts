import path from "node:path";

// Where the portal is reached, e.g. https://myhearth.uk. Used to build the
// SAML URLs, links in emails and cookie settings.
export function appUrl(): string {
  const url = process.env.APP_URL ?? process.env.AUTH_URL;
  if (!url) throw new Error("APP_URL is not set (e.g. https://myhearth.uk)");
  return url.replace(/\/+$/, "");
}

export function appUrlOrNull(): string | null {
  try {
    return appUrl();
  } catch {
    return null;
  }
}

export function isSecureOrigin(): boolean {
  return appUrlOrNull()?.startsWith("https://") ?? false;
}

// The authentik group whose members can manage forms, links and tickets.
export function adminGroup(): string {
  return process.env.PORTAL_ADMIN_GROUP?.trim() || "portal_admin";
}

// Folder for everything that must survive an upgrade besides the database
// (ticket attachments). In Docker this is the mounted /app/data volume.
export function dataDir(): string {
  return path.resolve(process.env.DATA_DIR ?? "./data");
}

export function envFlag(name: string, fallback: boolean): boolean {
  const v = process.env[name];
  if (v == null || v === "") return fallback;
  return ["1", "true", "yes", "on"].includes(v.toLowerCase());
}

export function envInt(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

// PEM values in .env are usually one line with literal \n, or bare base64.
export function readPem(value: string | undefined, kind: "CERTIFICATE" | "PRIVATE KEY"): string | undefined {
  if (!value?.trim()) return undefined;
  const v = value.trim().replace(/\\n/g, "\n");
  if (v.includes("-----BEGIN")) return v;
  const body = v.replace(/\s+/g, "").match(/.{1,64}/g)?.join("\n") ?? v;
  return `-----BEGIN ${kind}-----\n${body}\n-----END ${kind}-----`;
}
