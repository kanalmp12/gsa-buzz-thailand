import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  CURRENT_CAMPAIGN_WEEK,
  detectPlatform,
  GSA_ID_REGEX,
  isValidVideoUrl,
} from "@/lib/buzz";
import {
  buildShadowClaimSlug,
  decodeShadowHelpPrompt,
  encodeShadowHelpPrompt,
} from "@/lib/shadow-codec";
import type { PlatformType, ShadowBoostClip } from "@/types/buzz";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

    const db = createAdminClient() ?? supabase;
    const { data, error } = await db
      .from("clips")
      .select("*")
      .like("help_prompt", "[SHADOW:v1|%")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) return NextResponse.json({ ok: false, error: "Shadow Boost unavailable" }, { status: 503 });

    const decoded = ((data ?? []) as Array<Record<string, unknown>>).flatMap((row) => {
      const meta = decodeShadowHelpPrompt(typeof row.help_prompt === "string" ? row.help_prompt : null);
      if (!meta) return [];
      return [{ row, meta }];
    });
    const clipIds = decoded.map(({ row }) => String(row.clip_id ?? "")).filter(Boolean);
    const nominatorIds = [...new Set(decoded.map(({ row }) => String(row.shadow_nominator_uid ?? row.creator_uid ?? "")).filter(Boolean))];

    const [supportsResult, nominatorsResult] = await Promise.all([
      clipIds.length
        ? db.from("supports")
          .select("support_id, clip_id, supporter_uid, supporter_name, supporter_university, kudos_message, created_at, is_flagged_fake")
          .in("clip_id", clipIds)
          .eq("is_flagged_fake", false)
          .order("created_at", { ascending: false })
          .limit(400)
        : Promise.resolve({ data: [], error: null }),
      nominatorIds.length
        ? db.from("users").select("uid, university, avatar_url").in("uid", nominatorIds)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (supportsResult.error || nominatorsResult.error) {
      return NextResponse.json({ ok: false, error: "Shadow Boost unavailable" }, { status: 503 });
    }

    const userById = new Map((nominatorsResult.data ?? []).map((row) => [String(row.uid), row]));
    const commentsByClip = new Map<string, ShadowBoostClip["comments"]>();
    const supporterIds = [...new Set((supportsResult.data ?? []).map((row) => String(row.supporter_uid ?? "")).filter(Boolean))];
    const supportersResult = supporterIds.length
      ? await db.from("users").select("uid, avatar_url").in("uid", supporterIds)
      : { data: [], error: null };
    if (supportersResult.error) return NextResponse.json({ ok: false, error: "Shadow Boost unavailable" }, { status: 503 });
    const avatarById = new Map((supportersResult.data ?? []).map((row) => [String(row.uid), row.avatar_url as string | null]));

    for (const row of supportsResult.data ?? []) {
      const message = String(row.kudos_message ?? "").trim();
      if (!message) continue;
      const clipId = String(row.clip_id ?? "");
      const comments = commentsByClip.get(clipId) ?? [];
      comments.push({
        id: String(row.support_id ?? ""),
        supporter_name: String(row.supporter_name ?? "GSA Friend"),
        supporter_university: String(row.supporter_university ?? "GSA Thailand"),
        supporter_avatar_url: avatarById.get(String(row.supporter_uid ?? "")) ?? null,
        kudos_message: message,
        created_at: String(row.created_at ?? ""),
      });
      commentsByClip.set(clipId, comments);
    }

    const clips: ShadowBoostClip[] = decoded.map(({ row, meta }) => {
      const nominatorUid = String(row.shadow_nominator_uid ?? row.creator_uid ?? "");
      const nominator = userById.get(nominatorUid);
      return {
        clip_id: String(row.clip_id ?? ""),
        claim_slug: meta.slug,
        friend_name: meta.friendName,
        friend_handle: meta.handle,
        friend_university: meta.university || String(row.creator_university ?? "GSA Thailand"),
        friend_gsa_id: meta.gsaId,
        platform: (String(row.platform ?? "TIKTOK") as PlatformType),
        video_url: String(row.video_url ?? ""),
        normalized_url: String(row.normalized_url ?? row.video_url ?? ""),
        nominator_uid: nominatorUid,
        nominator_name: meta.nominatorName,
        nominator_university: String(nominator?.university ?? ""),
        buzz_count: Math.max(1, Number(row.buzz_count ?? 1)),
        comments: commentsByClip.get(String(row.clip_id ?? "")) ?? [],
        claimed_by_uid: row.shadow_claimed_at ? String(row.creator_uid ?? "") : null,
        claimed_at: typeof row.shadow_claimed_at === "string" ? row.shadow_claimed_at : null,
        created_at: String(row.created_at ?? new Date().toISOString()),
      };
    });
    return NextResponse.json({ ok: true, clips }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "Shadow Boost unavailable" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
    const admin = createAdminClient();
    if (!admin) return NextResponse.json({ ok: false, error: "Shadow Boost unavailable" }, { status: 503 });
    const { data: profile } = await supabase.from("users").select("gsa_id, nickname").eq("uid", user.id).single();
    if (!profile?.gsa_id) return NextResponse.json({ ok: false, error: "Verified profile required" }, { status: 403 });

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

    if (!friendGsaId || !GSA_ID_REGEX.test(friendGsaId) || friendGsaId === profile.gsa_id) {
      return NextResponse.json({ ok: false, error: "A valid recipient GSA ID is required" }, { status: 400 });
    }

    const displayFriendName = friendName || `@${friendHandle}`;
    const platform = detectPlatform(videoUrl);
    const normalizedUrl = videoUrl.toLowerCase().replace(/\/+$/, "");
    const claimSlug = buildShadowClaimSlug(
      friendHandle || displayFriendName,
      friendGsaId,
    );
    const nominatorName = profile.nickname || "GSA Friend";

    const encodedPrompt = encodeShadowHelpPrompt({
      slug: claimSlug,
      handle: friendHandle || claimSlug,
      friendName: displayFriendName,
      university: friendUniversity,
      gsaId: friendGsaId,
      nominatorName,
      note: "",
    });

    const { data, error } = await admin.rpc("publish_shadow_boost", { p_clip: {
      creator_uid: user.id,
      creator_name: displayFriendName,
      creator_gsa_id: friendGsaId || `@${friendHandle || claimSlug}`,
      creator_university: friendUniversity || "GSA Thailand",
      week_id: `SHADOW-${claimSlug.slice(0, 24)}`,
      mission_number: 1,
      platform,
      video_url: videoUrl,
      normalized_url: normalizedUrl,
      help_prompt: encodedPrompt,
      buzz_count: 1,
    } });
    if (error || !data) {
      return NextResponse.json({ ok: false, error: "Could not publish Shadow Boost" }, { status: error?.code === "23505" ? 409 : 500 });
    }

    return NextResponse.json({
      ok: true,
      clip: {
        clip_id: String(data), claim_slug: claimSlug, friend_name: displayFriendName,
        friend_handle: friendHandle, friend_university: friendUniversity, friend_gsa_id: friendGsaId,
        platform, video_url: videoUrl, normalized_url: normalizedUrl, nominator_uid: user.id,
        nominator_name: nominatorName, nominator_university: "", buzz_count: 1, comments: [],
        claimed_by_uid: null, claimed_at: null, created_at: new Date().toISOString(),
      },
      claimSlug,
      platform,
      normalizedUrl,
      missionWeek: CURRENT_CAMPAIGN_WEEK,
      pointsAwarded: 20,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not publish Shadow Boost" },
      { status: 500 },
    );
  }
}
