import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const slug = typeof body?.slug === "string" ? body.slug.toLowerCase().trim() : "";
  if (!slug || slug.length > 80) return NextResponse.json({ error: "INVALID_CLAIM" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "CLAIM_UNAVAILABLE" }, { status: 503 });
  const { data, error } = await admin.rpc("claim_shadow_boost", { p_uid: user.id, p_slug: slug });
  if (error) return NextResponse.json({ error: "CLAIM_UNAVAILABLE" }, { status: 503 });
  if (!data?.count) return NextResponse.json({ error: "CLAIM_NOT_AVAILABLE_FOR_ACCOUNT" }, { status: 409 });
  return NextResponse.json(data);
}
