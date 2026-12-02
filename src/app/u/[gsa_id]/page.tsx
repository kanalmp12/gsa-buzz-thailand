import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeUnifiedScoringSnapshot } from "@/lib/scoring";
import { extractGsaUserMeta } from "@/lib/gsa-meta";
import { fetchAllPublicUsers } from "@/lib/public-users";
import { decodeShadowHelpPrompt } from "@/lib/shadow-codec";
import { sanitizeSocialLinks } from "@/lib/social";
import {
  PublicPortfolioClient,
  type PublicPortfolioData,
} from "@/components/portfolio/PublicPortfolioClient";
import type { ClipItem, PlatformType } from "@/types/buzz";

export const dynamic = "force-dynamic";

export default async function PublicPortfolioPage({
  params,
}: {
  params: Promise<{ gsa_id: string }>;
}) {
  const { gsa_id: rawParam } = await params;
  const queryKey = decodeURIComponent(rawParam ?? "").trim();
  const normalizedKey = queryKey.toLowerCase();

  const supabase = await createClient();
  const admin = createAdminClient();
  const reader = admin ?? supabase;

  let isLoggedIn = false;
  try {
    const { data } = await supabase.auth.getClaims();
    isLoggedIn = Boolean(data?.claims);
  } catch {
    isLoggedIn = false;
  }

  let portfolio: PublicPortfolioData | null = null;

  try {
    const [publicUsers, scoring, clipsRes] = await Promise.all([
      fetchAllPublicUsers(reader),
      computeUnifiedScoringSnapshot(reader, null),
      reader
        .from("clips")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
    ]);

    const matchedUser = publicUsers.rows.find((row) => {
      const gsa = String(row.gsa_id ?? "").trim().toLowerCase();
      const uid = String(row.uid ?? "").trim().toLowerCase();
      const nick = String(row.nickname ?? "").trim().toLowerCase();
      return (
        (gsa && gsa === normalizedKey) ||
        (uid && uid === normalizedKey) ||
        (nick && nick === normalizedKey)
      );
    });

    if (matchedUser) {
      const uid = String(matchedUser.uid ?? "");
      const gsaId = String(matchedUser.gsa_id ?? queryKey).trim() || queryKey;
      const nickname = String(
        matchedUser.nickname ?? matchedUser.email ?? "GSA Ambassador",
      );
      const university = String(matchedUser.university ?? "GSA Thailand");
      const avatarUrl =
        typeof matchedUser.avatar_url === "string"
          ? matchedUser.avatar_url
          : scoring.userAvatarByUid[uid] ?? null;
      const avatarFrame =
        scoring.userFrameByUid[uid] ??
        extractGsaUserMeta(matchedUser.social_links).equippedFrame ??
        "none";

      const rawClips = (
        clipsRes.error ? [] : (clipsRes.data ?? [])
      ) as Array<Record<string, unknown>>;

      const userClips: ClipItem[] = rawClips
        .filter((row) => {
          if (String(row.creator_uid ?? "") !== uid) return false;
          // Exclude shadow-boosted friend clips nominated by this user
          const shadow = decodeShadowHelpPrompt(
            typeof row.help_prompt === "string" ? row.help_prompt : null,
          );
          return !shadow;
        })
        .map((row) => {
          const rawWeekId = String(row.week_id ?? "W7");
          const parsedBacklog = rawWeekId.startsWith("BACKLOG-W")
            ? Number.parseInt(rawWeekId.replace("BACKLOG-W", ""), 10)
            : NaN;
          const missionWeek = Number.isFinite(Number(row.mission_week))
            ? Number(row.mission_week)
            : Number.isFinite(parsedBacklog)
              ? parsedBacklog
              : scoring.currentCampaignWeek;

          return {
            clip_id: String(row.clip_id ?? ""),
            creator_uid: uid,
            creator_name: nickname,
            creator_gsa_id: gsaId,
            creator_university: university,
            creator_avatar_url: avatarUrl,
            creator_frame: avatarFrame,
            week_id: rawWeekId,
            mission_week: missionWeek,
            mission_number: (Number(row.mission_number ?? 1) as 1 | 2 | 3) || 1,
            platform:
              (String(row.platform ?? "TIKTOK") as PlatformType) || "TIKTOK",
            video_url: String(row.video_url ?? ""),
            normalized_url: String(row.normalized_url ?? row.video_url ?? ""),
            video_links: Array.isArray(row.video_links)
              ? (row.video_links as ClipItem["video_links"])
              : [],
            buzz_count: Number(row.buzz_count ?? 0),
            help_prompt:
              typeof row.help_prompt === "string" ? row.help_prompt : "",
            created_at: String(row.created_at ?? new Date().toISOString()),
          };
        });

      const totalPoints = scoring.userPointsByUid[uid] ?? 0;
      const totalSupports = scoring.userSupportCountByUid[uid] ?? 0;
      const totalBuzzReceived = userClips.reduce(
        (sum, c) => sum + (c.buzz_count || 0),
        0,
      );

      // Derive clean editorial milestone badges for public showcase
      const badges: string[] = [];
      if (scoring.topBosses.slice(0, 3).some((b) => b.uid === uid)) {
        badges.push("Top 3 Campus Boss");
      }
      if (totalSupports >= 10) {
        badges.push("Super Supporter");
      } else if (totalSupports >= 1) {
        badges.push("Active Buzzer");
      }
      if (userClips.length >= 3) {
        badges.push("Consistent Creator");
      } else if (userClips.length >= 1) {
        badges.push("Mission Creator");
      }

      const rawStreak = Number(matchedUser.daily_streak_count ?? 0);
      const streakCount = Number.isFinite(rawStreak) ? Math.max(0, rawStreak) : 0;
      const foundingSeatNumber =
        typeof matchedUser.founding_seat_number === "number"
          ? matchedUser.founding_seat_number
          : null;
      const socialLinks = sanitizeSocialLinks(
        matchedUser.social_links,
        typeof matchedUser.social_handle === "string"
          ? matchedUser.social_handle
          : null,
      );

      portfolio = {
        uid,
        gsa_id: gsaId,
        nickname,
        university,
        avatar_url: avatarUrl,
        avatar_frame: avatarFrame,
        founding_seat_number: foundingSeatNumber,
        social_links: socialLinks,
        total_points: totalPoints,
        total_supports: totalSupports,
        total_buzz_received: totalBuzzReceived,
        streak_count: streakCount,
        badges: badges.slice(0, 3),
        clips: userClips,
      };
    }
  } catch {
    // Never throw 500 on public portfolio
  }

  return <PublicPortfolioClient portfolio={portfolio} isLoggedIn={isLoggedIn} />;
}
