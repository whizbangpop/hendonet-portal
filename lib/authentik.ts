// Server-only client for authentik's admin API, used to search the real
// user and group directory when an admin assigns a form, restricts a home
// link or assigns a ticket, and to read and update a person's own details
// for Update My Details. Needs AUTHENTIK_URL and AUTHENTIK_API_TOKEN (a
// token for a service account that can view users and groups, and change
// users for profile updates). Never call it from the browser; always go
// through a server route.

import "server-only";

export type DirectoryUser = {
  id: string; // username: the same value sessions use as user.id
  email: string;
  name: string;
};

export type DirectoryGroup = {
  id: string;
  name: string;
  friendlyName: string;
};

function baseUrl() {
  const url = process.env.AUTHENTIK_URL?.trim();
  const token = process.env.AUTHENTIK_API_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

export function directoryConfigured() {
  return baseUrl() !== null;
}

async function authentikGet(path: string, params: Record<string, string>) {
  const cfg = baseUrl();
  if (!cfg) throw new Error("AUTHENTIK_URL or AUTHENTIK_API_TOKEN is not configured");

  const res = await fetch(`${cfg.url}/api/v3${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${cfg.token}`, Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new Error(`authentik responded with ${res.status}: ${await res.text().catch(() => "")}`);
  }
  const body = await res.json();
  return Array.isArray(body?.results) ? (body.results as Record<string, unknown>[]) : [];
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export async function searchUsers(query: string): Promise<DirectoryUser[]> {
  const users = await authentikGet("/core/users/", { search: query, page_size: "20", is_active: "true" });
  return users
    .map((u): DirectoryUser | null => {
      const username = str(u.username);
      const email = str(u.email);
      if (!username || !email) return null;
      return { id: username, email: email.toLowerCase(), name: str(u.name) ?? username };
    })
    .filter((u): u is DirectoryUser => u !== null);
}

export async function searchGroups(query: string): Promise<DirectoryGroup[]> {
  const groups = await authentikGet("/core/groups/", { search: query, page_size: "20" });
  return groups
    .map((g): DirectoryGroup | null => {
      const name = str(g.name);
      if (!name) return null;
      // Links store and match the group *name*, which is what SAML sends.
      return { id: name, name, friendlyName: name };
    })
    .filter((g): g is DirectoryGroup => g !== null);
}

// Profile picture for the signed-in person, if authentik has one and the
// API is configured. Purely cosmetic: failures fall back to initials.
export async function lookupAvatar(username: string): Promise<string | null> {
  if (!directoryConfigured()) return null;
  const users = await authentikGet("/core/users/", { username, page_size: "1" });
  const avatar = str(users[0]?.avatar);
  if (!avatar) return null;
  // authentik's generated initials SVGs arrive as data: URIs; keep real URLs only.
  return avatar.startsWith("https://") ? avatar : null;
}

// ---- Single user: read and update (Update My Details) ----------------------

export type AuthentikUser = {
  pk: number;
  username: string;
  name: string;
  email: string;
  attributes: Record<string, unknown>;
};

export async function getUserByUsername(username: string): Promise<AuthentikUser | null> {
  const users = await authentikGet("/core/users/", { username, page_size: "1" });
  const u = users.find((x) => x.username === username);
  if (!u || typeof u.pk !== "number") return null;
  return {
    pk: u.pk,
    username,
    name: typeof u.name === "string" ? u.name : "",
    email: typeof u.email === "string" ? u.email : "",
    attributes: u.attributes && typeof u.attributes === "object" ? (u.attributes as Record<string, unknown>) : {},
  };
}

// PATCH only the given properties. Note that "attributes" replaces the whole
// object, so callers must merge with the current attributes first.
export async function patchUser(pk: number, patch: { name?: string; email?: string; attributes?: Record<string, unknown> }) {
  const cfg = baseUrl();
  if (!cfg) throw new Error("AUTHENTIK_URL or AUTHENTIK_API_TOKEN is not configured");
  const res = await fetch(`${cfg.url}/api/v3/core/users/${pk}/`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${cfg.token}`, Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(patch),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 403) {
      throw new Error("authentik refused the change (403). The portal's service account needs the \"Can change User\" permission.");
    }
    throw new Error(`authentik responded with ${res.status}: ${text.slice(0, 300)}`);
  }
}
