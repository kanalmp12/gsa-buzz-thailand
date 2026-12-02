import { NextResponse } from "next/server";
import { evaluateUserAchievements, getAchievementById } from "@/lib/achievements";
import { getBangkokWeekId } from "@/lib/buzz";
import { extractGsaUserMeta, mergeGsaUserMetaIntoSocialLinks } from "@/lib/gsa-meta";
import { getUnlockedAvatarFrameIds, sanitizeAvatarFrameId, VALID_AVATAR_FRAME_IDS } from "@/lib/avatar-frames";
import { computeUnifiedScoringSnapshot } from "@/lib/scoring";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ClipItem, UserProfile, WalletSummary } from "@/types/buzz";

const noStore = { "Cache-Control": "private, no-store" };

function errorResponse(message: string, status: number) {
  return NextResponse.json({ ok: false, error: message }, { status, headers: noStore });
}

/** Account appearance is persisted here; unlock eligibility is recomputed from server records. */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return errorResponse("Unauthorized", 401);

  const body = await request.json().catch(() => null) as {
    equippedFrame?: unknown;
    pinnedBadgeIds?: unknown;
  } | null;
  if (!body || typeof body !== "object") return errorResponse("Invalid request", 400);

  const hasFrame = typeof body.equippedFrame === "string";
  const hasPins = Array.isArray(body.pinnedBadgeIds);
  if (!hasFrame && !hasPins) return errorResponse("No appearance changes supplied", 400);

  const requestedFrame = hasFrame ? body.equippedFrame as string : null;
  if (hasFrame && (!requestedFrame || !VALID_AVATAR_FRAME_IDS.has(requestedFrame))) {
    return errorResponse("Unknown profile frame", 400);
  }
  const requestedPins = hasPins ? body.pinnedBadgeIds as unknown[] : [];
  if (requestedPins.length > 3 || requestedPins.some((id) => typeof id !== "string" || !getAchievementById(id))) {
    return errorResponse("Choose up to three valid badges", 400);
  }
  const uniquePins = [...new Set(requestedPins as string[])];
  if (uniquePins.length !== requestedPins.length) return errorResponse("Duplicate badges are not allowed", 400);

  // Frame-only writes use the authenticated, caller-scoped RPC. It validates
  // against the same wallet values shown in the profile and updates atomically.
  if (hasFrame && !hasPins && requestedFrame) {
    const { data, error } = await supabase.rpc("save_my_avatar_frame", { p_frame: requestedFrame });
    if (error) {
      console.error("[points/sync] frame save RPC failed", { code: error.code });
      return errorResponse("Could not save profile frame", 503);
    }
    if (data?.error === "UNAUTHORIZED") return errorResponse("Unauthorized", 401);
    if (data?.error === "FRAME_LOCKED") return errorResponse("This frame is still locked", 403);
    if (data?.error === "NO_PROFILE") return errorResponse("Profile is not ready", 409);
    if (data?.error === "UNKNOWN_FRAME") return errorResponse("Unknown profile frame", 400);
    if (data?.error) return errorResponse("Could not save profile frame", 400);
    return NextResponse.json({ ok: true }, { headers: noStore });
  }

  const admin = createAdminClient();
  if (!admin) return errorResponse("Appearance service unavailable", 503);

  const [profileRes, walletRes] = await Promise.all([
    admin.from("users").select("*").eq("uid", user.id).maybeSingle(),
    supabase.rpc("get_my_wallet").maybeSingle(),
  ]);
  if (profileRes.error || !profileRes.data || walletRes.error || !walletRes.data) {
    return errorResponse("Could not verify profile progress", 503);
  }

  const profile = profileRes.data as UserProfile;
  const wallet = walletRes.data as WalletSummary;
  const current = extractGsaUserMeta(profile.social_links);
  const needsUnlockValidation =
    (requestedFrame !== null && requestedFrame !== "none") || uniquePins.length > 0;

  if (needsUnlockValidation) {
    const weekId = getBangkokWeekId();
    const [clipsRes, feedbackRes, publicUsersRes, accountRes, weeklySupportsRes, retroRes, dethronesRes, snapshot] = await Promise.all([
      admin.from("clips").select("*").eq("creator_uid", user.id),
      admin.from("system_feedback").select("feedback_id", { count: "exact", head: true }).eq("user_uid", user.id),
      admin.from("users").select("uid, gsa_id, created_at, social_links").not("gsa_id", "is", null).limit(800),
      admin.from("reward_accounts").select("streak_count, gacha_badges").eq("uid", user.id).maybeSingle(),
      admin.from("supports").select("support_id", { count: "exact", head: true })
        .eq("supporter_uid", user.id).eq("week_id", weekId).eq("is_flagged_fake", false),
      admin.from("supports").select("support_id", { count: "exact", head: true })
        .eq("supporter_uid", user.id).eq("is_retro_support", true).eq("is_flagged_fake", false),
      admin.from("reward_events").select("id", { count: "exact", head: true })
        .eq("uid", user.id).like("id", "dethrone:%"),
      computeUnifiedScoringSnapshot(supabase, user.id),
    ]);
    if ([feedbackRes, publicUsersRes, accountRes, weeklySupportsRes, retroRes, dethronesRes].some((result) => result.error) || clipsRes.error) {
      return errorResponse("Could not verify appearance unlocks", 503);
    }

    const publicRows = (publicUsersRes.data ?? []) as Array<Record<string, unknown>>;
    const orderedMembers = [...publicRows].sort((a, b) => {
      const aTime = new Date(String(a.created_at ?? "2099-01-01")).getTime();
      const bTime = new Date(String(b.created_at ?? "2099-01-01")).getTime();
      return aTime === bTime ? String(a.uid).localeCompare(String(b.uid)) : aTime - bTime;
    });
    const seatIndex = orderedMembers.findIndex((row) => String(row.uid) === user.id);
    const seatNumber = seatIndex >= 0 ? seatIndex + 1 : orderedMembers.length + 1;
    const gsaId = String(profile.gsa_id ?? "").trim().toUpperCase();
    const referralCount = publicRows.filter((row) =>
      String(row.uid) !== user.id && extractGsaUserMeta(row.social_links).referredBy === gsaId,
    ).length;
    const universityRank = snapshot.topUniversities.find((entry) => entry.is_my_university)?.rank;
    const individualRank = snapshot.topBosses.find((entry) => entry.uid === user.id)?.rank;
    const verifiedProfile: UserProfile = {
      ...profile,
      total_supports_all_time: Math.max(
        Number(profile.total_supports_all_time ?? 0),
        Number(snapshot.userSupportCountByUid[user.id] ?? 0),
      ),
    };
    const achievements = evaluateUserAchievements({
      profile: verifiedProfile,
      wallet,
      myClips: (clipsRes.data ?? []) as ClipItem[],
      weeklySupportCount: Math.max(
        Number(wallet.weekly_buzz_earned ?? 0),
        Number(weeklySupportsRes.count ?? 0),
      ),
      feedbackSubmittedCount: feedbackRes.count ?? 0,
      retroRescuedCount: retroRes.count ?? 0,
      dethronedKingCount: dethronesRes.count ?? 0,
      referralCount,
      gachaBadgeIds: (accountRes.data?.gacha_badges ?? []) as string[],
    });
    const unlockedBadgeIds = new Set(achievements.filter((badge) => badge.unlocked).map((badge) => badge.id));

    if (uniquePins.some((id) => !unlockedBadgeIds.has(id))) {
      return errorResponse("You can pin only badges you have unlocked", 403);
    }

    const unlockedFrames = getUnlockedAvatarFrameIds({
      totalSupports: Math.max(profile.total_supports_all_time ?? 0, snapshot.userSupportCountByUid[user.id] ?? 0),
      streakCount: Math.max(profile.daily_streak_count ?? 0, accountRes.data?.streak_count ?? 0),
      referralCount,
      verifiedRecruitCount: referralCount,
      foundingSeatNumber: seatNumber <= 100 ? seatNumber : null,
      isThroneSovereign: universityRank === 1 || (individualRank !== undefined && individualRank <= 3),
      storyShareDays: current.storyShareDays?.length ?? 0,
      totalHoney: Math.max(wallet.weekly_honey_earned, wallet.honey_spendable),
      unlockedBadgeCount: unlockedBadgeIds.size,
    });
    if (requestedFrame && !unlockedFrames.has(sanitizeAvatarFrameId(requestedFrame))) {
      return errorResponse("This frame is still locked", 403);
    }
  }

  const next = {
    ...current,
    pinnedBadgeIds: hasPins ? uniquePins : current.pinnedBadgeIds,
    equippedFrame: requestedFrame ? sanitizeAvatarFrameId(requestedFrame) : current.equippedFrame,
  };
  const { data, error } = await admin.from("users").update({
    social_links: mergeGsaUserMetaIntoSocialLinks(profile.social_links, next),
    updated_at: new Date().toISOString(),
  }).eq("uid", user.id).select("uid").maybeSingle();
  if (error || !data) return errorResponse("Could not save profile appearance", 503);
  return NextResponse.json({ ok: true }, { headers: noStore });
}
