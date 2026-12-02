import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeUnifiedScoringSnapshot } from "@/lib/scoring";
import {
  extractGsaUserMeta,
  mergeGsaUserMetaIntoSocialLinks,
} from "@/lib/gsa-meta";

export async function POST() {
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

    const writer = createAdminClient() ?? supabase;
    const [userRes, beforeSnap] = await Promise.all([
      writer
        .from("users")
        .select("uid, gsa_id, nickname, university, social_links")
        .eq("uid", user.id)
        .maybeSingle(),
      computeUnifiedScoringSnapshot(supabase, user.id),
    ]);

    const userRow = userRes.data as {
      uid?: string;
      university?: string | null;
      social_links?: unknown;
    } | null;

    if (!userRow?.uid || !userRow.university?.trim()) {
      return NextResponse.json(
        { ok: false, error: "กรุณาเลือกสถาบันการศึกษาจริงของคุณก่อนเติมพลังจังหวัด" },
        { status: 400 },
      );
    }

    const meta = extractGsaUserMeta(userRow.social_links);
    const alreadyPoured = Math.max(0, meta.territoryPowerPoured ?? 0);
    const serverEarnedPower = Math.max(
      0,
      Math.round(beforeSnap.userPointsByUid[user.id] ?? 0),
    );
    const added = Math.max(0, serverEarnedPower - alreadyPoured);

    if (added <= 0) {
      return NextResponse.json(
        {
          ok: true,
          poured: alreadyPoured,
          added: 0,
          territoryMap: beforeSnap.territoryMap,
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const nextSocialLinks = mergeGsaUserMetaIntoSocialLinks(userRow.social_links, {
      ...meta,
      territoryPowerPoured: serverEarnedPower,
    });

    const { error: updateErr } = await writer
      .from("users")
      .update({
        social_links: nextSocialLinks,
        updated_at: new Date().toISOString(),
      })
      .eq("uid", user.id);

    if (updateErr) {
      return NextResponse.json(
        { ok: false, error: updateErr.message },
        { status: 500 },
      );
    }

    const afterSnap = await computeUnifiedScoringSnapshot(supabase, user.id);

    return NextResponse.json(
      {
        ok: true,
        poured: serverEarnedPower,
        added,
        territoryMap: afterSnap.territoryMap,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Unable to pour territory power",
      },
      { status: 500 },
    );
  }
}
