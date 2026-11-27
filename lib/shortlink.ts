import { randomBytes } from "crypto";

const ALPHABET = "23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O/1/l/I
const CODE_LENGTH = 7;

export function generateShortCode(): string {
  const bytes = randomBytes(CODE_LENGTH);
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

export function isValidCustomCode(code: string): boolean {
  return /^[a-zA-Z0-9_-]{3,32}$/.test(code);
}

export function isValidTargetUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

// Home links may point at an external http(s) URL or a site-relative path
// (e.g. /forms). Everything else — javascript:, data:, vbscript:, file: — is
// rejected, so a stored link can never carry script or an unexpected scheme.
export function isValidLinkHref(href: unknown): href is string {
  if (typeof href !== "string") return false;
  const v = href.trim();
  if (!v) return false;
  if (v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\")) return true;
  return isValidTargetUrl(v);
}
