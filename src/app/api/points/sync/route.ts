import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getBangkokDateString } from "@/lib/buzz";
import {
  extractGsaUserMeta,
  mergeGsaUserMetaIntoSocialLinks,
} from "@/lib/gsa-meta";

/**
 * Persists bonus points (check-in, quests, gacha, story share, reactions, referrals)
 * so EVERY device sees the exact same score — even if custom SQL tables haven't been
 * migrated yet (mirrors safely into writable `public.users.social_links` metadata).
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ ok: false }, { status: 401 });

    const body = (await request.json().catch(() => ({}))) as {
      delta?: number;
      totalBonusPoints?: number;
      equippedFrame?: string;
      referredBy?: string;
      treeFertilizerPoured?: number;
      pinnedBadgeIds?: string[];
      claimedAchievementIds?: string[];
      streakCount?: number;
      lastCheckInDate?: string;
      gachaHoneySpent?: number;
      storyShareDays?: string[];
      dailyQuestClaimDate?: string;
    };
    const delta = Math.max(0, Math.min(5000, Math.floor(Number(body.delta) || 0)));
    const totalBonusPoints = Math.max(
      0,
      Math.min(50000, Math.floor(Number(body.totalBonusPoints) || 0)),
    );
    const hasFrameUpdate =
      typeof body.equippedFrame === "string" && body.equippedFrame.length > 0;
    const hasPinnedUpdate = Array.isArray(body.pinnedBadgeIds);
    const incomingPinnedIds = hasPinnedUpdate
      ? Array.from(
          new Set(
            body.pinnedBadgeIds!
              .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
              .map((x) => x.trim().slice(0, 64)),
          ),
        ).slice(0, 3)
      : null;
    const incomingClaimedIds = Array.isArray(body.claimedAchievementIds)
      ? body.claimedAchievementIds
          .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
          .map((x) => x.trim().slice(0, 64))
          .slice(0, 40)
      : [];
    const incomingStreak = Math.max(
      0,
      Math.min(365, Math.floor(Number(body.streakCount) || 0)),
    );
    const incomingLastCheckIn =
      typeof body.lastCheckInDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(body.lastCheckInDate.trim())
        ? body.lastCheckInDate.trim()
        : null;
    const incomingGachaHoneySpent = Math.max(
      0,
      Math.min(10000, Math.floor(Number(body.gachaHoneySpent) || 0)),
    );
    const incomingStoryDays = Array.isArray(body.storyShareDays)
      ? body.storyShareDays
          .filter((x): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.trim()))
          .map((x) => x.trim())
          .slice(-30)
      : [];
    const incomingDailyQuestClaimDate =
      typeof body.dailyQuestClaimDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(body.dailyQuestClaimDate.trim())
        ? body.dailyQuestClaimDate.trim()
        : null;
    const incomingReferredBy =
      typeof body.referredBy === "string" && body.referredBy.trim().length >= 3
        ? body.referredBy.trim().toUpperCase().slice(0, 32)
        : null;
    const incomingFertilizer = Math.max(
      0,
      Math.min(100000, Math.floor(Number(body.treeFertilizerPoured) || 0)),
    );
    if (
      delta <= 0 &&
      totalBonusPoints <= 0 &&
      !hasFrameUpdate &&
      !hasPinnedUpdate &&
      incomingClaimedIds.length === 0 &&
      incomingStreak <= 0 &&
      !incomingLastCheckIn &&
      incomingGachaHoneySpent <= 0 &&
      incomingStoryDays.length === 0 &&
      !incomingDailyQuestClaimDate &&
      !incomingReferredBy &&
      incomingFertilizer <= 0
    ) {
      return NextResponse.json({ ok: false });
    }

    let persisted = false;

    // 1. Primary path: dedicated user_bonus_points table/RPC (when migration is applied)
    if (delta > 0) {
      try {
        const rpc = await supabase.rpc("add_bonus_points", { p_delta: delta });
        if (!rpc.error) persisted = true;
      } catch {
        // ignore if RPC not migrated
      }

      if (!persisted) {
        const admin = createAdminClient();
        if (admin) {
          try {
            const { data } = await admin
              .from("user_bonus_points")
              .select("points")
              .eq("uid", user.id)
              .maybeSingle();
            const next = Math.max(Number(data?.points ?? 0) + delta, totalBonusPoints);
            const up = await admin
              .from("user_bonus_points")
              .upsert({
                uid: user.id,
                points: next,
                updated_at: new Date().toISOString(),
              });
            if (!up.error) persisted = true;
          } catch {
            // ignore
          }
        }
      }
    }

    // 2. Zero-migration universal sync path: persist ALL cross-browser metadata into _gsa_meta
    let syncedBonusPoints = totalBonusPoints;
    let syncedFertilizer = incomingFertilizer;
    let syncedPinnedBadgeIds: string[] = [];
    try {
      const { data: userRow } = await supabase
        .from("users")
        .select("gsa_id, social_links")
        .eq("uid", user.id)
        .maybeSingle();

      const currentMeta = extractGsaUserMeta(userRow?.social_links);
      const nextBonus = Math.max(
        currentMeta.bonusPoints + delta,
        totalBonusPoints,
        currentMeta.bonusPoints,
      );
      syncedBonusPoints = nextBonus;
      const nextFrame = hasFrameUpdate
        ? (body.equippedFrame as typeof currentMeta.equippedFrame)
        : currentMeta.equippedFrame;

      const prevPinned = currentMeta.pinnedBadgeIds ?? [];
      const nextPinned = hasPinnedUpdate ? (incomingPinnedIds ?? []) : prevPinned;
      syncedPinnedBadgeIds = nextPinned;

      const prevClaimed = currentMeta.claimedAchievementIds ?? [];
      const nextClaimed = Array.from(
        new Set([...prevClaimed, ...incomingClaimedIds]),
      ).slice(0, 40);

      const prevLastCheckIn = currentMeta.lastCheckInDate;
      const nextLastCheckIn =
        incomingLastCheckIn &&
        (!prevLastCheckIn || incomingLastCheckIn > prevLastCheckIn)
          ? incomingLastCheckIn
          : prevLastCheckIn;
      const nextStreak =
        incomingLastCheckIn &&
        (!prevLastCheckIn || incomingLastCheckIn >= prevLastCheckIn)
          ? Math.max(currentMeta.streakCount ?? 0, incomingStreak)
          : Math.max(currentMeta.streakCount ?? 0, incomingStreak);

      const prevGachaSpent = currentMeta.gachaHoneySpent ?? 0;
      const nextGachaSpent = Math.max(prevGachaSpent, incomingGachaHoneySpent);

      const prevStoryDays = currentMeta.storyShareDays ?? [];
      const nextStoryDays = Array.from(
        new Set([...prevStoryDays, ...incomingStoryDays]),
      )
        .sort()
        .slice(-30);

      const prevQuestDate = currentMeta.dailyQuestClaimDate;
      const nextQuestDate =
        incomingDailyQuestClaimDate &&
        (!prevQuestDate || incomingDailyQuestClaimDate > prevQuestDate)
          ? incomingDailyQuestClaimDate
          : prevQuestDate;

      const ownGsaId = String(userRow?.gsa_id ?? "").trim().toUpperCase();
      const canSetReferredBy =
        !currentMeta.referredBy &&
        Boolean(incomingReferredBy) &&
        incomingReferredBy !== ownGsaId;
      const nextReferredBy = canSetReferredBy
        ? incomingReferredBy ?? undefined
        : currentMeta.referredBy;
      const nextReferredDate = canSetReferredBy
        ? getBangkokDateString()
        : currentMeta.referredDate;

      const prevFertilizer = currentMeta.treeFertilizerPoured ?? 0;
      const nextFertilizer = Math.max(prevFertilizer, incomingFertilizer);
      syncedFertilizer = nextFertilizer;

      const metaChanged =
        nextBonus > currentMeta.bonusPoints ||
        hasFrameUpdate ||
        hasPinnedUpdate ||
        nextClaimed.length > prevClaimed.length ||
        nextStreak !== (currentMeta.streakCount ?? 0) ||
        nextLastCheckIn !== prevLastCheckIn ||
        nextGachaSpent > prevGachaSpent ||
        nextStoryDays.length > prevStoryDays.length ||
        nextQuestDate !== prevQuestDate ||
        canSetReferredBy ||
        nextFertilizer > prevFertilizer ||
        !persisted;

      if (metaChanged) {
        const nextSocialLinks = mergeGsaUserMetaIntoSocialLinks(
          userRow?.social_links,
          {
            ...currentMeta,
            bonusPoints: nextBonus,
            equippedFrame: nextFrame,
            pinnedBadgeIds: nextPinned,
            claimedAchievementIds: nextClaimed,
            streakCount: nextStreak,
            lastCheckInDate: nextLastCheckIn,
            gachaHoneySpent: nextGachaSpent,
            storyShareDays: nextStoryDays,
            dailyQuestClaimDate: nextQuestDate,
            referredBy: nextReferredBy,
            referredDate: nextReferredDate,
            treeFertilizerPoured: nextFertilizer,
          },
        );
        const { error: updateErr } = await supabase
          .from("users")
          .update({
            social_links: nextSocialLinks,
            updated_at: new Date().toISOString(),
          })
          .eq("uid", user.id);

        if (!updateErr) {
          persisted = true;
        }
      }
    } catch {
      // keep result from step 1
    }

    return NextResponse.json({
      ok: persisted,
      syncedBonusPoints,
      syncedFertilizer,
      syncedPinnedBadgeIds,
    });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
