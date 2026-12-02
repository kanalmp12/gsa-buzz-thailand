import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CURRENT_CAMPAIGN_WEEK } from "@/lib/buzz";

const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function isLegacyGsaOnlyWatchError(message: string | undefined): boolean {
  const msg = (message ?? "").toLowerCase();
  return (
    msg.includes("complete your gsa onboarding profile") ||
    msg.includes("onboarding profile first")
  );
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await request.json().catch(() => null) as {
      clip_id?: unknown;
      source?: unknown;
    } | null;
    const clipId = typeof body?.clip_id === "string" ? body.clip_id.trim() : "";
    const source = body?.source === "DIRECTORY" ? "DIRECTORY" : "QUEUE";
    if (!uuidPattern.test(clipId)) {
      return NextResponse.json({ error: "A valid clip_id is required" }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("start_buzz_watch_session", {
      p_clip_id: clipId,
      p_source: source,
    });

    if (!error && data && typeof data === "object") {
      return NextResponse.json(data, {
        headers: { "Cache-Control": "private, no-store" },
      });
    }

    // Zero-migration fallback for Completed Campus Supporters (gsa_id IS NULL, verified uni + nickname)
    // still creating a genuine server-owned row in public.buzz_watch_sessions.
    if (error && isLegacyGsaOnlyWatchError(error.message)) {
      const admin = createAdminClient();
      if (admin) {
        const [userRes, clipRes, dupRes] = await Promise.all([
          admin
            .from("users")
            .select("uid, gsa_id, nickname, university")
            .eq("uid", user.id)
            .maybeSingle(),
          admin
            .from("clips")
            .select("clip_id, creator_uid, mission_week")
            .eq("clip_id", clipId)
            .maybeSingle(),
          admin
            .from("supports")
            .select("support_id")
            .eq("clip_id", clipId)
            .eq("supporter_uid", user.id)
            .maybeSingle(),
        ]);

        const uRow = userRes.data as {
          nickname?: string | null;
          university?: string | null;
        } | null;
        const cRow = clipRes.data as {
          clip_id?: string;
          creator_uid?: string;
          mission_week?: number | null;
        } | null;

        const hasProfile =
          Boolean(uRow?.nickname?.trim()) && Boolean(uRow?.university?.trim());
        if (!hasProfile) {
          return NextResponse.json(
            { error: "กรุณาเลือกมหาวิทยาลัยและตั้งชื่อเล่นก่อนรับชมคลิป" },
            { status: 409, headers: { "Cache-Control": "private, no-store" } },
          );
        }
        if (
          !cRow ||
          cRow.creator_uid === user.id ||
          (typeof cRow.mission_week === "number" &&
            cRow.mission_week > CURRENT_CAMPAIGN_WEEK)
        ) {
          return NextResponse.json(
            { error: "Clip is unavailable for support" },
            { status: 409, headers: { "Cache-Control": "private, no-store" } },
          );
        }
        if (dupRes.data?.support_id) {
          return NextResponse.json(
            { error: "You have already supported this clip" },
            { status: 409, headers: { "Cache-Control": "private, no-store" } },
          );
        }

        const nowIso = new Date().toISOString();
        await admin
          .from("buzz_watch_sessions")
          .update({ consumed_at: nowIso })
          .eq("uid", user.id)
          .eq("clip_id", clipId)
          .is("consumed_at", null)
          .lte("expires_at", nowIso);

        const { data: existingSession } = await admin
          .from("buzz_watch_sessions")
          .select("session_id, started_at, expires_at")
          .eq("uid", user.id)
          .eq("clip_id", clipId)
          .is("consumed_at", null)
          .order("started_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (existingSession?.session_id) {
          return NextResponse.json(existingSession, {
            headers: { "Cache-Control": "private, no-store" },
          });
        }

        const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
        const { data: created, error: insertErr } = await admin
          .from("buzz_watch_sessions")
          .insert({
            uid: user.id,
            clip_id: clipId,
            source,
            started_at: nowIso,
            expires_at: expiresAt,
          })
          .select("session_id, started_at, expires_at")
          .single();

        if (!insertErr && created) {
          return NextResponse.json(created, {
            headers: { "Cache-Control": "private, no-store" },
          });
        }
      }
    }

    return NextResponse.json(
      { error: error?.message ?? "Watch session unavailable" },
      { status: error ? 409 : 503, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Watch session unavailable" },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
