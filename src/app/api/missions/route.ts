import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  CURRENT_CAMPAIGN_WEEK,
  GSA_ID_REGEX,
  MAX_HELP_PROMPT_LENGTH,
  detectPlatform,
  getBangkokWeekId,
  isValidVideoUrl,
  normalizeGsaId,
} from "@/lib/buzz";

function isSchemaFallbackError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = err.code ?? "";
  const msg = err.message ?? "";
  return (
    code === "PGRST202" ||
    code === "42703" ||
    code === "42P01" ||
    msg.includes("Could not find the function") ||
    msg.includes("does not exist")
  );
}

export async function POST(request: Request) {
  try {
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

    // Strict role guard: only Verified GSA Batch 2 Ambassadors may submit mission clips
    const { data: roleRow } = await supabase
      .from("users")
      .select("gsa_id")
      .eq("uid", user.id)
      .maybeSingle();
    const cleanGsaId = normalizeGsaId(String(roleRow?.gsa_id ?? ""));
    if (!GSA_ID_REGEX.test(cleanGsaId)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "โหมดกองเชียร์มหาลัยไม่สามารถส่งคลิปได้ — ปั๊มใจดันจังหวัด (+5 แต้ม/คลิป) หรือยืนยันรหัส GSA Batch 2 ในหน้าโปรไฟล์",
        },
        { status: 403 },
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

    // 1) Try full RPC chain (migration 005 -> 004 -> 002 -> 001)
    let rpcRes = await supabase.rpc("submit_clip_multi", {
      p_video_urls: cleanUrls,
      p_mission_number: missionNumber,
      p_help_prompt: helpPrompt,
      p_mission_week: missionWeek,
    });

    if (isSchemaFallbackError(rpcRes.error)) {
      rpcRes = await supabase.rpc("submit_clip_multi", {
        p_video_urls: cleanUrls,
        p_mission_number: missionNumber,
        p_help_prompt: helpPrompt,
      });
    }

    if (isSchemaFallbackError(rpcRes.error)) {
      rpcRes = await supabase.rpc("submit_clip_multi", {
        p_video_urls: cleanUrls,
        p_mission_number: missionNumber,
      });
    }

    if (isSchemaFallbackError(rpcRes.error)) {
      rpcRes = await supabase.rpc("submit_clip", {
        p_video_url: cleanUrls[0],
        p_mission_number: missionNumber,
      });
    }

    // 2) Final legacy base-column INSERT fallback if RPCs failed due to missing schema or backlog unique constraint
    if (
      isSchemaFallbackError(rpcRes.error) ||
      (missionWeek < CURRENT_CAMPAIGN_WEEK && rpcRes.error)
    ) {
      const userRes = await supabase
        .from("users")
        .select("*")
        .eq("uid", user.id)
        .maybeSingle();
      const profileRow = (userRes.data ?? {}) as Record<string, unknown>;
      const primaryUrl = cleanUrls[0];
      const normalizedUrl = primaryUrl.toLowerCase().replace(/\/+$/, "");
      const weekId =
        missionWeek < CURRENT_CAMPAIGN_WEEK
          ? `BACKLOG-W${missionWeek}`
          : getBangkokWeekId();

      const insertRes = await supabase
        .from("clips")
        .insert({
          creator_uid: user.id,
          creator_name: String(
            profileRow.nickname ?? user.email?.split("@")[0] ?? "Ambassador",
          ),
          creator_gsa_id: String(profileRow.gsa_id ?? "GSATHB0000"),
          creator_university: String(profileRow.university ?? "GSA Thailand"),
          week_id: weekId,
          mission_number: missionNumber,
          platform: detectPlatform(primaryUrl),
          video_url: primaryUrl,
          normalized_url: normalizedUrl,
          buzz_count: 0,
        })
        .select("*")
        .single();

      if (!insertRes.error && insertRes.data) {
        return NextResponse.json(
          {
            ok: true,
            fallback: true,
            data: {
              ...insertRes.data,
              help_prompt: helpPrompt,
              mission_week: missionWeek,
            },
          },
          { status: 201 },
        );
      }
    }

    if (rpcRes.error) {
      return NextResponse.json(
        { ok: false, error: rpcRes.error.message },
        { status: 400 },
      );
    }

    return NextResponse.json({ ok: true, data: rpcRes.data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        error: err instanceof Error ? err.message : "Database temporarily syncing",
      },
      { status: 200 },
    );
  }
}
