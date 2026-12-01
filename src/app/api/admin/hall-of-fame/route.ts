import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isAuthorizedAdmin } from "@/lib/supabase/admin";
import {
  deleteHallOfFameChampion,
  finalizeWeeklyChampions,
  upsertHallOfFameChampion,
} from "@/lib/leaderboards";

export async function POST(request: Request) {
  const headerSecret = request.headers.get("x-admin-secret");
  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : null;

  let userGsaId: string | null = null;
  let userEmail: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      userEmail = user.email ?? null;
      const { data: profile } = await supabase
        .from("users")
        .select("gsa_id")
        .eq("uid", user.id)
        .maybeSingle();
      userGsaId = profile?.gsa_id ?? null;
    }
  } catch {
    // Allow header-secret cron calls without user cookies
  }

  if (!isAuthorizedAdmin({ headerSecret, bearerToken, userGsaId, userEmail })) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Admin authorization required. Provide x-admin-secret / Bearer ADMIN_API_SECRET or sign in with an allowlisted ADMIN_GSA_IDS / ADMIN_EMAILS account.",
      },
      { status: 403 },
    );
  }

  let body: {
    action?: "upsert" | "finalize" | "delete";
    week_number?: number;
    reset_weekly?: boolean;
    boss_gsa_id?: string;
    boss_nickname?: string;
    boss_university?: string;
    boss_honey_earned?: number;
    top_university?: string;
    top_university_buzz_more?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const weekNumber = Number(body.week_number ?? 0);
  if (!Number.isInteger(weekNumber) || weekNumber < 1) {
    return NextResponse.json(
      { ok: false, error: "week_number must be an integer >= 1" },
      { status: 400 },
    );
  }

  if (body.action === "delete") {
    const res = await deleteHallOfFameChampion(weekNumber);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }
    revalidatePath("/community");
    return NextResponse.json({ ok: true, deleted_week: weekNumber });
  }

  if (body.action === "finalize") {
    const res = await finalizeWeeklyChampions(
      weekNumber,
      body.reset_weekly !== false,
    );
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }
    revalidatePath("/community");
    return NextResponse.json({ ok: true, data: res.data });
  }

  const bossNickname = String(body.boss_nickname ?? "").trim();
  const topUniversity = String(body.top_university ?? "").trim();
  if (!bossNickname || !topUniversity) {
    return NextResponse.json(
      {
        ok: false,
        error: "boss_nickname and top_university are required for backfill",
      },
      { status: 400 },
    );
  }

  const res = await upsertHallOfFameChampion({
    week_number: weekNumber,
    boss_gsa_id: body.boss_gsa_id ?? "",
    boss_nickname: bossNickname,
    boss_university: body.boss_university ?? "",
    boss_honey_earned: Number(body.boss_honey_earned ?? 0),
    top_university: topUniversity,
    top_university_buzz_more: Number(body.top_university_buzz_more ?? 0),
  });

  if (!res.ok) {
    return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
  }

  revalidatePath("/community");
  return NextResponse.json({ ok: true, data: res.data });
}
