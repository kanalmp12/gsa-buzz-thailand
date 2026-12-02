import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPublicUsers } from "@/lib/public-users";
import {
  extractGsaUserMeta,
  mergeGsaUserMetaIntoSocialLinks,
  type GsaUserMeta,
} from "@/lib/gsa-meta";

const REACTIONS = ["happy", "love", "support", "fire", "honey"] as const;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type MetaUserRow = Record<string, unknown> & {
  uid: string;
  social_links?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

async function updateOwnMeta(
  supabase: Awaited<ReturnType<typeof createClient>>,
  uid: string,
  update: (meta: GsaUserMeta) => GsaUserMeta,
) {
  const { data: userRow, error: readError } = await supabase
    .from("users")
    .select("social_links")
    .eq("uid", uid)
    .maybeSingle();
  if (readError || !userRow) return { ok: false as const, meta: null };

  const nextMeta = update(extractGsaUserMeta(userRow.social_links));
  const { error } = await supabase
    .from("users")
    .update({
      social_links: mergeGsaUserMetaIntoSocialLinks(userRow.social_links, nextMeta),
      updated_at: new Date().toISOString(),
    })
    .eq("uid", uid);

  return { ok: !error, meta: nextMeta };
}

/** Bee reactions and peer comments for a batch of clips. */
export async function GET(request: Request) {
  const empty = { ok: true, reactions: {}, comments: {} };
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ ...empty, ok: false }, { status: 401 });

    const ids = Array.from(
      new Set(
        (new URL(request.url).searchParams.get("clipIds") ?? "")
          .split(",")
          .map((value) => value.trim())
          .filter((id) => UUID_PATTERN.test(id)),
      ),
    ).slice(0, 40);
    if (ids.length === 0) return NextResponse.json(empty);

    const idSet = new Set(ids);
    const db = createAdminClient() ?? supabase;
    const reactionsByClipUser = new Map<string, Map<string, string>>();
    let reactionsOk = true;
    try {
      const { data, error } = await db
        .from("clip_reactions")
        .select("clip_id, uid, reaction")
        .in("clip_id", ids);
      if (error) reactionsOk = false;
      for (const row of (data ?? []) as Array<{
        clip_id: string;
        uid: string;
        reaction: string;
      }>) {
        if (!REACTIONS.includes(row.reaction as (typeof REACTIONS)[number])) continue;
        const byUser = reactionsByClipUser.get(row.clip_id) ?? new Map<string, string>();
        byUser.set(row.uid, row.reaction);
        reactionsByClipUser.set(row.clip_id, byUser);
      }
    } catch {
      reactionsOk = false;
    }

    let publicRows: MetaUserRow[] = [];
    const avatars: Record<string, string | null> = {};
    const frames: Record<string, string> = {};
    try {
      const pub = await fetchAllPublicUsers(supabase);
      publicRows = pub.rows as MetaUserRow[];
      Object.assign(avatars, pub.avatarByUid);
      for (const row of publicRows) {
        frames[String(row.uid)] = extractGsaUserMeta(row.social_links).equippedFrame ?? "none";
      }
    } catch {
      // Public avatars and metadata are optional when the directory is unavailable.
    }

    const reactions: Record<
      string,
      { counts: Record<string, number>; mine: string | null }
    > = {};
    for (const [clipId, byUser] of reactionsByClipUser) {
      const counts: Record<string, number> = {};
      let mine: string | null = null;
      for (const [uid, reaction] of byUser) {
        counts[reaction] = (counts[reaction] ?? 0) + 1;
        if (uid === user.id) mine = reaction;
      }
      reactions[clipId] = { counts, mine };
    }

    const comments: Record<string, Array<Record<string, unknown>>> = {};
    const seenCommentKeys = new Set<string>();
    try {
      const { data } = await db
        .from("supports")
        .select(
          "support_id, clip_id, supporter_uid, supporter_name, supporter_gsa_id, supporter_university, creator_uid, week_id, kudos_message, created_at, is_flagged_fake",
        )
        .in("clip_id", ids)
        .order("created_at", { ascending: false })
        .limit(400);

      for (const row of (data ?? []) as Array<Record<string, unknown>>) {
        if (row.is_flagged_fake) continue;
        const clipId = String(row.clip_id ?? "");
        const uid = String(row.supporter_uid ?? "");
        const message = String(row.kudos_message ?? "").trim();
        if (!idSet.has(clipId) || !message) continue;
        const dedupeKey = `${clipId}:${uid}:${message}`;
        if (seenCommentKeys.has(dedupeKey)) continue;
        seenCommentKeys.add(dedupeKey);
        (comments[clipId] ??= []).push({
          ...row,
          supporter_avatar_url: avatars[uid] ?? null,
          supporter_frame: frames[uid] ?? "none",
        });
      }
    } catch {
      // Keep metadata comments available if the supports query fails.
    }

    for (const row of publicRows) {
      const uid = String(row.uid ?? "");
      if (!uid) continue;
      const meta = extractGsaUserMeta(row.social_links);
      for (const comment of meta.peerComments) {
        if (!idSet.has(comment.clip_id)) continue;
        const message = comment.message.trim();
        if (!message) continue;
        const dedupeKey = `${comment.clip_id}:${uid}:${message}`;
        if (seenCommentKeys.has(dedupeKey)) continue;
        seenCommentKeys.add(dedupeKey);
        (comments[comment.clip_id] ??= []).push({
          support_id: comment.id,
          clip_id: comment.clip_id,
          supporter_uid: uid,
          supporter_name: String(row.nickname ?? "Ambassador"),
          supporter_gsa_id: String(row.gsa_id ?? ""),
          supporter_university:
            typeof row.university === "string" ? row.university : null,
          supporter_avatar_url: avatars[uid] ?? null,
          supporter_frame: frames[uid] ?? "none",
          creator_uid: "",
          week_id: "",
          kudos_message: message,
          created_at: comment.created_at,
        });
      }
    }

    for (const clipId of Object.keys(comments)) {
      comments[clipId].sort(
        (a, b) =>
          new Date(String(b.created_at ?? 0)).getTime() -
          new Date(String(a.created_at ?? 0)).getTime(),
      );
      comments[clipId] = comments[clipId].slice(0, 30);
    }

    return NextResponse.json({ ok: true, reactionsOk, reactions, comments });
  } catch {
    return NextResponse.json(empty);
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ ok: false }, { status: 401 });

    const body = (await request.json().catch(() => ({}))) as {
      type?: "reaction" | "comment";
      clipId?: string;
      reaction?: string | null;
      message?: string;
    };
    const clipId = String(body.clipId ?? "").trim();
    if (!UUID_PATTERN.test(clipId)) {
      return NextResponse.json({ ok: false, error: "Invalid clip" }, { status: 400 });
    }

    const db = createAdminClient() ?? supabase;
    const { data: clip, error: clipError } = await db
      .from("clips")
      .select("clip_id, creator_uid, week_id")
      .eq("clip_id", clipId)
      .maybeSingle();
    if (clipError) {
      console.error("[clip-feed] clip lookup failed", { code: clipError.code, message: clipError.message });
      return NextResponse.json({ ok: false, error: "Clip lookup unavailable" }, { status: 503 });
    }
    if (!clip) return NextResponse.json({ ok: false, error: "Clip not found" }, { status: 404 });

    if (body.type === "comment") {
      const message = String(body.message ?? "").trim().slice(0, 280);
      if (message.length < 5) {
        return NextResponse.json({ ok: false, error: "Comment must be at least 5 characters" }, { status: 400 });
      }
      if (clip.creator_uid === user.id) {
        return NextResponse.json({ ok: false, error: "You cannot review your own clip" }, { status: 403 });
      }

      const { data: profile } = await supabase
        .from("users")
        .select("nickname, gsa_id, university, avatar_url, social_links")
        .eq("uid", user.id)
        .maybeSingle();
      if (!profile) return NextResponse.json({ ok: false, error: "Profile not found" }, { status: 404 });

      const now = new Date().toISOString();
      const id = `cm-${crypto.randomUUID()}`;
      const previousMeta = extractGsaUserMeta(profile.social_links);
      const nextMeta: GsaUserMeta = {
        ...previousMeta,
        peerComments: [
          { id, clip_id: clipId, message, created_at: now },
          ...previousMeta.peerComments.filter(
            (comment) => !(comment.clip_id === clipId && comment.message === message),
          ),
        ].slice(0, 80),
      };
      const { error } = await supabase
        .from("users")
        .update({
          social_links: mergeGsaUserMetaIntoSocialLinks(profile.social_links, nextMeta),
          updated_at: now,
        })
        .eq("uid", user.id);
      if (error) return NextResponse.json({ ok: false, error: "Could not save review" }, { status: 500 });

      return NextResponse.json({
        ok: true,
        comment: {
          support_id: id,
          clip_id: clipId,
          supporter_uid: user.id,
          supporter_name: String(profile.nickname ?? user.email?.split("@")[0] ?? "Ambassador"),
          supporter_gsa_id: String(profile.gsa_id ?? ""),
          supporter_university: typeof profile.university === "string" ? profile.university : null,
          supporter_avatar_url: typeof profile.avatar_url === "string" ? profile.avatar_url : null,
          supporter_frame: previousMeta.equippedFrame ?? "none",
          creator_uid: String(clip.creator_uid ?? ""),
          week_id: String(clip.week_id ?? ""),
          kudos_message: message,
          created_at: now,
        },
      });
    }

    const reaction = body.reaction ?? null;
    if (reaction !== null && !REACTIONS.includes(reaction as (typeof REACTIONS)[number])) {
      return NextResponse.json({ ok: false, error: "Invalid reaction" }, { status: 400 });
    }

    const { data: points, error } = await supabase.rpc("save_reward_reaction_for_user", {
      p_clip_id: clipId, p_reaction: reaction,
    });
    if (error) {
      console.error("[clip-feed] reaction save failed", { code: error.code, message: error.message });
      return NextResponse.json({ ok: false, error: "Reaction save unavailable" }, { status: 503 });
    }
    return NextResponse.json({ ok: true, pointsAwarded: Number(points) || 0 });
  } catch (error) {
    console.error("[clip-feed] POST failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ ok: false });
  }
}
