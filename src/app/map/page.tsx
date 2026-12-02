import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeUnifiedScoringSnapshot } from "@/lib/scoring";
import {
  findUniversityEntry,
  getCanonicalUniversityLabel,
} from "@/lib/universities";
import { extractGsaUserMeta } from "@/lib/gsa-meta";
import { getUniversityTerritoryId } from "@/lib/territory-map";
import {
  PublicMapClient,
  type PublicClipPreview,
} from "@/components/map/PublicMapClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live 77-Province Campus Map — GSA Buzz Thailand",
  description:
    "แผนที่ยึดครอง 77 จังหวัดประเทศไทย & 6 ฐานทัพต่างแดน — เข้ามาเป็นกองเชียร์กู้ศักดิ์ศรีมหาลัยของคุณได้ทันที (ไม่ต้องเป็น GSA ก็ร่วมช่วยปั๊มใจได้!)",
};

export default async function PublicTerritoryMapPage({
  searchParams,
}: {
  searchParams: Promise<{ uni?: string; province?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const admin = createAdminClient();

  let currentUserId: string | null = null;
  try {
    const { data } = await supabase.auth.getUser();
    currentUserId = data.user?.id ?? null;
  } catch {
    currentUserId = null;
  }

  const db = admin ?? supabase;
  const [snapshot, clipsRows, signedInUserRow] = await Promise.all([
    computeUnifiedScoringSnapshot(supabase, currentUserId),
    (async () => {
      try {
        const { data } = await db
          .from("clips")
          .select(
            "clip_id, creator_name, creator_university, platform, video_url, buzz_count",
          )
          .order("created_at", { ascending: false })
          .limit(12);
        return (data ?? []) as Array<Record<string, unknown>>;
      } catch {
        return [] as Array<Record<string, unknown>>;
      }
    })(),
    (async () => {
      if (!currentUserId) return null;
      try {
        const { data } = await db
          .from("users")
          .select("university, social_links")
          .eq("uid", currentUserId)
          .maybeSingle();
        return data as { university?: string | null; social_links?: unknown } | null;
      } catch {
        return null;
      }
    })(),
  ]);

  const rawUniParam = (params?.uni ?? "").trim();
  const rawProvParam = (params?.province ?? "").trim().toUpperCase();
  const matchedUni = rawUniParam ? findUniversityEntry(rawUniParam) : null;
  const targetUniLabel = matchedUni
    ? getCanonicalUniversityLabel(matchedUni, "th")
    : null;
  const targetUniAbbr = matchedUni?.abbrEn ?? null;
  const derivedTerritoryId =
    rawProvParam || (matchedUni ? getUniversityTerritoryId(matchedUni) : null);

  const myUniversity = signedInUserRow?.university?.trim() || null;
  const myEarnedPower = currentUserId
    ? Math.max(0, Math.round(snapshot.userPointsByUid[currentUserId] ?? 0))
    : 0;
  const initialMyPoured = signedInUserRow
    ? Math.max(0, extractGsaUserMeta(signedInUserRow.social_links).territoryPowerPoured ?? 0)
    : 0;

  const sampleClips: PublicClipPreview[] = clipsRows
    .filter((c) => typeof c.video_url === "string" && c.video_url.startsWith("http"))
    .sort((a, b) => {
      // Prioritize clips from the requested university when `?uni=` is present
      if (matchedUni) {
        const aMatch =
          findUniversityEntry(String(a.creator_university ?? ""))?.abbrEn ===
          matchedUni.abbrEn
            ? 1
            : 0;
        const bMatch =
          findUniversityEntry(String(b.creator_university ?? ""))?.abbrEn ===
          matchedUni.abbrEn
            ? 1
            : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
      }
      return Number(a.buzz_count ?? 0) - Number(b.buzz_count ?? 0);
    })
    .slice(0, 4)
    .map((c) => ({
      clip_id: String(c.clip_id ?? ""),
      creator_name: String(c.creator_name ?? "Ambassador"),
      creator_university: String(c.creator_university ?? "GSA Thailand"),
      platform: String(c.platform ?? "OTHER"),
      video_url: String(c.video_url ?? ""),
      buzz_count: Number(c.buzz_count ?? 0),
    }));

  return (
    <PublicMapClient
      territoryMap={snapshot.territoryMap}
      topUniversities={snapshot.topUniversities}
      sampleClips={sampleClips}
      initialSelectedId={derivedTerritoryId}
      targetUniLabel={targetUniLabel}
      targetUniAbbr={targetUniAbbr}
      isSignedIn={Boolean(currentUserId)}
      myUniversity={myUniversity}
      myEarnedPower={myEarnedPower}
      initialMyPoured={initialMyPoured}
    />
  );
}
