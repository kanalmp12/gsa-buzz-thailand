import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BUZZ_MORE_STANDARD_POINTS,
  CURRENT_CAMPAIGN_WEEK,
} from "@/lib/buzz";
import {
  extractGsaUserMeta,
  mergeGsaUserMetaIntoSocialLinks,
} from "@/lib/gsa-meta";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Mirrors the authenticated user's own verified `supports` count, support points,
 * and `weekly_honey_earned` into their own `public.users.social_links._gsa_meta`
 * (and `total_supports_all_time`).
 *
 * Because `public.get_ambassador_directory_v2()` (SECURITY DEFINER) returns
 * `social_links` and `total_supports_all_time` for ALL ambassadors globally,
 * every other user immediately sees this user's real score even when
 * `public.supports` RLS restricts direct table reads to `auth.uid()`.
 */
export async function syncOwnSupportStatsToPublicMeta(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
  if (!userId) return;
  try {
    const writer = createAdminClient() ?? supabase;
    const [userRes, mySupportsRes] = await Promise.all([
      writer
        .from("users")
        .select("uid, gsa_id, social_links, total_supports_all_time, weekly_honey_earned")
        .eq("uid", userId)
        .maybeSingle(),
      writer
        .from("supports")
        .select(
          "clip_id, is_flagged_fake, buzz_more_base, buzz_more_bonus, honey_awarded, week_id",
        )
        .eq("supporter_uid", userId)
        .limit(500),
    ]);

    if (userRes.error || !userRes.data) return;
    const userRow = userRes.data as {
      gsa_id?: string | null;
      social_links?: unknown;
      total_supports_all_time?: number | null;
      weekly_honey_earned?: number | null;
    };
    const isVerifiedGsa = /^GSATHB\d{4}$/.test(
      String(userRow.gsa_id ?? "").trim().toUpperCase(),
    );
    const perBuzzDefaultPts = isVerifiedGsa ? BUZZ_MORE_STANDARD_POINTS : 5;

    const rawSupports = (
      mySupportsRes.error ? [] : (mySupportsRes.data ?? [])
    ) as Array<{
      is_flagged_fake?: boolean | null;
      buzz_more_base?: number | null;
      buzz_more_bonus?: number | null;
      honey_awarded?: number | null;
      week_id?: string | null;
    }>;

    let validSupportCount = 0;
    let computedSupportPts = 0;
    let totalRowHoney = 0;

    for (const s of rawSupports) {
      if (s.is_flagged_fake) {
        computedSupportPts = Math.max(0, computedSupportPts - 30);
        continue;
      }
      validSupportCount += 1;
      const baseFromRow = Number(s.buzz_more_base ?? 0);
      const bonusFromRow = Number(s.buzz_more_bonus ?? 0);
      const isRetroWeek =
        typeof s.week_id === "string" &&
        s.week_id.startsWith("BACKLOG-W") &&
        Number.parseInt(s.week_id.replace("BACKLOG-W", ""), 10) <
          CURRENT_CAMPAIGN_WEEK;
      const rowPts = !isVerifiedGsa
        ? 5
        : baseFromRow > 0
          ? baseFromRow + Math.max(0, bonusFromRow)
          : isRetroWeek
            ? 15
            : BUZZ_MORE_STANDARD_POINTS;
      computedSupportPts += rowPts;

      const rowHoney = Math.max(0, Number(s.honey_awarded ?? 0) || 0);
      if (rowHoney > 0) {
        totalRowHoney += rowHoney;
      }
    }

    const computedHoney = Math.max(
      0,
      Number(userRow.weekly_honey_earned ?? 0) || 0,
      totalRowHoney,
    );

    const dbTotalSupports = Math.max(
      validSupportCount,
      Number(userRow.total_supports_all_time ?? 0) || 0,
    );
    const currentMeta = extractGsaUserMeta(userRow.social_links);

    const nextSyncedCount = Math.max(
      currentMeta.syncedSupportCount ?? 0,
      dbTotalSupports,
    );
    const nextSyncedPoints = Math.max(
      currentMeta.syncedSupportPoints ?? 0,
      computedSupportPts,
      nextSyncedCount * perBuzzDefaultPts,
    );
    const nextSyncedHoney = Math.max(
      currentMeta.syncedHoneyEarned ?? 0,
      computedHoney,
    );

    const metaChanged =
      nextSyncedCount !== (currentMeta.syncedSupportCount ?? 0) ||
      nextSyncedPoints !== (currentMeta.syncedSupportPoints ?? 0) ||
      nextSyncedHoney !== (currentMeta.syncedHoneyEarned ?? 0);

    const totalColNeedsBump =
      dbTotalSupports > (Number(userRow.total_supports_all_time ?? 0) || 0);

    if (!metaChanged && !totalColNeedsBump) return;

    const nextSocialLinks = mergeGsaUserMetaIntoSocialLinks(
      userRow.social_links,
      {
        ...currentMeta,
        syncedSupportCount: nextSyncedCount,
        syncedSupportPoints: nextSyncedPoints,
        syncedHoneyEarned: nextSyncedHoney,
      },
    );

    const updatePayload: Record<string, unknown> = {
      social_links: nextSocialLinks,
      updated_at: new Date().toISOString(),
    };
    if (totalColNeedsBump) {
      updatePayload.total_supports_all_time = dbTotalSupports;
    }

    const res = await writer
      .from("users")
      .update(updatePayload)
      .eq("uid", userId);

    // If RLS blocks updating total_supports_all_time directly, retry with social_links only
    if (res.error && totalColNeedsBump) {
      await writer
        .from("users")
        .update({
          social_links: nextSocialLinks,
          updated_at: new Date().toISOString(),
        })
        .eq("uid", userId);
    }
  } catch {
    // Non-blocking universal sync
  }
}
