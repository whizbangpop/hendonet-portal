import { spMetadataXml } from "@/lib/saml";

// SP metadata for authentik's "Create from metadata" option. Also serves as
// the portal's SAML entity ID unless SAML_SP_ENTITY_ID says otherwise.
export async function GET() {
  try {
    return new Response(await spMetadataXml(), {
      headers: { "Content-Type": "application/samlmetadata+xml; charset=utf-8" },
    });
  } catch (err) {
    console.error("[saml] couldn't build SP metadata:", err);
    return new Response("SAML isn't configured yet. Check SAML_IDP_METADATA_URL.", { status: 503 });
  }
}
