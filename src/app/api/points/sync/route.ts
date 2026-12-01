import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Persists a local bonus-point delta to the DB so all devices share one score. */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ ok: false }, { status: 401 });
    const body = (await request.json().catch(() => ({}))) as { delta?: number };
    const delta = Math.floor(Number(body.delta) || 0);
    if (delta <= 0 || delta > 5000) return NextResponse.json({ ok: false });

    const rpc = await supabase.rpc("add_bonus_points", { p_delta: delta });
    if (!rpc.error) return NextResponse.json({ ok: true });

    const admin = createAdminClient();
    if (admin) {
      const { data } = await admin
        .from("user_bonus_points")
        .select("points")
        .eq("uid", user.id)
        .maybeSingle();
      const next = Number(data?.points ?? 0) + delta;
      const up = await admin
        .from("user_bonus_points")
        .upsert({ uid: user.id, points: next, updated_at: new Date().toISOString() });
      if (!up.error) return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
