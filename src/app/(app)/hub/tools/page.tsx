import { redirect } from "next/navigation";
import { HubToolsPage, type HubToolsSection, type WaveFilter } from "@/components/hub/HubToolsPage";
import type { UniversityStanding } from "@/components/hub/BuzzerHiveBar";
import { createClient } from "@/lib/supabase/server";
import { CURRENT_CAMPAIGN_WEEK, getBangkokWeekId } from "@/lib/buzz";
import { computeUnifiedScoringSnapshot } from "@/lib/scoring";
import { hydrateClipShadowMeta } from "@/lib/shadow-codec";
import type { ClipItem, UniversityRankingEntry, WaveClipItem, WaveNumber } from "@/types/buzz";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

function getSection(value: string | string[] | undefined): HubToolsSection {
  return value === "queue" || value === "account" ? value : "today";
}

function getWaveFilter(value: string | string[] | undefined): WaveFilter {
  const parsed = Number(Array.isArray(value) ? value[0] : value);
  return parsed === 1 || parsed === 2 || parsed === 3 || parsed === 4
    ? parsed
    : "all";
}

function getWaveNumber(buzzCount: number): WaveNumber {
  return buzzCount >= 30 ? 4 : buzzCount >= 15 ? 3 : buzzCount >= 5 ? 2 : 1;
}

function normalizeClip(row: Record<string, unknown>): ClipItem {
  const rawWeekId = String(row.week_id ?? getBangkokWeekId());
  const backlogWeek = rawWeekId.startsWith("BACKLOG-W")
    ? Number.parseInt(rawWeekId.replace("BACKLOG-W", ""), 10)
    : Number.NaN;
  const missionWeek = Number.isFinite(Number(row.mission_week))
    ? Number(row.mission_week)
    : Number.isFinite(backlogWeek)
      ? backlogWeek
      : CURRENT_CAMPAIGN_WEEK;

  return hydrateClipShadowMeta({
    ...(row as unknown as ClipItem),
    mission_week: missionWeek,
    buzz_count: Number(row.buzz_count ?? 0),
    help_prompt: typeof row.help_prompt === "string" ? row.help_prompt : "",
  });
}

export default async function HubToolsRoute({ searchParams }: PageProps) {
  const params = await searchParams;
  const initialSection = getSection(params.section);
  const selectedWave = getWaveFilter(params.wave);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  let clips: ClipItem[] = [];
  let supportedIds = new Set<string>();
  let totalBuzzes = 0;
  let universityStanding: UniversityStanding | null = null;
  let topUniversities: UniversityRankingEntry[] = [];
  let dailyKing = null as Awaited<ReturnType<typeof computeUnifiedScoringSnapshot>>["dailyKing"];
  let topUniversityName: string | null = null;
  let helperScoreByUid: Record<string, number> = {};

  try {
    const [clipsRes, supportsRes, snapshot] = await Promise.all([
      supabase.from("clips").select("*").order("created_at", { ascending: false }).limit(80),
      supabase.from("supports").select("clip_id").eq("supporter_uid", user.id),
      computeUnifiedScoringSnapshot(supabase, user.id),
    ]);

    clips = ((clipsRes.error ? [] : clipsRes.data) ?? []).map((row) => {
      const normalized = normalizeClip(row as Record<string, unknown>);
      return {
        ...normalized,
        creator_avatar_url: normalized.is_shadow_boost
          ? null
          : (snapshot.userAvatarByUid[normalized.creator_uid] ??
            normalized.creator_avatar_url ??
            null),
        creator_frame: normalized.is_shadow_boost
          ? null
          : (snapshot.userFrameByUid[normalized.creator_uid] ?? null),
      };
    });
    supportedIds = new Set(
      ((supportsRes.error ? [] : supportsRes.data) ?? []).map((row) =>
        String((row as { clip_id?: unknown }).clip_id ?? ""),
      ),
    );
    totalBuzzes = snapshot.totalSupportsAllTime;
    topUniversities = snapshot.topUniversities;
    dailyKing = snapshot.dailyKing;
    topUniversityName = snapshot.topUniversityName;
    helperScoreByUid = snapshot.userPointsByUid;

    const myUniversity = topUniversities.find((row) => row.is_my_university);
    universityStanding = myUniversity
      ? {
          rank: myUniversity.rank,
          university: myUniversity.university,
          weekly_buzz_more: myUniversity.weekly_buzz_more,
          total_universities: topUniversities.length,
        }
      : null;
  } catch {
    // Keep the activity page useful with safe empty-state data if a query fails.
  }

  const waveClips: WaveClipItem[] = clips.map((clip) => ({
    ...clip,
    wave_number: getWaveNumber(clip.buzz_count),
    is_supported_by_me: supportedIds.has(clip.clip_id),
    is_own_clip: clip.creator_uid === user.id,
  }));

  const topUniLower = (topUniversityName ?? "").trim().toLowerCase();
  const queuePreview = clips
    .filter((clip) => clip.creator_uid !== user.id && !supportedIds.has(clip.clip_id))
    .sort((a, b) => {
      const aBounty = a.buzz_count <= 2 ? 0 : 1;
      const bBounty = b.buzz_count <= 2 ? 0 : 1;
      if (aBounty !== bBounty) return aBounty - bBounty;

      const aWaveOne = a.buzz_count < 5 ? 0 : 1;
      const bWaveOne = b.buzz_count < 5 ? 0 : 1;
      if (aWaveOne !== bWaveOne) return aWaveOne - bWaveOne;

      if (aWaveOne === 0 && bWaveOne === 0) {
        const timeDiff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        if (timeDiff !== 0) return timeDiff;
      }

      const aTopUni = topUniLower && a.creator_university.trim().toLowerCase() === topUniLower ? 0 : 1;
      const bTopUni = topUniLower && b.creator_university.trim().toLowerCase() === topUniLower ? 0 : 1;
      if (aTopUni !== bTopUni) return aTopUni - bTopUni;

      const aHelper = helperScoreByUid[a.creator_uid] ?? 0;
      const bHelper = helperScoreByUid[b.creator_uid] ?? 0;
      if (aHelper !== bHelper) return bHelper - aHelper;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  return (
    <HubToolsPage
      key={`${initialSection}:${selectedWave}`}
      initialSection={initialSection}
      totalBuzzes={totalBuzzes}
      universityStanding={universityStanding}
      topUniversities={topUniversities}
      dailyKing={dailyKing}
      waveClips={waveClips}
      queuePreview={queuePreview}
      selectedWave={selectedWave}
    />
  );
}
