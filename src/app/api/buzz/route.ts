import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MIN_WATCH_DURATION_SEC } from "@/lib/buzz";

export async function POST(request: Request) {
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

  let body: {
    clip_id?: string;
    mission_id?: string;
    kudos_message?: string;
    comment_mirror?: string;
    watch_duration_sec?: number;
    source?: "QUEUE" | "DIRECTORY";
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const clipId = String(body.clip_id ?? body.mission_id ?? "").trim();
  const message = String(body.kudos_message ?? body.comment_mirror ?? "").trim();
  const watchDurationSec = Math.floor(Number(body.watch_duration_sec ?? 0));
  const source = body.source === "DIRECTORY" ? "DIRECTORY" : "QUEUE";

  if (!clipId) {
    return NextResponse.json(
      { ok: false, error: "clip_id is required" },
      { status: 400 },
    );
  }
  if (watchDurationSec < MIN_WATCH_DURATION_SEC) {
    return NextResponse.json(
      {
        ok: false,
        error: `Watch time incomplete: minimum ${MIN_WATCH_DURATION_SEC}s required`,
      },
      { status: 400 },
    );
  }
  if (message.length < 5 || message.length > 280) {
    return NextResponse.json(
      { ok: false, error: "Comment must be between 5 and 280 characters" },
      { status: 400 },
    );
  }

  let rpcRes = await supabase.rpc("confirm_buzz", {
    p_clip_id: clipId,
    p_kudos_message: message,
    p_watch_duration_sec: watchDurationSec,
    p_source: source,
  });

  if (
    rpcRes.error &&
    (rpcRes.error.code === "PGRST202" ||
      rpcRes.error.message.includes("Could not find the function"))
  ) {
    rpcRes = await supabase.rpc("confirm_buzz", {
      p_clip_id: clipId,
      p_kudos_message: message,
    });
  }

  if (rpcRes.error) {
    return NextResponse.json(
      { ok: false, error: rpcRes.error.message },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, data: rpcRes.data });
}
