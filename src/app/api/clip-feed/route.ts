import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPublicUsers } from "@/lib/public-users";

const REACTIONS = ["happy", "love", "support", "fire", "honey"];

/** Public peer comments + Bee reactions for a batch of clips. Never 500s. */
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
    const db = createAdminClient() ?? supabase;

    const reactions: Record<string, { counts: Record<string, number>; mine: string | null }> = {};
    let reactionsOk = true;
    try {
      const { data, error } = await db
        .from("clip_reactions")
        .select("clip_id, uid, reaction")
        .in("clip_id", ids);
      if (error) reactionsOk = false;
      for (const r of (data ?? []) as Array<{ clip_id: string; uid: string; reaction: string }>) {
        const e = (reactions[r.clip_id] ??= { counts: {}, mine: null });
        e.counts[r.reaction] = (e.counts[r.reaction] ?? 0) + 1;
        if (r.uid === user.id) e.mine = r.reaction;
      }
    } catch {
      reactionsOk = false;
    }

    const comments: Record<string, unknown[]> = {};
    try {
      const { data } = await db
        .from("supports")
        .select(
          "support_id, clip_id, supporter_uid, supporter_name, supporter_gsa_id, supporter_university, creator_uid, week_id, kudos_message, created_at, is_flagged_fake",
        )
        .in("clip_id", ids)
        .order("created_at", { ascending: false })
        .limit(300);
      const rows = ((data ?? []) as Array<Record<string, unknown>>).filter(
        (r) => !r.is_flagged_fake && String(r.kudos_message ?? "").trim().length > 0,
      );
      let avatars: Record<string, string | null> = {};
      try {
        const pub = await fetchAllPublicUsers(supabase);
        avatars = Object.fromEntries(
          pub.rows.map((u) => [String(u.uid), typeof u.avatar_url === "string" ? u.avatar_url : null]),
        );
      } catch {
        // avatars optional
      }
      for (const r of rows) {
        const list = (comments[String(r.clip_id)] ??= []);
        if (list.length < 20)
          list.push({ ...r, supporter_avatar_url: avatars[String(r.supporter_uid)] ?? null });
      }
    } catch {
      // ignore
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
      clipId?: string;
      reaction?: string | null;
    };
    const clipId = String(body.clipId ?? "");
    if (!clipId) return NextResponse.json({ ok: false });
    const db = createAdminClient() ?? supabase;

    if (!body.reaction) {
      const { error } = await db.from("clip_reactions").delete().eq("clip_id", clipId).eq("uid", user.id);
      return NextResponse.json({ ok: !error, firstTime: false });
    }
    if (!REACTIONS.includes(body.reaction)) return NextResponse.json({ ok: false });
    const { data: prev } = await db
      .from("clip_reactions")
      .select("reaction")
      .eq("clip_id", clipId)
      .eq("uid", user.id)
      .maybeSingle();
    const { error } = await db
      .from("clip_reactions")
      .upsert({ clip_id: clipId, uid: user.id, reaction: body.reaction });
    return NextResponse.json({ ok: !error, firstTime: !prev });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
