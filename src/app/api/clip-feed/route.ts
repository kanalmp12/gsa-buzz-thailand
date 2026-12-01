import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPublicUsers } from "@/lib/public-users";
import {
  extractGsaUserMeta,
  mergeGsaUserMetaIntoSocialLinks,
} from "@/lib/gsa-meta";

const REACTIONS = ["happy", "love", "support", "fire", "honey"];

/**
 * Public peer comments + 5 Bee reactions for a batch of clips.
 * Reads from `clip_reactions` / `supports` AND merges zero-migration `_gsa_meta`
 * fallback from `public.users.social_links` so comments & reactions sync across
 * ALL users and ALL devices even before SQL migrations are manually applied.
 */
export async function GET(request: Request) {
  const empty = { ok: true, reactions: {}, comments: {} };
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ ...empty, ok: false }, { status: 401 });

    const ids = (new URL(request.url).searchParams.get("clipIds") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 40);
    if (ids.length === 0) return NextResponse.json(empty);
    const idSet = new Set(ids);
    const db = createAdminClient() ?? supabase;

    // Fetch all public users once (gives us avatars + frames + zero-migration reactions & peer comments)
    let pubRows: Array<Record<string, unknown>> = [];
    const avatars: Record<string, string | null> = {};
    const frames: Record<string, string> = {};
    try {
      const pub = await fetchAllPublicUsers(supabase);
      pubRows = pub.rows;
      for (const u of pub.rows) {
        const uid = String(u.uid);
        avatars[uid] = typeof u.avatar_url === "string" ? u.avatar_url : null;
        frames[uid] = extractGsaUserMeta(u.social_links).equippedFrame ?? "none";
      }
    } catch {
      // optional
    }

    // Track per-clip reactions deduplicated by supporter uid
    const reactionsByClipUser = new Map<string, Map<string, string>>();
    let reactionsOk = true;
    try {
      const { data, error } = await db
        .from("clip_reactions")
        .select("clip_id, uid, reaction")
        .in("clip_id", ids);
      if (error) reactionsOk = false;
      for (const r of (data ?? []) as Array<{
        clip_id: string;
        uid: string;
        reaction: string;
      }>) {
        if (!REACTIONS.includes(r.reaction)) continue;
        let byUser = reactionsByClipUser.get(r.clip_id);
        if (!byUser) {
          byUser = new Map();
          reactionsByClipUser.set(r.clip_id, byUser);
        }
        byUser.set(r.uid, r.reaction);
      }
    } catch {
      reactionsOk = false;
    }

    // Merge zero-migration reactions from `_gsa_meta`
    for (const u of pubRows) {
      const uid = String(u.uid ?? "");
      if (!uid) continue;
      const meta = extractGsaUserMeta(u.social_links);
      for (const [cid, rx] of Object.entries(meta.reactions)) {
        if (!idSet.has(cid) || !REACTIONS.includes(rx)) continue;
        let byUser = reactionsByClipUser.get(cid);
        if (!byUser) {
          byUser = new Map();
          reactionsByClipUser.set(cid, byUser);
        }
        if (!byUser.has(uid)) {
          byUser.set(uid, rx);
        }
      }
    }

    const reactions: Record<
      string,
      { counts: Record<string, number>; mine: string | null }
    > = {};
    for (const [cid, byUser] of reactionsByClipUser.entries()) {
      const counts: Record<string, number> = {};
      let mine: string | null = null;
      for (const [uid, rx] of byUser.entries()) {
        counts[rx] = (counts[rx] ?? 0) + 1;
        if (uid === user.id) mine = rx;
      }
      reactions[cid] = { counts, mine };
    }

    // Collect comments from `public.supports` + zero-migration `_gsa_meta.peerComments`
    const comments: Record<string, Array<Record<string, unknown>>> = {};
    const seenCommentKeys = new Set<string>();

    try {
      const { data } = await db
        .from("supports")
        .select(
          "support_id, clip_id, supporter_uid, supporter_name, supporter_gsa_id, supporter_university, creator_uid, week_id, kudos_message, created_at, is_flagged_fake, reward_type, honey_awarded",
        )
        .in("clip_id", ids)
        .order("created_at", { ascending: false })
        .limit(300);

      const rows = ((data ?? []) as Array<Record<string, unknown>>).filter(
        (r) => !r.is_flagged_fake && String(r.kudos_message ?? "").trim().length > 0,
      );
      for (const r of rows) {
        const cid = String(r.clip_id);
        const uid = String(r.supporter_uid);
        const msg = String(r.kudos_message ?? "").trim();
        const dedupeKey = `${cid}:${uid}:${msg}`;
        if (seenCommentKeys.has(dedupeKey)) continue;
        seenCommentKeys.add(dedupeKey);
        const list = (comments[cid] ??= []);
        list.push({
          ...r,
          supporter_avatar_url: avatars[uid] ?? null,
          supporter_frame: frames[uid] ?? "none",
        });
      }
    } catch {
      // ignore
    }

    // Merge zero-migration peer comments from `_gsa_meta`
    for (const u of pubRows) {
      const uid = String(u.uid ?? "");
      if (!uid) continue;
      const meta = extractGsaUserMeta(u.social_links);
      for (const c of meta.peerComments) {
        if (!idSet.has(c.clip_id)) continue;
        const msg = c.message.trim();
        if (!msg) continue;
        const dedupeKey = `${c.clip_id}:${uid}:${msg}`;
        if (seenCommentKeys.has(dedupeKey)) continue;
        seenCommentKeys.add(dedupeKey);
        const list = (comments[c.clip_id] ??= []);
        list.push({
          support_id: c.id,
          clip_id: c.clip_id,
          supporter_uid: uid,
          supporter_name: String(u.nickname ?? "Ambassador"),
          supporter_gsa_id: String(u.gsa_id ?? ""),
          supporter_university:
            typeof u.university === "string" ? u.university : null,
          supporter_avatar_url: avatars[uid] ?? null,
          supporter_frame: frames[uid] ?? "none",
          creator_uid: "",
          week_id: "",
          kudos_message: msg,
          created_at: c.created_at,
        });
      }
    }

    // Sort newest first & cap cleanly at 30 per clip
    for (const cid of Object.keys(comments)) {
      comments[cid].sort(
        (a, b) =>
          new Date(String(b.created_at ?? 0)).getTime() -
          new Date(String(a.created_at ?? 0)).getTime(),
      );
      comments[cid] = comments[cid].slice(0, 30);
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
    if (!clipId) return NextResponse.json({ ok: false });

    const db = createAdminClient() ?? supabase;

    // Peer comment submission (unlimited clips, synced across all devices!)
    if (body.type === "comment") {
      const msg = String(body.message ?? "").trim().slice(0, 280);
      if (msg.length < 2) {
        return NextResponse.json({ ok: false, error: "Comment too short" });
      }

      const { data: userRow } = await supabase
        .from("users")
        .select("nickname, gsa_id, university, avatar_url, social_links")
        .eq("uid", user.id)
        .maybeSingle();

      const currentMeta = extractGsaUserMeta(userRow?.social_links);
      const commentId = `cm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const createdAt = new Date().toISOString();

      const nextComments = [
        { id: commentId, clip_id: clipId, message: msg, created_at: createdAt },
        ...currentMeta.peerComments.filter(
          (c) => !(c.clip_id === clipId && c.message.trim() === msg),
        ),
      ].slice(0, 80);

      const nextSocialLinks = mergeGsaUserMetaIntoSocialLinks(
        userRow?.social_links,
        {
          ...currentMeta,
          peerComments: nextComments,
        },
      );

      const { error: upErr } = await supabase
        .from("users")
        .update({
          social_links: nextSocialLinks,
          updated_at: createdAt,
        })
        .eq("uid", user.id);

      return NextResponse.json({
        ok: !upErr,
        comment: {
          support_id: commentId,
          clip_id: clipId,
          supporter_uid: user.id,
          supporter_name: String(
            userRow?.nickname ?? user.email?.split("@")[0] ?? "Ambassador",
          ),
          supporter_gsa_id: String(userRow?.gsa_id ?? ""),
          supporter_university:
            typeof userRow?.university === "string" ? userRow.university : null,
          supporter_avatar_url:
            typeof userRow?.avatar_url === "string" ? userRow.avatar_url : null,
          creator_uid: "",
          week_id: "",
          kudos_message: msg,
          created_at: createdAt,
        },
      });
    }

    // Bee Reaction toggle (persisted to clip_reactions table + zero-migration _gsa_meta)
    const reaction = body.reaction ?? null;
    if (reaction !== null && !REACTIONS.includes(reaction)) {
      return NextResponse.json({ ok: false });
    }

    let firstTime = false;
    let saved = false;

    try {
      if (!reaction) {
        const { error } = await db
          .from("clip_reactions")
          .delete()
          .eq("clip_id", clipId)
          .eq("uid", user.id);
        if (!error) saved = true;
      } else {
        const { data: prev } = await db
          .from("clip_reactions")
          .select("reaction")
          .eq("clip_id", clipId)
          .eq("uid", user.id)
          .maybeSingle();
        firstTime = !prev;
        const { error } = await db
          .from("clip_reactions")
          .upsert({ clip_id: clipId, uid: user.id, reaction });
        if (!error) saved = true;
      }
    } catch {
      // fall through to zero-migration mirror
    }

    // Always mirror into writable `public.users.social_links._gsa_meta.reactions`
    try {
      const { data: userRow } = await supabase
        .from("users")
        .select("social_links")
        .eq("uid", user.id)
        .maybeSingle();

      const currentMeta = extractGsaUserMeta(userRow?.social_links);
      if (reaction && !currentMeta.reactions[clipId]) {
        firstTime = true;
      }
      const nextReactions = { ...currentMeta.reactions };
      if (reaction) {
        nextReactions[clipId] = reaction;
      } else {
        delete nextReactions[clipId];
      }
      const nextSocialLinks = mergeGsaUserMetaIntoSocialLinks(
        userRow?.social_links,
        {
          ...currentMeta,
          reactions: nextReactions,
        },
      );
      const { error } = await supabase
        .from("users")
        .update({
          social_links: nextSocialLinks,
          updated_at: new Date().toISOString(),
        })
        .eq("uid", user.id);
      if (!error) saved = true;
    } catch {
      // ignore
    }

    return NextResponse.json({ ok: saved, firstTime });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
