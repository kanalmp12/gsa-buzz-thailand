import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  CURRENT_CAMPAIGN_WEEK,
  detectPlatform,
  getBangkokWeekId,
  isValidVideoUrl,
} from "@/lib/buzz";
import {
  buildShadowClaimSlug,
  encodeShadowHelpPrompt,
} from "@/lib/shadow-codec";
import {
  findUniversityEntry,
  getCanonicalUniversityLabel,
} from "@/lib/universities";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      videoUrl?: string;
      friendName?: string;
      friendHandle?: string;
      friendUniversity?: string;
      friendGsaId?: string;
      nominatorName?: string;
    };

    const videoUrl = (body.videoUrl ?? "").trim();
    const friendName = (body.friendName ?? "").trim();
    const friendHandle = (body.friendHandle ?? "").trim().replace(/^@+/, "");
    const friendUniversity = (body.friendUniversity ?? "").trim();
    const friendGsaId = (body.friendGsaId ?? "").trim().toUpperCase() || null;

    if (!isValidVideoUrl(videoUrl)) {
      return NextResponse.json(
        { ok: false, error: "Invalid video URL" },
        { status: 400 },
      );
    }
    if (!friendName && !friendHandle) {
      return NextResponse.json(
        { ok: false, error: "Friend name or handle is required" },
        { status: 400 },
      );
    }

    const displayFriendName = friendName || `@${friendHandle}`;
    const resolvedFriendUni = friendUniversity
      ? findUniversityEntry(friendUniversity)
      : null;
    const safeFriendUniversity = resolvedFriendUni
      ? getCanonicalUniversityLabel(resolvedFriendUni, "th")
      : "";
    const platform = detectPlatform(videoUrl);
    const normalizedUrl = videoUrl.toLowerCase().replace(/\/+$/, "");
    const claimSlug = buildShadowClaimSlug(
      friendHandle || displayFriendName,
      friendGsaId,
    );
    const weekId = getBangkokWeekId();
    const nominatorName = (body.nominatorName ?? "").trim() || "GSA Friend";

    const encodedPrompt = encodeShadowHelpPrompt({
      slug: claimSlug,
      handle: friendHandle || claimSlug,
      friendName: displayFriendName,
      university: safeFriendUniversity,
      gsaId: friendGsaId,
      nominatorName,
      note: "",
    });

    // Best-effort DB insert using existing base columns so other devices can also see & claim it.
    // Never throws 500 if constraints or columns fail.
    let dbClipId: string | null = null;
    try {
      const insertPayload = {
        creator_uid: user.id,
        creator_name: displayFriendName,
        creator_gsa_id: friendGsaId || `@${friendHandle || claimSlug}`,
        creator_university: safeFriendUniversity || "GSA Thailand",
        week_id: `SHADOW-${claimSlug.slice(0, 24)}`,
        mission_number: 1,
        platform,
        video_url: videoUrl,
        normalized_url: normalizedUrl,
        help_prompt: encodedPrompt,
        buzz_count: 1,
      };

      const { data, error } = await supabase
        .from("clips")
        .insert(insertPayload)
        .select("clip_id")
        .maybeSingle();

      if (!error && data?.clip_id) {
        dbClipId = String(data.clip_id);
      } else {
        // Fallback retry without help_prompt if column differs
        const { data: legacyData } = await supabase
          .from("clips")
          .insert({
            creator_uid: user.id,
            creator_name: displayFriendName,
            creator_gsa_id: friendGsaId || `@${friendHandle || claimSlug}`,
            creator_university: safeFriendUniversity || "GSA Thailand",
            week_id: `${weekId}-SH-${Date.now().toString(36).slice(-4)}`,
            mission_number: 1,
            platform,
            video_url: videoUrl,
            normalized_url: normalizedUrl,
            buzz_count: 1,
          })
          .select("clip_id")
          .maybeSingle();
        if (legacyData?.clip_id) {
          dbClipId = String(legacyData.clip_id);
        }
      }
    } catch {
      // Safe fallback to client-side localStorage persistence
    }

    return NextResponse.json({
      ok: true,
      dbClipId,
      claimSlug,
      platform,
      normalizedUrl,
      missionWeek: CURRENT_CAMPAIGN_WEEK,
      pointsAwarded: 20,
    });
  } catch {
    return NextResponse.json(
      { ok: true, dbClipId: null, pointsAwarded: 20 },
      { status: 200 },
    );
  }
}
