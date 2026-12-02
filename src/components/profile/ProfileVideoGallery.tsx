"use client";

import { useEffect, useMemo, useState } from "react";
import { M3eButton } from "@m3e/react/button";
import {
  Crown,
  Eye,
  ExternalLink,
  Lightbulb,
  MessageSquareQuote,
  Play,
  Plus,
  Tv,
  Zap,
} from "lucide-react";
import { ClipQueueCard } from "@/components/hub/ClipQueueCard";
import { KudosPage } from "@/components/hub/KudosPage";
import { useLocale } from "@/components/i18n/LocaleContext";
import { HoneyIcon, PlatformIcon } from "@/components/icons/PlatformIcons";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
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
import { sanitizeAvatarFrameId, type AvatarFrameId } from "@/lib/avatar-frames";
import { getVideoEmbedMeta, type VideoEmbedMeta } from "@/lib/video-embed";
import type { ClipItem } from "@/types/buzz";
import { M3eShapeMedallion } from "./M3eExpressivePrimitives";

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
  creatorFrame: AvatarFrameId;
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
    <article className="flex flex-col justify-between overflow-hidden rounded-[28px] bg-surface-container-lowest">
      {/* Top Creator + Mission Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 pb-2.5 pt-3 sm:px-5 sm:pb-3 sm:pt-4">
        <div className="flex min-w-0 items-center gap-3">
          <UserAvatar
            src={clip.creator_avatar_url || creatorAvatarUrl}
            name={clip.creator_name}
            size="md"
            frame={creatorFrame}
          />
          <div className="min-w-0">
            <p className="thai-safe truncate text-sm font-bold text-on-surface">
              {clip.creator_name}
            </p>
            <p className="tabular-nums truncate text-[11px] text-on-surface-variant">
              {compactUni || clip.creator_gsa_id} · W{clipWeek} #{clip.mission_number}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className="thai-safe rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
            style={{
              backgroundColor: waveMeta.badgeBg,
              color: waveMeta.badgeText,
            }}
          >
            {waveMeta.shortLabel}
          </span>
          <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-surface-container px-2.5 py-0.5 text-[11px] font-bold text-on-surface">
            <Zap className="h-3 w-3 text-honey" aria-hidden="true" />
            <span>{clip.buzz_count}</span>
          </span>
        </div>
      </div>

      {/* Concentric Inner Video Stage (20px radius inside 28px card with ~10px padding) */}
      <div className="px-2.5">
        {embedMeta.embedUrl ? (
          <div className="relative aspect-[9/16] min-h-[380px] max-h-[660px] w-full overflow-hidden rounded-[20px] bg-video-surface sm:min-h-[480px]">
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
          <div className="relative flex min-h-[380px] flex-col items-center justify-center gap-3 overflow-hidden rounded-[20px] bg-video-surface p-6 text-center text-white sm:min-h-[420px]">
            {embedMeta.thumbnailUrl ? (
              <img
                src={embedMeta.thumbnailUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
              />
            ) : null}
            <a
              href={activeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="m3e-morph-pill relative z-10 inline-flex h-14 w-14 items-center justify-center rounded-full bg-surface-container-lowest text-on-surface shadow-md hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
      </div>

      {/* Bottom Meta & Connected Platform Links */}
      <div className="flex flex-col gap-3 px-3.5 py-3 sm:p-5">
        {clip.help_prompt ? (
          <div className="flex items-start gap-2.5 rounded-[16px] bg-surface-container px-3.5 py-2.5 text-xs text-on-surface">
            <MessageSquareQuote
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span className="thai-safe">{clip.help_prompt}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {links.map((link, idx) => {
              const active = idx === selectedIdx;
              return (
                <div
                  key={`${link.platform}-${idx}`}
                  className="m3e-connected-h"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    aria-pressed={active}
                    className={`m3e-connected-item inline-flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-semibold ${
                      active
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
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
                    aria-label={`${platformLabel(link.platform)} external link`}
                    className="m3e-connected-item inline-flex min-h-[36px] items-center bg-surface-container px-2.5 text-on-surface-variant hover:bg-surface-container-high hover:text-primary"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="tabular-nums rounded-full bg-primary-container px-2.5 py-0.5 font-bold text-on-primary-container">
              {isRetro ? `1.5x (+${pts})` : `+${pts} pts`}
            </span>
            <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-tertiary-container px-2.5 py-0.5 font-semibold text-on-tertiary-container">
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
  const { profile, equippedFrame, wallet, myClips, openSubmitSheet } = useAppShell();
  const [viewMode, setViewMode] = useState<"GALLERY" | "PEER_FEED_PREVIEW">("GALLERY");
  const [simulatedClipTarget, setSimulatedClipTarget] = useState<ClipItem | null>(null);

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
      aria-label={isTh ? "แกลเลอรีคลิปวิดีโอของฉัน" : "My Video Gallery"}
      className="flex flex-col gap-3.5 sm:gap-5"
    >
      {/* Header Row Directly on Canvas + BunPod Morphing View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="thai-safe text-base font-bold text-on-surface sm:text-xl">
              {isTh ? "คลิปภารกิจของฉัน" : "My Mission Videos"}
            </h2>
            <span className="tabular-nums rounded-full bg-primary-container px-2.5 py-0.5 text-xs font-bold text-on-primary-container">
              {sortedClips.length} {isTh ? "คลิป" : "clips"}
            </span>
          </div>
          <p className="thai-safe mt-0.5 text-xs text-on-surface-variant">
            {isTh
              ? "คลิป TikTok, Reels และ Shorts ที่ส่งภารกิจไว้"
              : "Your submitted TikTok, Reels, and Shorts clips."}
          </p>
        </div>

        {sortedClips.length > 0 ? (
          <div
            role="tablist"
            aria-label={isTh ? "มุมมองคลิป" : "Video view"}
            className="inline-flex flex-wrap items-center gap-1 rounded-[18px] bg-surface-container p-1 sm:gap-1.5 sm:rounded-[20px] sm:p-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "GALLERY"}
              onClick={() => setViewMode("GALLERY")}
              className={`m3e-morph-pill thai-safe inline-flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-4 ${
                viewMode === "GALLERY"
                  ? "rounded-[24px] bg-primary text-on-primary shadow-sm"
                  : "rounded-[14px] bg-transparent text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
              }`}
            >
              <Tv className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>{isTh ? "โหมดเล่นวิดีโอ" : "Video Player"}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "PEER_FEED_PREVIEW"}
              onClick={() => setViewMode("PEER_FEED_PREVIEW")}
              className={`m3e-morph-pill thai-safe inline-flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-4 ${
                viewMode === "PEER_FEED_PREVIEW"
                  ? "rounded-[24px] bg-primary text-on-primary shadow-sm"
                  : "rounded-[14px] bg-transparent text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
              }`}
            >
              <Eye className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>{isTh ? "มุมมองฟีด & ทดลองคอมเมนต์" : "Peer Feed Preview"}</span>
            </button>
          </div>
        ) : null}
      </div>

      {sortedClips.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-[28px] bg-surface-container px-6 py-12 text-center">
          <M3eShapeMedallion
            shape="arch"
            hoverShape="bun"
            size={60}
            containerColor="var(--md-sys-color-primary-container)"
            color="var(--md-sys-color-on-primary-container)"
          >
            <Tv className="h-6 w-6 stroke-[1.9]" aria-hidden="true" />
          </M3eShapeMedallion>

          <div className="max-w-md space-y-1">
            <p className="thai-safe text-base font-bold text-on-surface">
              {isTh
                ? "คุณยังไม่ได้ส่งลิงก์คลิปภารกิจ"
                : "No mission videos submitted yet"}
            </p>
            <p className="thai-safe text-xs text-on-surface-variant">
              {isTh
                ? "เมื่อส่งลิงก์ TikTok, Reels หรือ Shorts แล้ว คลิปจะแสดงแบบเต็มจอในหน้าโปรไฟล์นี้ทันที"
                : "Submit a TikTok, Reels, or Shorts link to display it full-size right here."}
            </p>
          </div>

          <M3eButton
            variant="filled"
            size="medium"
            shape="rounded"
            onClick={() => openSubmitSheet()}
            className="buzz-btn-primary"
          >
            <Plus slot="icon" className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            <span className="thai-safe text-xs sm:text-sm font-semibold">
              {t.nav.submitCta}
            </span>
          </M3eButton>
        </div>
      ) : viewMode === "PEER_FEED_PREVIEW" ? (
        <div className="flex flex-col gap-3.5">
          <div className="rounded-[20px] bg-primary-container px-4 py-3 text-xs text-on-primary-container">
            <span className="thai-safe font-semibold">
              {isTh
                ? "ตัวอย่างการ์ดคลิปที่เพื่อนเห็นใน Buzz Hub พร้อมทดลองเปิดคลิปและส่ง Kudos"
                : "Preview the clip card peers see in Buzz Hub, including the watch and Kudos flow."}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sortedClips.map((clip) => (
              <ClipQueueCard
                key={`profile-preview-${clip.clip_id}`}
                clip={clip}
                source="QUEUE"
                currentCampaignWeek={wallet.current_campaign_week}
                myUniversity="PEER_SIMULATION_UNI"
                isOwnClip
                peerPreviewMode
                onConfirmClick={(target) => setSimulatedClipTarget(target)}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {sortedClips.map((clip) => (
            <FullProfileVideoCard
              key={clip.clip_id}
              clip={clip}
              currentCampaignWeek={wallet.current_campaign_week}
              creatorAvatarUrl={profile.avatar_url}
              creatorFrame={
                clip.creator_uid === profile.uid
                  ? equippedFrame
                  : sanitizeAvatarFrameId(clip.creator_frame)
              }
            />
          ))}
        </div>
      )}

      <KudosPage
        clip={simulatedClipTarget}
        source="QUEUE"
        isSimulation
        onClose={() => setSimulatedClipTarget(null)}
        onConfirmed={() => setSimulatedClipTarget(null)}
      />
    </section>
  );
}
