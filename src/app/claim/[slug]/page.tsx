import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decodeShadowHelpPrompt } from "@/lib/shadow-codec";
import { ClaimShadowClient } from "@/components/claim/ClaimShadowClient";
import type { PlatformType, ShadowBoostClip } from "@/types/buzz";

export const dynamic = "force-dynamic";

export default async function ClaimShadowPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug ?? "").trim();
  const normalizedSlug = slug.toLowerCase().replace(/^@+/, "");

  const supabase = await createClient();
  const admin = createAdminClient();
  const reader = admin ?? supabase;

  let currentUser: {
    uid: string;
    nickname: string | null;
    gsa_id: string | null;
    university: string | null;
    avatar_url: string | null;
  } | null = null;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: profileRow } = await supabase
        .from("users")
        .select("uid, nickname, gsa_id, university, avatar_url")
        .eq("uid", user.id)
        .maybeSingle();

      currentUser = {
        uid: user.id,
        nickname:
          typeof profileRow?.nickname === "string"
            ? profileRow.nickname
            : user.email?.split("@")[0] ?? null,
        gsa_id:
          typeof profileRow?.gsa_id === "string" ? profileRow.gsa_id : null,
        university:
          typeof profileRow?.university === "string"
            ? profileRow.university
            : null,
        avatar_url:
          typeof profileRow?.avatar_url === "string"
            ? profileRow.avatar_url
            : typeof user.user_metadata?.avatar_url === "string"
              ? user.user_metadata.avatar_url
              : null,
      };
    }
  } catch {
    // Public view remains accessible even if auth check fails
  }

  // Resolve any DB-persisted Shadow Boost clips matching slug/handle/GSA ID
  const serverClips: ShadowBoostClip[] = [];
  try {
    const { data: clipsData } = await reader
      .from("clips")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    const rows = (clipsData ?? []) as Array<Record<string, unknown>>;
    const matchedClipIds: string[] = [];

    for (const row of rows) {
      const meta = decodeShadowHelpPrompt(
        typeof row.help_prompt === "string" ? row.help_prompt : null,
      );
      if (!meta) continue;

      const matches =
        meta.slug.toLowerCase() === normalizedSlug ||
        meta.handle.toLowerCase() === normalizedSlug ||
        (meta.gsaId && meta.gsaId.toLowerCase() === normalizedSlug) ||
        meta.friendName.toLowerCase() === normalizedSlug;

      if (!matches) continue;

      const clipId = String(row.clip_id ?? "");
      matchedClipIds.push(clipId);

      serverClips.push({
        clip_id: clipId,
        claim_slug: meta.slug,
        friend_name: meta.friendName,
        friend_handle: meta.handle,
        friend_university:
          meta.university || String(row.creator_university ?? "GSA Thailand"),
        friend_gsa_id: meta.gsaId,
        platform: (String(row.platform ?? "TIKTOK") as PlatformType) || "TIKTOK",
        video_url: String(row.video_url ?? ""),
        normalized_url: String(row.normalized_url ?? row.video_url ?? ""),
        nominator_uid: String(row.creator_uid ?? ""),
        nominator_name: meta.nominatorName,
        nominator_university: String(row.creator_university ?? ""),
        buzz_count: Math.max(1, Number(row.buzz_count ?? 1)),
        comments: [],
        claimed_by_uid: row.shadow_claimed_at ? String(row.creator_uid) : null,
        claimed_at: typeof row.shadow_claimed_at === "string" ? row.shadow_claimed_at : null,
        created_at: String(row.created_at ?? new Date().toISOString()),
      });
    }

    if (matchedClipIds.length > 0) {
      const { data: supportsData } = await reader
        .from("supports")
        .select("*")
        .in("clip_id", matchedClipIds)
        .order("created_at", { ascending: false })
        .limit(50);

      const sRows = (supportsData ?? []) as Array<Record<string, unknown>>;
      for (const sc of serverClips) {
        sc.comments = sRows
          .filter((s) => String(s.clip_id ?? "") === sc.clip_id)
          .map((s) => ({
            id: String(s.support_id ?? ""),
            supporter_name: String(s.supporter_name ?? "GSA Friend"),
            supporter_university: String(s.supporter_university ?? "GSA Thailand"),
            supporter_avatar_url: null,
            kudos_message: String(s.kudos_message ?? ""),
            created_at: String(s.created_at ?? new Date().toISOString()),
          }));
      }
    }
  } catch {
    // Keep the server-backed claim view empty when the database is unavailable.
  }

  return (
    <ClaimShadowClient
      slug={slug}
      serverClips={serverClips}
      currentUser={currentUser}
    />
  );
}
