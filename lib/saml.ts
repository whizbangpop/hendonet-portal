// SAML service provider for signing in with authentik.
//
// The portal is the SP; authentik is the IdP. Sign-in is always started by
// the portal (SP-initiated), so every response must answer a request we
// made: unsolicited responses are refused, which blocks replayed or injected
// assertions. Set the authentik application's Launch URL to the portal so
// its tile in the authentik library starts an SP-initiated sign-in.
//
// The IdP side is read from authentik's metadata URL (SAML_IDP_METADATA_URL)
// so a certificate rotation in authentik needs no change here. Explicit
// SAML_IDP_SSO_URL + SAML_IDP_CERT work instead if you'd rather pin them.

import "server-only";
import { SAML, InMemoryCacheProvider, ValidateInResponseTo, type Profile } from "@node-saml/node-saml";
import { DOMParser } from "@xmldom/xmldom";
import { appUrl, readPem } from "@/lib/env";

const MD_NS = "urn:oasis:names:tc:SAML:2.0:metadata";
const DS_NS = "http://www.w3.org/2000/09/xmldsig#";
const REDIRECT = "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect";
export const NAMEID_PERSISTENT = "urn:oasis:names:tc:SAML:2.0:nameid-format:persistent";

// authentik's default SAML property mappings.
export const ATTR = {
  username: "http://schemas.goauthentik.io/2021/02/saml/username",
  email: "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress",
  name: "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name",
  groups: "http://schemas.xmlsoap.org/claims/Group",
  uid: "http://schemas.goauthentik.io/2021/02/saml/uid",
} as const;

type IdpConfig = {
  entityId?: string;
  ssoUrl: string;
  sloUrl?: string;
  certs: string[];
};

const METADATA_TTL_MS = 60 * 60 * 1000;

const g = globalThis as unknown as {
  __hearthSamlMeta?: { at: number; idp: IdpConfig };
  __hearthSamlCache?: InMemoryCacheProvider;
};

// Shared across requests so the request ID stored when sign-in starts is
// still there when authentik posts the response back.
function requestCache() {
  g.__hearthSamlCache ??= new InMemoryCacheProvider({ keyExpirationPeriodMs: 10 * 60 * 1000 });
  return g.__hearthSamlCache;
}

export function spUrls() {
  const base = appUrl();
  return {
    entityId: process.env.SAML_SP_ENTITY_ID?.trim() || `${base}/api/auth/saml/metadata`,
    acs: `${base}/api/auth/saml/acs`,
    sls: `${base}/api/auth/saml/slo`,
  };
}

function spKeys() {
  return {
    privateKey: readPem(process.env.SAML_SP_PRIVATE_KEY, "PRIVATE KEY"),
    cert: readPem(process.env.SAML_SP_CERT, "CERTIFICATE"),
  };
}

function textOf(el: Element | null | undefined) {
  return el?.textContent?.replace(/\s+/g, "") ?? "";
}

export function parseIdpMetadata(xml: string): IdpConfig {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const entity = doc.getElementsByTagNameNS(MD_NS, "EntityDescriptor")[0];
  const idp = doc.getElementsByTagNameNS(MD_NS, "IDPSSODescriptor")[0];
  if (!idp) throw new Error("No IDPSSODescriptor in the IdP metadata");

  const pick = (tag: string) => {
    const els = Array.from(idp.getElementsByTagNameNS(MD_NS, tag));
    const redirect = els.find((e) => e.getAttribute("Binding") === REDIRECT);
    return (redirect ?? els[0])?.getAttribute("Location") ?? undefined;
  };

  const certs = Array.from(idp.getElementsByTagNameNS(MD_NS, "KeyDescriptor"))
    .filter((k) => {
      const use = k.getAttribute("use");
      return !use || use === "signing";
    })
    .flatMap((k) => Array.from(k.getElementsByTagNameNS(DS_NS, "X509Certificate")).map(textOf))
    .filter(Boolean)
    .map((c) => readPem(c, "CERTIFICATE")!);

  const ssoUrl = pick("SingleSignOnService");
  if (!ssoUrl) throw new Error("No SingleSignOnService in the IdP metadata");
  if (certs.length === 0) throw new Error("No signing certificate in the IdP metadata");

  return {
    entityId: entity?.getAttribute("entityID") ?? undefined,
    ssoUrl,
    sloUrl: pick("SingleLogoutService"),
    certs: Array.from(new Set(certs)),
  };
}

