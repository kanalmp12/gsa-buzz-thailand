import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const noStore = { "Cache-Control": "private, no-store" };

/** Cheer records and sender rewards are committed together in the database. */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401, headers: noStore });
    }

    const body = await request.json().catch(() => null) as { targetUids?: unknown } | null;
    const rawTargets = Array.isArray(body?.targetUids) ? body.targetUids : [];
    const targetUids = Array.from(new Set(rawTargets
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.trim())
      .filter((value) => UUID_PATTERN.test(value) && value !== user.id)))
      .slice(0, 120);
    if (targetUids.length === 0) {
      return NextResponse.json({ ok: false, error: "No valid recipients to cheer" }, { status: 400, headers: noStore });
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json({ ok: false, error: "Cheer service unavailable" }, { status: 503, headers: noStore });
    }

    const { data, error } = await admin.rpc("send_reward_cheers", {
      p_uid: user.id,
      p_targets: targetUids,
    });
    if (error || !data) {
      return NextResponse.json({ ok: false, error: "Unable to send cheers" }, { status: 500, headers: noStore });
    }

    revalidatePath("/community");
    revalidatePath("/inbox");
    revalidatePath("/hub");
    revalidatePath("/profile");
    revalidatePath("/tree");
    return NextResponse.json(data, { headers: noStore });
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to send cheers" }, { status: 500, headers: noStore });
  }
}
