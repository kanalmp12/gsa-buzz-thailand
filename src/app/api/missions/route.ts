import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  CURRENT_CAMPAIGN_WEEK,
  MAX_HELP_PROMPT_LENGTH,
  isValidVideoUrl,
} from "@/lib/buzz";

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
    video_urls?: string[];
    video_url?: string;
    mission_number?: number;
    mission_week?: number;
    help_prompt?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const rawUrls = Array.isArray(body.video_urls)
    ? body.video_urls
    : body.video_url
      ? [body.video_url]
      : [];
  const cleanUrls = rawUrls.map((u) => String(u ?? "").trim()).filter(Boolean);

  const missionNumber = Number(body.mission_number ?? 1);
  const missionWeek = Number(body.mission_week ?? CURRENT_CAMPAIGN_WEEK);
  const helpPrompt = String(body.help_prompt ?? "").trim();

  if (cleanUrls.length === 0 || cleanUrls.length > 4) {
    return NextResponse.json(
      { ok: false, error: "Provide between 1 and 4 valid video URLs" },
      { status: 400 },
    );
  }
  if (cleanUrls.some((u) => !isValidVideoUrl(u))) {
    return NextResponse.json(
      { ok: false, error: "All video URLs must start with https://" },
      { status: 400 },
    );
  }
  if (![1, 2, 3].includes(missionNumber)) {
    return NextResponse.json(
      { ok: false, error: "mission_number must be 1, 2, or 3" },
      { status: 400 },
    );
  }
  if (!Number.isInteger(missionWeek) || missionWeek < 1) {
    return NextResponse.json(
      { ok: false, error: "Invalid mission_week" },
      { status: 400 },
    );
  }
  if (helpPrompt.length > MAX_HELP_PROMPT_LENGTH) {
    return NextResponse.json(
      {
        ok: false,
        error: `help_prompt must be ${MAX_HELP_PROMPT_LENGTH} characters or fewer`,
      },
      { status: 400 },
    );
  }

  let rpcRes = await supabase.rpc("submit_clip_multi", {
    p_video_urls: cleanUrls,
    p_mission_number: missionNumber,
    p_help_prompt: helpPrompt,
    p_mission_week: missionWeek,
  });

  if (
    rpcRes.error &&
    (rpcRes.error.code === "PGRST202" ||
      rpcRes.error.message.includes("Could not find the function"))
  ) {
    rpcRes = await supabase.rpc("submit_clip_multi", {
      p_video_urls: cleanUrls,
      p_mission_number: missionNumber,
      p_help_prompt: helpPrompt,
    });
  }

  if (
    rpcRes.error &&
    (rpcRes.error.code === "PGRST202" ||
      rpcRes.error.message.includes("Could not find the function"))
  ) {
    rpcRes = await supabase.rpc("submit_clip_multi", {
      p_video_urls: cleanUrls,
      p_mission_number: missionNumber,
    });
  }

  if (rpcRes.error) {
    return NextResponse.json(
      { ok: false, error: rpcRes.error.message },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, data: rpcRes.data }, { status: 201 });
}
