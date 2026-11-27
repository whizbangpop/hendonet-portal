// Update My Details: people ask to change their details in authentik; an
// admin approves the request like any other form submission; the portal then
// writes the approved changes to authentik and tells the person.
//
// Which details can be changed:
//   - name and email, always
//   - any custom attributes listed in PROFILE_ATTRIBUTES, as
//     "key:Label" pairs separated by commas, e.g.
//     PROFILE_ATTRIBUTES="phone:Phone number,address:Postal address"
//     (stored in authentik as user attributes, e.g. attributes.phone)
// The username is never changeable: it is how the portal knows who you are.

import "server-only";
import { directoryConfigured, getUserByUsername, patchUser } from "@/lib/authentik";
import { prisma } from "@/lib/prisma";
import type { FormField } from "@/lib/form-fields";

export const PROFILE_FORM_ID = "system-profile-update";

export type ProfileField = FormField & { target: "name" | "email" | `attr:${string}`; hint?: string };
export type ProfileValues = Record<string, string>;
export type ProfileChange = { id: string; label: string; from: string; to: string };

const ATTR_KEY = /^[A-Za-z0-9_.-]{1,64}$/;

export function profileFields(): ProfileField[] {
  const fields: ProfileField[] = [
    { id: "name", label: "Full name", type: "text", required: true, target: "name" },
    { id: "email", label: "Email address", type: "text", required: true, target: "email", hint: "Used for sign-in notices and help desk replies." },
  ];
  for (const part of (process.env.PROFILE_ATTRIBUTES ?? "").split(",")) {
    const [rawKey, ...rest] = part.split(":");
    const key = rawKey?.trim();
    if (!key || !ATTR_KEY.test(key) || key === "name" || key === "email") continue;
    const label = rest.join(":").trim() || key;
    fields.push({ id: `attr_${key}`, label, type: "text", required: false, target: `attr:${key}` });
  }
  return fields;
}

export function profileUpdatesAvailable() {
  return directoryConfigured();
}

function attrValue(v: unknown) {
  if (v === null || v === undefined) return "";
  return typeof v === "string" ? v : String(v);
}

/** The person's details as authentik holds them now, keyed by field id. */
export async function currentProfile(username: string): Promise<ProfileValues> {
  const user = await getUserByUsername(username);
  if (!user) throw new Error(`No authentik user called "${username}"`);
  const values: ProfileValues = {};
  for (const f of profileFields()) {
    if (f.target === "name") values[f.id] = user.name;
    else if (f.target === "email") values[f.id] = user.email;
    else values[f.id] = attrValue(user.attributes[f.target.slice(5)]);
  }
  return values;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Check a request against the current details. Returns only the fields that
 * actually change, or an error message to show the person.
 */
export function validateRequest(requested: unknown, current: ProfileValues): { changes: ProfileValues } | { error: string } {
  if (!requested || typeof requested !== "object") return { error: "No details were sent." };
  const input = requested as Record<string, unknown>;
  const changes: ProfileValues = {};
  for (const f of profileFields()) {
    if (!(f.id in input)) continue;
    const value = typeof input[f.id] === "string" ? (input[f.id] as string).trim().slice(0, 500) : "";
    if (f.required && !value) return { error: `${f.label} cannot be empty.` };
    if (f.target === "email" && !EMAIL.test(value)) return { error: "Enter a valid email address." };
    if (value !== (current[f.id] ?? "")) changes[f.id] = value;
  }
  if (Object.keys(changes).length === 0) return { error: "Nothing has changed. Edit at least one detail before submitting." };
  return { changes };
}

export function describeChanges(previous: ProfileValues, changes: ProfileValues): ProfileChange[] {
  const labels = Object.fromEntries(profileFields().map((f) => [f.id, f.label]));
  return Object.entries(changes).map(([id, to]) => ({ id, label: labels[id] ?? id, from: previous[id] ?? "", to }));
}

export function changesAsText(changes: ProfileChange[]) {
  return changes.map((c) => `${c.label}: ${c.from || "(blank)"} -> ${c.to || "(blank)"}`).join("\n");
}

/**
 * Write approved changes to authentik. Attributes are merged into the
 * current attributes so nothing else on the account is lost. Also refreshes
 * the name and email on the person's portal sessions.
 */
export async function applyProfileChanges(username: string, changes: ProfileValues) {
  const user = await getUserByUsername(username);
  if (!user) throw new Error(`No authentik user called "${username}"`);

  const byId = Object.fromEntries(profileFields().map((f) => [f.id, f]));
  const patch: { name?: string; email?: string; attributes?: Record<string, unknown> } = {};
  const attributes = { ...user.attributes };
  let attributesChanged = false;

  for (const [id, value] of Object.entries(changes)) {
    const f = byId[id];
    if (!f) continue; // a field that's since been removed from PROFILE_ATTRIBUTES
    if (f.target === "name") patch.name = value;
    else if (f.target === "email") patch.email = value;
    else {
      const key = f.target.slice(5);
      if (value) attributes[key] = value;
      else delete attributes[key];
      attributesChanged = true;
    }
  }
  if (attributesChanged) patch.attributes = attributes;
  if (Object.keys(patch).length === 0) return;

  await patchUser(user.pk, patch);

  // Sessions keep a copy of name and email from sign-in; bring them up to date.
  const sessionPatch: { name?: string; email?: string } = {};
  if (patch.name !== undefined) sessionPatch.name = patch.name;
  if (patch.email !== undefined) sessionPatch.email = patch.email.toLowerCase();
  if (Object.keys(sessionPatch).length) {
    await prisma.session.updateMany({ where: { userId: username }, data: sessionPatch }).catch(() => {});
  }
}

export function parseValues(json: string | null | undefined): ProfileValues {
  try {
    const v = JSON.parse(json || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}
