import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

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
    if (error || !data || typeof data !== "object") {
      return NextResponse.json(
        { error: error?.message ?? "Watch session unavailable" },
        { status: error ? 409 : 503, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    return NextResponse.json(data, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Watch session unavailable" },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
