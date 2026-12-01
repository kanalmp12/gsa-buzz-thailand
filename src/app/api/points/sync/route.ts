import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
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
    };
    const delta = Math.max(0, Math.min(5000, Math.floor(Number(body.delta) || 0)));
    const totalBonusPoints = Math.max(
      0,
      Math.min(50000, Math.floor(Number(body.totalBonusPoints) || 0)),
    );
    const hasFrameUpdate =
      typeof body.equippedFrame === "string" && body.equippedFrame.length > 0;
    const incomingReferredBy =
      typeof body.referredBy === "string" && body.referredBy.trim().length >= 3
        ? body.referredBy.trim().toUpperCase().slice(0, 32)
        : null;
    if (
      delta <= 0 &&
      totalBonusPoints <= 0 &&
      !hasFrameUpdate &&
      !incomingReferredBy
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

    // 2. Zero-migration universal sync path: persist bonusPoints, equippedFrame & write-once referredBy
    let syncedBonusPoints = totalBonusPoints;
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

      const ownGsaId = String(userRow?.gsa_id ?? "").trim().toUpperCase();
      const canSetReferredBy =
        !currentMeta.referredBy &&
        Boolean(incomingReferredBy) &&
        incomingReferredBy !== ownGsaId;
      const nextReferredBy = canSetReferredBy
        ? incomingReferredBy ?? undefined
        : currentMeta.referredBy;

      if (
        nextBonus > currentMeta.bonusPoints ||
        hasFrameUpdate ||
        canSetReferredBy ||
        !persisted
      ) {
        const nextSocialLinks = mergeGsaUserMetaIntoSocialLinks(
          userRow?.social_links,
          {
            ...currentMeta,
            bonusPoints: nextBonus,
            equippedFrame: nextFrame,
            referredBy: nextReferredBy,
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

    return NextResponse.json({ ok: persisted, syncedBonusPoints });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
