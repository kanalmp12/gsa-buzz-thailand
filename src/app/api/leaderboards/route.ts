import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { CURRENT_CAMPAIGN_WEEK, getBangkokWeekId } from "@/lib/buzz";
import { getThreeTierLeaderboards } from "@/lib/leaderboards";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    const leaderboards = await getThreeTierLeaderboards(supabase);
    return NextResponse.json({ ok: true, data: leaderboards });
  } catch {
    return NextResponse.json({
      ok: true,
      fallback: true,
      data: {
        currentCampaignWeek: CURRENT_CAMPAIGN_WEEK,
        weekId: getBangkokWeekId(),
        liveWeeklyArena: { topBosses: [], topUniversities: [] },
        weeklyHallOfFame: [],
        seasonGrandRanking: [],
      },
    });
  }
}