async function idpConfig(): Promise<IdpConfig> {
  const metadataUrl = process.env.SAML_IDP_METADATA_URL?.trim();

  if (!metadataUrl) {
    const ssoUrl = process.env.SAML_IDP_SSO_URL?.trim();
    const cert = readPem(process.env.SAML_IDP_CERT, "CERTIFICATE");
    if (!ssoUrl || !cert) {
      throw new Error("Set SAML_IDP_METADATA_URL, or both SAML_IDP_SSO_URL and SAML_IDP_CERT");
    }
    return {
      entityId: process.env.SAML_IDP_ENTITY_ID?.trim() || undefined,
      ssoUrl,
      sloUrl: process.env.SAML_IDP_SLO_URL?.trim() || undefined,
      certs: [cert],
    };
  }

  const cached = g.__hearthSamlMeta;
  if (cached && Date.now() - cached.at < METADATA_TTL_MS) return cached.idp;

  try {
    const res = await fetch(metadataUrl, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`metadata request returned ${res.status}`);
    const idp = parseIdpMetadata(await res.text());
    // Explicit settings win over the metadata, e.g. to pin the entity ID.
    if (process.env.SAML_IDP_ENTITY_ID?.trim()) idp.entityId = process.env.SAML_IDP_ENTITY_ID.trim();
    if (process.env.SAML_IDP_SLO_URL?.trim()) idp.sloUrl = process.env.SAML_IDP_SLO_URL.trim();
    g.__hearthSamlMeta = { at: Date.now(), idp };
    return idp;
  } catch (err) {
    // authentik restarting shouldn't sign everyone out: keep using the last
    // good copy, and only fail if we never had one.
    if (cached) {
      console.warn("[saml] couldn't refresh IdP metadata, using the cached copy:", err);
      return cached.idp;
    }
    throw new Error(`Couldn't load the IdP metadata from ${metadataUrl}: ${err instanceof Error ? err.message : err}`);
  }
}

export async function getSaml(): Promise<SAML> {
  const idp = await idpConfig();
  const sp = spUrls();
  const { privateKey } = spKeys();

  return new SAML({
    entryPoint: idp.ssoUrl,
    // authentik's unified endpoint takes logout requests at the same URL as
    // sign-in requests when the metadata doesn't list a separate one.
    logoutUrl: idp.sloUrl ?? idp.ssoUrl,
    idpCert: idp.certs,
    idpIssuer: idp.entityId,
    issuer: sp.entityId,
    audience: sp.entityId,
    callbackUrl: sp.acs,
    logoutCallbackUrl: sp.sls,
    identifierFormat: NAMEID_PERSISTENT,
    wantAssertionsSigned: true,
    wantAuthnResponseSigned: false,
    validateInResponseTo: ValidateInResponseTo.always,
    requestIdExpirationPeriodMs: 10 * 60 * 1000,
    cacheProvider: requestCache(),
    acceptedClockSkewMs: 30_000,
    // Don't ask for password authentication: people sign in with passkeys.
    disableRequestedAuthnContext: true,
    // Optional SP key: signs our requests, and decrypts assertions if
    // authentik is set to encrypt them with the matching certificate.
    ...(privateKey
      ? { privateKey, decryptionPvk: privateKey, signatureAlgorithm: "sha256" as const, digestAlgorithm: "sha256" }
      : {}),
  });
}

export async function spMetadataXml(): Promise<string> {
  const saml = await getSaml();
  const { cert } = spKeys();
  return saml.generateServiceProviderMetadata(cert ?? null, cert ?? null);
}

function first(v: unknown): string | undefined {
  if (Array.isArray(v)) return first(v[0]);
  if (typeof v === "string") return v.trim() || undefined;
  return undefined;
}

function list(v: unknown): string[] {
  if (Array.isArray(v)) return v.flatMap(list);
  if (typeof v === "string" && v.trim()) return [v.trim()];
  return [];
}

export type SamlIdentity = {
  username: string;
  name: string | null;
  email: string | null;
  groups: string[];
  nameId: string;
  nameIdFormat: string | null;
  sessionIndex: string | null;
};

export function identityFromProfile(profile: Profile): SamlIdentity {
  const username = first(profile[ATTR.username]) ?? profile.nameID;
  return {
    username,
    name: first(profile[ATTR.name]) ?? null,
    email: (first(profile[ATTR.email]) ?? first(profile.email) ?? first(profile.mail) ?? null)?.toLowerCase() ?? null,
    groups: Array.from(new Set(list(profile[ATTR.groups]))),
    nameId: profile.nameID,
    nameIdFormat: profile.nameIDFormat ?? null,
    sessionIndex: profile.sessionIndex ?? null,
  };
}

// Only ever send people back to a path on this site.
export function safeReturnPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  if (value.startsWith("/api/auth/")) return "/";
  return value;
}
