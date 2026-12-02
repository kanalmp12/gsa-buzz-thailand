import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateUserAchievements } from "@/lib/achievements";
import { extractGsaUserMeta } from "@/lib/gsa-meta";
import { getBangkokWeekId } from "@/lib/buzz";
import { GACHA_PRIZES } from "@/lib/reward-model";
import type { ClipItem, UserProfile, WalletSummary } from "@/types/buzz";

const actions = new Set(["status", "check_in", "daily_quest", "claim_gifts", "spin", "use_vip", "pour_tree", "story_share", "referral", "achievements"]);
const requestIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function run(action: string, requestId: string | null, referral: string | null = null) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const admin = createAdminClient();
  const isAchievementRefresh = action === "achievements";
  if (!admin && isAchievementRefresh) return NextResponse.json({ error: "REWARDS_UNAVAILABLE" }, { status: 503 });
  let achievementMetrics;
  if (action === "achievements") {
    const [member, walletResult, clips, feedback, referrals, account, supports, dethrones] = await Promise.all([
      admin!.from("users").select("*").eq("uid", user.id).single(),
      supabase.rpc("get_my_wallet").maybeSingle(),
      admin!.from("clips").select("*").eq("creator_uid", user.id),
      admin!.from("system_feedback").select("feedback_id", { count: "exact", head: true }).eq("user_uid", user.id),
      admin!.from("users").select("gsa_id, social_links").not("gsa_id", "is", null),
      admin!.from("reward_accounts").select("gacha_badges").eq("uid", user.id).maybeSingle(),
      admin!.from("supports").select("week_id, is_retro_support").eq("supporter_uid", user.id).eq("is_flagged_fake", false),
      admin!.from("reward_events").select("id", { count: "exact", head: true }).eq("uid", user.id).like("id", "dethrone:%"),
    ]);
    if (!member.data?.gsa_id || !walletResult.data || [member, walletResult, clips, feedback, referrals, account, supports, dethrones].some((result) => result.error)) {
      return NextResponse.json({ error: "REWARDS_UNAVAILABLE" }, { status: 503 });
    }
    const profile = member.data as UserProfile;
    const legacyIds = new Set(extractGsaUserMeta(member.data.social_links).claimedAchievementIds);
    const weekId = getBangkokWeekId();
    achievementMetrics = {
      dethronedKingCount: dethrones.count ?? 0,
      retroRescuedCount: supports.data?.filter((support) => support.is_retro_support).length ?? 0,
      feedbackSubmittedCount: feedback.count ?? 0,
      referralCount: referrals.data?.filter((row) => extractGsaUserMeta(row.social_links).referredBy === profile.gsa_id).length ?? 0,
      gachaBadgeIds: (account.data?.gacha_badges ?? []) as string[],
    };
    const unlocked = evaluateUserAchievements({
      profile,
      wallet: walletResult.data as WalletSummary,
      myClips: (clips.data ?? []) as ClipItem[],
      weeklySupportCount: supports.data?.filter((support) => support.week_id === weekId).length ?? 0,
      ...achievementMetrics,
    }).filter((badge) => badge.unlocked && badge.uniPoints > 0 && !legacyIds.has(badge.id));
    const gifts = unlocked.map((badge) => ({
      uid: user.id,
      id: `ach-${badge.id}`,
      source: "ACHIEVEMENT",
      points: badge.uniPoints,
      details: {
        titleTh: `โบนัสตราความสำเร็จ: ${badge.titleTh}`,
        titleEn: `Achievement Bonus: ${badge.titleEn}`,
      },
    }));
    if (gifts.length > 0) {
      const { error } = await admin!.from("reward_gifts").upsert(gifts, { onConflict: "uid,id", ignoreDuplicates: true });
      if (error) return NextResponse.json({ error: "REWARDS_UNAVAILABLE" }, { status: 503 });
    }
    action = "status";
  }
  const { data, error } = isAchievementRefresh
    ? await admin!.rpc("account_reward_action", {
      p_uid: user.id,
      p_action: action,
      p_request_id: requestId,
      p_referral: referral,
    })
    : await supabase.rpc("account_reward_action_for_user", {
      p_action: action,
      p_request_id: requestId,
      p_referral: referral,
    });
  if (error || !data) return NextResponse.json({ error: "REWARDS_UNAVAILABLE" }, { status: 503 });
  if (data.error) return NextResponse.json({ error: data.error }, { status: 409 });
  const { data: recent } = admin
    ? await admin.from("reward_events").select("id, uid, created_at, result")
      .like("id", "gacha:%").in("result->>prizeId", ["boost_2x", "vip_pin_5", "legendary_badge"])
      .order("created_at", { ascending: false }).limit(8)
    : { data: [] };
  const uids = [...new Set((recent ?? []).map((row) => row.uid as string))];
  const { data: members } = admin && uids.length > 0
    ? await admin.from("users").select("uid, nickname, university").in("uid", uids)
    : { data: [] };
  const recentTicker = (recent ?? []).flatMap((row) => {
    const prize = GACHA_PRIZES.find((item) => item.id === row.result?.prizeId);
    if (!prize) return [];
    const member = members?.find((entry) => entry.uid === row.uid);
    return [{
      id: row.id, nickname: member?.nickname ?? "Ambassador", university: member?.university ?? "",
      prizeId: prize.id, rarity: prize.rarity, prizeLabelTh: prize.titleTh, prizeLabelEn: prize.titleEn,
      badgeId: row.result.badgeId ?? undefined, created_at: row.created_at,
    }];
  });
  return NextResponse.json({ ...data, recentTicker, achievementMetrics }, { headers: { "Cache-Control": "private, no-store" } });
}

export function GET() {
  return run("status", null);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || !actions.has(body.action) || body.action === "status" ||
    (["spin", "use_vip"].includes(body.action) && (typeof body.requestId !== "string" || !requestIdPattern.test(body.requestId)))) {
    return NextResponse.json({ error: "INVALID_REWARD_ACTION" }, { status: 400 });
  }
  const referral = typeof body.referral === "string" && /^GSATHB\d{4}$/.test(body.referral) ? body.referral : null;
  return run(body.action, ["spin", "use_vip"].includes(body.action) ? body.requestId : null, referral);
}
