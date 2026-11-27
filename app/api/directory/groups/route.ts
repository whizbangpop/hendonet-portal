import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { searchGroups } from "@/lib/authentik";

export async function GET(req: Request) {
  const session = await auth();
  if (!isAdmin(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const query = new URL(req.url).searchParams.get("search") ?? "";
  try {
    return NextResponse.json(await searchGroups(query));
  } catch (err) {
    console.error("[authentik] groups search failed:", err);
    return NextResponse.json({ error: "Couldn't search authentik" }, { status: 502 });
  }
}
