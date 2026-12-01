"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Crown,
  ExternalLink,
  Lightbulb,
  MessageSquareQuote,
  Play,
  Plus,
  Tv,
  Zap,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { ClipSocial } from "@/components/hub/ClipSocial";
import { HoneyIcon, PlatformIcon } from "@/components/icons/PlatformIcons";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import type { AvatarFrameId } from "@/lib/avatar-frames";
import {
  BUZZ_MORE_RETRO_POINTS,
  BUZZ_MORE_STANDARD_POINTS,
  getClipVideoLinks,
  getClipWave,
  getWaveMeta,
  isRetroClip,
  platformLabel,
} from "@/lib/buzz";
import { formatUniversityCompact } from "@/lib/universities";
import { getVideoEmbedMeta, type VideoEmbedMeta } from "@/lib/video-embed";
import type { ClipItem } from "@/types/buzz";

const profileResolvedCache = new Map<string, VideoEmbedMeta>();

function FullProfileVideoCard({
  clip,
  currentCampaignWeek,
  creatorAvatarUrl,
  creatorFrame,
}: {
  clip: ClipItem;
  currentCampaignWeek: number;
  creatorAvatarUrl: string | null;
  creatorFrame?: AvatarFrameId;
}) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const links = useMemo(() => getClipVideoLinks(clip), [clip]);
  const [selectedIdx, setSelectedIdx] = useState(0);

  const activeLink = links[selectedIdx] ?? links[0];
  const activeUrl = activeLink?.url ?? clip.video_url;
  const activePlatform = activeLink?.platform ?? clip.platform;

  const directMeta = useMemo(
    () => getVideoEmbedMeta(activeUrl, activePlatform),
    [activeUrl, activePlatform],
  );
  const [resolvedMeta, setResolvedMeta] = useState<VideoEmbedMeta | null>(
    () => profileResolvedCache.get(activeUrl) ?? null,
  );
  const [isResolving, setIsResolving] = useState(false);

  useEffect(() => {
    if (directMeta.embedUrl) {
      setResolvedMeta(null);
      setIsResolving(false);
      return;
    }
    const cached = profileResolvedCache.get(activeUrl);
    if (cached) {
      setResolvedMeta(cached);
      setIsResolving(false);
      return;
    }
    const lower = activeUrl.toLowerCase();
    const shouldResolve =
      lower.includes("tiktok.com") ||
      lower.includes("instagram.com") ||
      lower.includes("youtube.com") ||
      lower.includes("youtu.be");
    if (!shouldResolve) {
      setResolvedMeta(null);
      setIsResolving(false);
      return;
    }

    let cancelled = false;
    setIsResolving(true);
    fetch(`/api/resolve-embed?url=${encodeURIComponent(activeUrl)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; embed?: VideoEmbedMeta } | null) => {
        if (cancelled) return;
        if (json?.embed && (json.embed.embedUrl || json.embed.thumbnailUrl)) {
          profileResolvedCache.set(activeUrl, json.embed);
          setResolvedMeta(json.embed);
        }
      })
      .catch(() => {
        // Keep poster fallback
      })
      .finally(() => {
        if (!cancelled) setIsResolving(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeUrl, directMeta.embedUrl]);

  const embedMeta = resolvedMeta ?? directMeta;
  const wave = getClipWave(clip.buzz_count);
  const waveMeta = getWaveMeta(wave, locale);
  const clipWeek = clip.mission_week ?? currentCampaignWeek;
  const isRetro = isRetroClip(clip, currentCampaignWeek);
  const pts = isRetro ? BUZZ_MORE_RETRO_POINTS : BUZZ_MORE_STANDARD_POINTS;
  const compactUni = formatUniversityCompact(clip.creator_university, locale);

  return (
    <article className="taste-card-interactive gsa-card-rise flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)]">
      {/* Top Creator + Mission Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar
            src={clip.creator_avatar_url || creatorAvatarUrl}
            name={clip.creator_name}
            size="md"
            frame={creatorFrame}
          />
          <div className="min-w-0">
            <p className="thai-safe truncate text-sm font-semibold text-[#0F172A]">
              {clip.creator_name}
            </p>
            <p className="tabular-nums truncate text-[11px] text-[#64748B]">
              {compactUni || clip.creator_gsa_id} · W{clipWeek} #{clip.mission_number}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className="thai-safe rounded-md px-2 py-0.5 text-[11px] font-semibold"
            style={{
              backgroundColor: waveMeta.badgeBg,
              color: waveMeta.badgeText,
            }}
          >
            {waveMeta.shortLabel}
          </span>
          <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F172A]">
            <Zap className="h-3 w-3 text-[#FBBC04]" aria-hidden="true" />
            <span>{clip.buzz_count}</span>
          </span>
        </div>
      </div>

      {/* Always-Full Vertical Video Stage (Uniform Aspect Ratio on Every Card) */}
      {embedMeta.embedUrl ? (
        <div className="relative aspect-[9/16] min-h-[500px] max-h-[640px] w-full bg-black">
          <iframe
            src={embedMeta.embedUrl}
            title={`Week ${clipWeek} Mission #${clip.mission_number}`}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        </div>
      ) : (
        <div className="relative flex aspect-[9/16] min-h-[500px] max-h-[640px] flex-col items-center justify-center gap-3 bg-[#0F172A] p-6 text-center text-white">
          {embedMeta.thumbnailUrl ? (
            <img
              src={embedMeta.thumbnailUrl}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
            />
          ) : null}
          <a
            href={activeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-10 inline-flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#0F172A] shadow-md transition-transform hover:scale-105"
            aria-label={isTh ? "เปิดวิดีโอในแอปจริง" : "Open video"}
          >
            <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
          </a>
          <p className="thai-safe relative z-10 max-w-xs text-sm font-medium text-white/95">
            {isResolving
              ? isTh
                ? "กำลังโหลดวิดีโอเต็มจอ..."
                : "Loading full video..."
              : clip.help_prompt ||
                (isTh
                  ? `เปิดดูคลิปเต็มใน ${platformLabel(activePlatform)}`
                  : `Watch on ${platformLabel(activePlatform)}`)}
          </p>
        </div>
      )}

      {/* Uniform Bottom Meta, Bee Reactions & Click-to-Open Comments + Honey Dialog */}
      <div className="flex flex-col gap-3 border-t border-[#F1F5F9] p-4">
        <ClipSocial
          clipId={clip.clip_id}
          isOwnClip={true}
          clipLabel={`W${clipWeek} #${clip.mission_number}`}
          bestRemaining={clip.best_feedback_remaining}
          tipRemaining={clip.helpful_tip_remaining}
        />
        {clip.help_prompt ? (
          <div className="flex items-start gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]">
            <MessageSquareQuote
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1A73E8]"
              aria-hidden="true"
            />
            <span className="thai-safe line-clamp-2">{clip.help_prompt}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {links.map((link, idx) => {
              const active = idx === selectedIdx;
              return (
                <div
                  key={`${link.platform}-${idx}`}
                  className="inline-flex items-center"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-l-lg border px-2.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-[#0F172A] bg-[#0F172A] text-white"
                        : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    <PlatformIcon platform={link.platform} className="h-3.5 w-3.5" />
                    <span>{platformLabel(link.platform)}</span>
                  </button>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={link.url}
                    className="inline-flex min-h-[32px] items-center rounded-r-lg border border-l-0 border-[#E2E8F0] bg-white px-2 text-[#475569] hover:bg-[#F1F5F9] hover:text-[#1A73E8]"
                  >
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="tabular-nums rounded-md bg-[#E8F0FE] px-2 py-0.5 font-semibold text-[#174EA6]">
              {isRetro ? `1.5x (+${pts})` : `+${pts} pts`}
            </span>
            <span className="tabular-nums inline-flex items-center gap-1 font-semibold text-[#9A4A00]">
              <HoneyIcon className="h-3.5 w-3.5" />
              <span className="inline-flex items-center gap-0.5">
                <Crown className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                {clip.best_feedback_remaining ?? 1}/1
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-0.5">
                <Lightbulb className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                {clip.helpful_tip_remaining ?? 2}/2
              </span>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProfileVideoGallery() {
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const { profile, equippedFrame, wallet, myClips, openSubmitSheet } =
    useAppShell();

  const sortedClips = useMemo(
    () =>
      [...myClips].sort(
        (a, b) =>
          (b.mission_week ?? wallet.current_campaign_week) -
            (a.mission_week ?? wallet.current_campaign_week) ||
          a.mission_number - b.mission_number,
      ),
    [myClips, wallet.current_campaign_week],
  );

  return (
    <section
      aria-label={isTh ? "คลิปภารกิจของฉัน" : "My Video Showcase"}
      className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="thai-safe text-lg font-bold tracking-[-0.015em] text-[#0F172A]">
              {isTh ? "คลิปภารกิจของฉัน" : "My Submitted Clips"}
            </h2>
            <span className="tabular-nums rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#0F172A]">
              {sortedClips.length} {isTh ? "คลิป" : "clips"}
            </span>
          </div>
          <p className="thai-safe mt-0.5 text-xs text-[#64748B]">
            {isTh
              ? "กดดูคอมเมนต์และมอบ Honey ให้เพื่อนได้ทันทีจากใต้แต่ละคลิป"
              : "Open comments and award Honey to supporters right from each clip."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => openSubmitSheet()}
          className="taste-btn thai-safe inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#0F172A] px-4 text-xs font-semibold text-white hover:bg-[#1E293B]"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          <span>{t.nav.submitCta}</span>
        </button>
      </div>

      {sortedClips.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 py-10 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E8F0FE] text-[#1A73E8]">
            <Tv className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
          </div>
          <div className="max-w-md space-y-1">
            <p className="thai-safe text-sm font-semibold text-[#0F172A]">
              {isTh
                ? "คุณยังไม่ได้ส่งลิงก์คลิปภารกิจ"
                : "No mission videos submitted yet"}
            </p>
            <p className="thai-safe text-xs text-[#475569]">
              {isTh
                ? "เมื่อส่งลิงก์ TikTok, Reels หรือ Shorts แล้ว คลิปจะแสดงแบบเต็มจอในหน้าโปรไฟล์นี้ทันที"
                : "Submit a TikTok, Reels, or Shorts link to display it full-size right here."}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
          {sortedClips.map((clip) => (
            <FullProfileVideoCard
              key={clip.clip_id}
              clip={clip}
              currentCampaignWeek={wallet.current_campaign_week}
              creatorAvatarUrl={profile.avatar_url}
              creatorFrame={equippedFrame}
            />
          ))}
        </div>
      )}
    </section>
  );
}
