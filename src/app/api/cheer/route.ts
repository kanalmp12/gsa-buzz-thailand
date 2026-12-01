import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getBangkokDateString } from "@/lib/buzz";
import {
  extractGsaUserMeta,
  mergeGsaUserMetaIntoSocialLinks,
  type GsaCheerDayMeta,
} from "@/lib/gsa-meta";

const CHEER_SENDER_PTS_EACH = 5;
const CHEER_SENDER_DAILY_MAX_REWARDED = 5; // Up to +25 pts/day for sender (fair anti-farm cap)
export const CHEER_RECIPIENT_PTS_EACH = 3; // Every cheered peer gets +3 pts & +3 Buzz Tree fertilizer

/**
 * Global zero-migration Cheer API (supports single Cheer OR bulk "Cheer All").
 * Persists sent cheers into caller's globally readable `public.users.social_links._gsa_meta.cheersSent`
 * so EVERY cheered peer immediately sees the cheer in their Inbox AND receives +3 universal pts + Tree fertilizer!
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      targetUids?: string[];
    };
    const rawTargets = Array.isArray(body.targetUids) ? body.targetUids : [];
    const cleanTargets = Array.from(
      new Set(
        rawTargets
          .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
          .map((id) => id.trim())
          .filter((id) => id !== user.id),
      ),
    ).slice(0, 120);

    if (cleanTargets.length === 0) {
      return NextResponse.json({
        ok: false,
        error: "No valid recipients to cheer",
      });
    }

    const today = getBangkokDateString();
    const { data: userRow, error: readErr } = await supabase
      .from("users")
      .select("social_links")
      .eq("uid", user.id)
      .maybeSingle();

    if (readErr) {
      return NextResponse.json({ ok: false, error: readErr.message }, { status: 500 });
    }

    const currentMeta = extractGsaUserMeta(userRow?.social_links);
    const prevCheersSent = currentMeta.cheersSent ?? [];
    const todayEntry = prevCheersSent.find((c) => c.date === today);
    const alreadyCheeredToday = new Set<string>(todayEntry?.uids ?? []);

    const newlyCheered = cleanTargets.filter((uid) => !alreadyCheeredToday.has(uid));
    if (newlyCheered.length === 0) {
      return NextResponse.json({
        ok: true,
        newlyCheeredCount: 0,
        senderPointsAwarded: 0,
        cheeredTodayUids: Array.from(alreadyCheeredToday),
        totalBonusPoints: currentMeta.bonusPoints,
      });
    }

    // Fair daily sender reward: +5 pts for first 5 cheers each Bangkok day (max +25 pts/day)
    const rewardedSoFarToday = Math.min(
      CHEER_SENDER_DAILY_MAX_REWARDED,
      alreadyCheeredToday.size,
    );
    const remainingRewardSlots = Math.max(
      0,
      CHEER_SENDER_DAILY_MAX_REWARDED - rewardedSoFarToday,
    );
    const newlyRewardedCount = Math.min(newlyCheered.length, remainingRewardSlots);
    const senderPointsAwarded = newlyRewardedCount * CHEER_SENDER_PTS_EACH;

    const mergedTodayUids = Array.from(
      new Set([...alreadyCheeredToday, ...newlyCheered]),
    ).slice(0, 120);

    const nextCheersSent: GsaCheerDayMeta[] = [
      { date: today, uids: mergedTodayUids },
      ...prevCheersSent.filter((c) => c.date !== today),
    ].slice(0, 7);

    const nextBonusPoints = currentMeta.bonusPoints + senderPointsAwarded;
    const nextSocialLinks = mergeGsaUserMetaIntoSocialLinks(userRow?.social_links, {
      ...currentMeta,
      bonusPoints: nextBonusPoints,
      cheersSent: nextCheersSent,
    });

    const { error: updateErr } = await supabase
      .from("users")
      .update({
        social_links: nextSocialLinks,
        updated_at: new Date().toISOString(),
      })
      .eq("uid", user.id);

    if (updateErr) {
      return NextResponse.json({ ok: false, error: updateErr.message }, { status: 500 });
    }

    revalidatePath("/community");
    revalidatePath("/inbox");
    revalidatePath("/hub");
    revalidatePath("/profile");
    revalidatePath("/tree");

    return NextResponse.json({
      ok: true,
      newlyCheeredCount: newlyCheered.length,
      senderPointsAwarded,
      recipientPointsEach: CHEER_RECIPIENT_PTS_EACH,
      cheeredTodayUids: mergedTodayUids,
      totalBonusPoints: nextBonusPoints,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to send cheers" }, { status: 500 });
  }
}
