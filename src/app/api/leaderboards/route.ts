import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getThreeTierLeaderboards } from "@/lib/leaderboards";

export async function GET() {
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
}
