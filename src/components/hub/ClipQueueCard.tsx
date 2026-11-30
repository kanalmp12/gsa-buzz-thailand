"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { M3eAvatar } from "@m3e/react/avatar";
import { M3eCircularProgressIndicator } from "@m3e/react/progress-indicator";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Globe2,
  MessageSquareQuote,
  Play,
  Tv,
  X,
  Zap,
} from "lucide-react";
import { HoneyIcon, PlatformIcon } from "@/components/icons/PlatformIcons";
import { useLocale } from "@/components/i18n/LocaleContext";
import {
  BUZZ_MORE_RETRO_POINTS,
  BUZZ_MORE_STANDARD_POINTS,
  CURRENT_CAMPAIGN_WEEK,
  MIN_WATCH_DURATION_SEC,
  formatRelativeBangkok,
  getClipVideoLinks,
  getClipWave,
  getInitials,
  getWaveMeta,
  getWatchElapsedStats,
  isRetroClip,
  isSameUniversity,
  platformLabel,
} from "@/lib/buzz";
import { formatUniversityCompact } from "@/lib/universities";
import { getVideoEmbedMeta } from "@/lib/video-embed";
import type { ClipItem, SupportKudosItem, SupportSource } from "@/types/buzz";

const PREF_PLATFORM_STORAGE_KEY = "gsa_buzz_pref_platform";

interface ClipQueueCardProps {
  clip: ClipItem;
  source?: SupportSource;
  currentCampaignWeek?: number;
  myUniversity?: string | null;
  dailyCapReached?: boolean;
  alreadySupported?: boolean;
  isOwnClip?: boolean;
  peerPreviewMode?: boolean;
  comments?: SupportKudosItem[];
  defaultShowPlayer?: boolean;
  onConfirmClick: (
    clip: ClipItem,
    watchDurationSec: number,
    source: SupportSource,
  ) => void;
  onWatchRequiredHint?: () => void;
  onDailyCapHint?: () => void;
}

/**
 * HookTrack-inspired library card with built-in playable Video Preview & Peer Simulation:
 * 1. Clean visual stage showing platform, week, Buzz meter, Retro 1.5x badge, creator hook/prompt, OR embedded video player
 * 2. Minimal 1-row creator identity footer (avatar, name, university, cross-uni)
 * 3. Optional expandable Kudos/Comments list (so creators can see how comments appear on their clip)
 * 4. Crisp 2-step Watch (25s Page Visibility API) & Confirm Buzz action bar (with Peer Preview toggle for own clips)
 */
export function ClipQueueCard({
  clip,
  source = "QUEUE",
  currentCampaignWeek = CURRENT_CAMPAIGN_WEEK,
  myUniversity,
  dailyCapReached = false,
  alreadySupported = false,
  isOwnClip = false,
  peerPreviewMode = false,
  comments,
  defaultShowPlayer = false,
  onConfirmClick,
  onWatchRequiredHint,
  onDailyCapHint,
}: ClipQueueCardProps) {
  const { locale, t } = useLocale();
  const links = useMemo(() => getClipVideoLinks(clip), [clip]);

  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [showInlinePlayer, setShowInlinePlayer] =
    useState<boolean>(defaultShowPlayer);
  const [simulatingPeerView, setSimulatingPeerView] =
    useState<boolean>(peerPreviewMode);

  const watchStartedPerfRef = useRef<number | null>(null);
  const [hasStartedWatch, setHasStartedWatch] = useState(false);
  const [elapsedWatchSec, setElapsedWatchSec] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(MIN_WATCH_DURATION_SEC);

  useEffect(() => {
    let nextIdx = 0;
    try {
      const savedPref = window.localStorage.getItem(PREF_PLATFORM_STORAGE_KEY);
      if (savedPref) {
        const idx = links.findIndex((item) => item.platform === savedPref);
        if (idx >= 0) nextIdx = idx;
      }
    } catch {
      // Ignore storage errors.
    }
    setSelectedIndex(nextIdx);
    watchStartedPerfRef.current = null;
    setHasStartedWatch(false);
    setElapsedWatchSec(0);
    setSecondsLeft(MIN_WATCH_DURATION_SEC);
  }, [clip.clip_id, links]);

  useEffect(() => {
    setSimulatingPeerView(peerPreviewMode);
  }, [peerPreviewMode]);

  useEffect(() => {
    if (!hasStartedWatch || watchStartedPerfRef.current === null) return;

    const syncRemaining = () => {
      if (watchStartedPerfRef.current === null) return MIN_WATCH_DURATION_SEC;
      const stats = getWatchElapsedStats(watchStartedPerfRef.current);
      setElapsedWatchSec(stats.totalSec);
      const remaining = Math.max(0, MIN_WATCH_DURATION_SEC - stats.totalSec);
      setSecondsLeft(remaining);
      return remaining;
    };

    syncRemaining();

    const intervalId = window.setInterval(() => {
      const rem = syncRemaining();
      if (rem <= 0) {
        window.clearInterval(intervalId);
      }
    }, 250);

    const onVisibilityChange = () => {
      syncRemaining();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [hasStartedWatch]);

  const activeLink = links[selectedIndex] ?? links[0];
  const embedMeta = useMemo(
    () =>
      getVideoEmbedMeta(
        activeLink?.url ?? clip.video_url,
        activeLink?.platform ?? clip.platform,
      ),
    [activeLink, clip.video_url, clip.platform],
  );

  const wave = getClipWave(clip.buzz_count);
  const waveMeta = getWaveMeta(wave, locale);
  const compactUni = formatUniversityCompact(clip.creator_university, locale);
  const crossUni =
    Boolean(myUniversity && clip.creator_university) &&
    !isSameUniversity(myUniversity, clip.creator_university);

  const clipMissionWeek = clip.mission_week ?? currentCampaignWeek;
  const isRetroBonus = isRetroClip(clip, currentCampaignWeek);
  const buzzMorePoints = isRetroBonus
    ? BUZZ_MORE_RETRO_POINTS
    : BUZZ_MORE_STANDARD_POINTS;

  const isWatchUnlocked = hasStartedWatch && secondsLeft === 0;
  const isCountdownActive = hasStartedWatch && secondsLeft > 0;
  const watchProgressPercent = hasStartedWatch
    ? Math.min(
        100,
        Math.round(
          ((MIN_WATCH_DURATION_SEC - secondsLeft) / MIN_WATCH_DURATION_SEC) *
            100,
        ),
      )
    : 0;

  const bestRemaining = clip.best_feedback_remaining ?? 1;
  const tipRemaining = clip.helpful_tip_remaining ?? 2;
  const hasHoneyBudget = bestRemaining > 0 || tipRemaining > 0;

  const progressMax = waveMeta.nextThreshold ?? Math.max(clip.buzz_count, 30);
  const progressValue = waveMeta.nextThreshold
    ? Math.min(clip.buzz_count, waveMeta.nextThreshold)
    : progressMax;
  const progressPct = Math.min(
    100,
    Math.round((progressValue / Math.max(1, progressMax)) * 100),
  );

  const handleSelectPlatform = (idx: number) => {
    setSelectedIndex(idx);
    const chosen = links[idx];
    if (chosen) {
      try {
        window.localStorage.setItem(PREF_PLATFORM_STORAGE_KEY, chosen.platform);
      } catch {
        // Ignore storage errors.
      }
    }
  };

  const handleStartWatch = () => {
    if (watchStartedPerfRef.current === null) {
      watchStartedPerfRef.current = performance.now();
      setHasStartedWatch(true);
      setElapsedWatchSec(0);
      setSecondsLeft(MIN_WATCH_DURATION_SEC);
    }
  };

  const handleConfirmButtonClick = () => {
    if (isOwnClip && simulatingPeerView) {
      onConfirmClick(
        clip,
        Math.max(MIN_WATCH_DURATION_SEC, elapsedWatchSec),
        source,
      );
      return;
    }
    if (isOwnClip || alreadySupported) return;
    if (dailyCapReached) {
      onDailyCapHint?.();
      return;
    }
    if (!isWatchUnlocked) {
      onWatchRequiredHint?.();
      return;
    }
    onConfirmClick(
      clip,
      Math.max(MIN_WATCH_DURATION_SEC, elapsedWatchSec),
      source,
    );
  };

  const stagePrompt = clip.help_prompt?.trim();
  const showPeerActionControls = !isOwnClip || simulatingPeerView;

  return (
    <article
      className={`taste-card taste-card-interactive group flex h-full flex-col overflow-hidden bg-white ${
        isRetroBonus ? "border-[#F5B400]" : "border-[#E2E8F0]"
      }`}
    >
      {/* 1. HookTrack-Style Clean Media / Prompt Stage (with Inline Playable Embed Option) */}
      <div
        className={`relative flex min-h-[168px] flex-col justify-between p-4 ${
          isRetroBonus ? "bg-[#FFFAEB]" : "bg-[#F8F9FA]"
        }`}
      >
        {/* Optional YouTube Thumbnail Background Tint when not playing */}
        {embedMeta.thumbnailUrl && !showInlinePlayer ? (
          <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.11]">
            <img
              src={embedMeta.thumbnailUrl}
              alt=""
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </div>
        ) : null}

        {/* Layer-Cake: reward value FIRST (top-left hot spot), meta second */}
        <div className="relative z-10 flex flex-col items-start gap-2">
          <span
            className={`thai-safe tabular-nums inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
              isRetroBonus ? "bg-[#FBBC04] text-[#451A03]" : "bg-[#1A73E8] text-white"
            }`}
          >
            <Zap className="h-3.5 w-3.5 shrink-0 stroke-[2.2]" aria-hidden="true" />
            <span className="truncate">
              {locale === "th"
                ? `รับ +${buzzMorePoints} Buzz More (${isRetroBonus ? "คลิปย้อนหลัง" : "ภารกิจ"} W${clipMissionWeek})`
                : `Earn +${buzzMorePoints} Buzz More (${isRetroBonus ? "retro" : "mission"} W${clipMissionWeek})`}
            </span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[#0F172A]">
              <PlatformIcon
                platform={activeLink?.platform ?? clip.platform}
                className="h-3.5 w-3.5 shrink-0"
              />
              <span>{platformLabel(activeLink?.platform ?? clip.platform)}</span>
            </span>
            <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[#0F172A] ring-1 ring-[#E2E8F0]">
              <Zap className="h-3 w-3 fill-[#FBBC04] text-[#FBBC04]" aria-hidden="true" />
              {waveMeta.nextThreshold
                ? `${clip.buzz_count}/${waveMeta.nextThreshold} Buzz`
                : `${clip.buzz_count} Buzz`}
            </span>
            <span className="tabular-nums text-[#64748B]">#{clip.mission_number}</span>
          </div>
        </div>

        {/* Center Focal Content: Either Inline Playable Video OR Creator's Help Prompt */}
        {showInlinePlayer && embedMeta.embedUrl ? (
          <div className="relative z-10 my-3 overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#0F172A] shadow-sm">
            <div className="flex items-center justify-between bg-[#0F172A] px-3 py-1.5 text-[11px] text-white">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Tv className="h-3.5 w-3.5 text-[#FBBC04]" aria-hidden="true" />
                <span>
                  {platformLabel(activeLink?.platform ?? clip.platform)} Player
                </span>
              </span>
              <button
                type="button"
                onClick={() => setShowInlinePlayer(false)}
                className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-white/20"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                <span>{locale === "th" ? "ปิดวิดีโอ" : "Close"}</span>
              </button>
            </div>
            <div className="relative aspect-[9/13] max-h-[340px] w-full bg-black">
              <iframe
                src={embedMeta.embedUrl}
                title={`Mission #${clip.mission_number} video player`}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                loading="lazy"
              />
            </div>
          </div>
        ) : (
          <div className="relative z-10 my-3.5 flex flex-col gap-1.5">
            {stagePrompt ? (
              <>
                <span className="thai-safe text-[11px] font-medium text-[#64748B]">
                  {t.queueCard.helpPromptLabel}
                </span>
                <p className="thai-safe line-clamp-3 text-[15px] font-semibold leading-snug text-[#0F172A]">
                  “{stagePrompt}”
                </p>
              </>
            ) : (
              <p className="thai-safe text-sm font-medium text-[#475569]">
                {locale === "th"
                  ? `ช่วยดูคลิปภารกิจ #${clip.mission_number} ครบ 25 วิ และคอมเมนต์ให้กำลังใจ`
                  : `Watch Mission #${clip.mission_number} for 25s and drop genuine feedback`}
              </p>
            )}
          </div>
        )}

        {/* Bottom Stage Pills: Wave Badge + Play Inline Video button + Honey Bounty */}
        <div className="relative z-10 flex flex-wrap items-center gap-2 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span
              className="thai-safe inline-flex items-center rounded-md px-2 py-0.5 font-semibold"
              style={{
                backgroundColor: waveMeta.badgeBg,
                color: waveMeta.badgeText,
              }}
            >
              {waveMeta.shortLabel}
            </span>

            {embedMeta.embedUrl ? (
              <button
                type="button"
                onClick={() => {
                  setShowInlinePlayer((prev) => !prev);
                  handleStartWatch();
                }}
                className="thai-safe inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white/95 px-2 py-0.5 font-semibold text-[#0F172A] transition-colors hover:border-[#1A73E8] hover:text-[#1A73E8]"
              >
                <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                <span>
                  {showInlinePlayer
                    ? locale === "th"
                      ? "ซ่อนคลิป"
                      : "Hide video"
                    : locale === "th"
                      ? "เล่นคลิปในเว็บ"
                      : "Play inline"}
                </span>
              </button>
            ) : null}
          </div>

          {source === "DIRECTORY" ? (
            <span className="thai-safe font-medium text-[#64748B]">
              {locale === "th" ? "Directory · กำลังใจเท่านั้น" : "Directory only"}
            </span>
          ) : hasHoneyBudget ? (
            <span className="tabular-nums inline-flex items-center gap-1.5 font-semibold text-[#9A4A00]">
              <HoneyIcon className="h-3.5 w-3.5" />
              <span className="thai-safe">
                {bestRemaining > 0
                  ? locale === "th"
                    ? "ลุ้น +3 Honey"
                    : "Up to +3 Honey"
                  : locale === "th"
                    ? `ลุ้น +1 Honey (${tipRemaining})`
                    : `+1 Honey (${tipRemaining} left)`}
              </span>
            </span>
          ) : null}
        </div>

        {/* Ultra-thin 3px Wave Progress Bar along bottom edge of stage */}
        <div
          className="absolute inset-x-0 bottom-0 h-[3px] bg-[#E2E8F0]"
          aria-hidden="true"
        >
          <div
            className={`h-full transition-all duration-300 ${
              wave >= 2 ? "bg-[#34A853]" : "bg-[#FBBC04]"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* 2. Clean HookTrack-Style Footer: Creator Identity + Comments Preview + Compact Actions */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
        {/* Creator Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <M3eAvatar
              style={
                {
                  "--m3e-avatar-color": "#E8F0FE",
                  "--m3e-avatar-label-color": "#174EA6",
                  "--m3e-avatar-size": "32px",
                  "--m3e-avatar-font-size": "12px",
                } as React.CSSProperties
              }
            >
              {getInitials(clip.creator_name)}
            </M3eAvatar>
            <div className="min-w-0">
              <p className="thai-safe truncate text-xs font-bold text-[#0F172A]">
                {clip.creator_name}
              </p>
              <p className="tabular-nums truncate text-[11px] text-[#64748B]">
                {clip.creator_gsa_id}
                {compactUni ? ` · ${compactUni}` : ""}
              </p>
            </div>
          </div>

          {crossUni ? (
            <span className="thai-safe inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-semibold text-[#137333]">
              <Globe2 className="h-2.5 w-2.5 stroke-[2]" aria-hidden="true" />
              <span>{t.queueCard.crossUniBadge}</span>
            </span>
          ) : isOwnClip ? (
            <button
              type="button"
              onClick={() => setSimulatingPeerView((prev) => !prev)}
              className={`thai-safe inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                simulatingPeerView
                  ? "border-[#1A73E8] bg-[#E8F0FE] text-[#174EA6]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
              }`}
              title={
                locale === "th"
                  ? "สลับดูมุมมองที่เพื่อนเห็นการ์ดและปุ่มกดของคุณ"
                  : "Toggle peer view simulation"
              }
            >
              <Eye className="h-2.5 w-2.5 stroke-[2]" aria-hidden="true" />
              <span>
                {simulatingPeerView
                  ? locale === "th"
                    ? "มุมมองเพื่อน (จำลอง)"
                    : "Peer View"
                  : locale === "th"
                    ? "ดูมุมมองเพื่อน"
                    : "Preview as Peer"}
              </span>
            </button>
          ) : null}
        </div>

        {/* Multi-Platform Mirror Switcher (only shown if clip has 2+ links) */}
        {links.length > 1 ? (
          <div
            role="group"
            aria-label={locale === "th" ? "สลับแพลตฟอร์ม" : "Switch platform"}
            className="flex flex-wrap items-center gap-1"
          >
            {links.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={`${item.platform}-${idx}-${item.url}`}
                  type="button"
                  onClick={() => handleSelectPlatform(idx)}
                  aria-pressed={isSelected}
                  className={`inline-flex min-h-[26px] items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                    isSelected
                      ? "bg-[#0F172A] text-white"
                      : "bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0] hover:text-[#0F172A]"
                  }`}
                >
                  <PlatformIcon
                    platform={item.platform}
                    className="h-3 w-3 shrink-0"
                  />
                  <span>{platformLabel(item.platform)}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Optional Attached Kudos / Comments Thread (Shows how peer comments appear on this clip) */}
        {comments && comments.length > 0 ? (
          <div className="flex flex-col gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569]">
              <span className="inline-flex items-center gap-1">
                <MessageSquareQuote
                  className="h-3 w-3 text-[#1A73E8]"
                  aria-hidden="true"
                />
                <span>
                  {locale === "th"
                    ? `คอมเมนต์จากเพื่อน (${comments.length})`
                    : `Peer Comments (${comments.length})`}
                </span>
              </span>
            </div>
            <div className="flex max-h-[120px] flex-col gap-1.5 overflow-y-auto pr-1">
              {comments.slice(0, 3).map((c) => (
                <div
                  key={c.support_id}
                  className="flex flex-col gap-0.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-[#0F172A]">
                      {c.supporter_name}
                    </span>
                    <span className="text-[10px] text-[#94A3B8]">
                      {formatRelativeBangkok(c.created_at, locale)}
                    </span>
                  </div>
                  <p className="thai-safe text-[#475569]">{c.kudos_message}</p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Action Row: Watch & Confirm Buzz (or Supported / Own Clip status) */}
        {!showPeerActionControls ? (
          <div className="grid grid-cols-2 gap-2">
            <a
              href={activeLink?.url ?? clip.video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="taste-btn inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] hover:border-[#CBD5E1] hover:bg-[#F1F5F9]"
            >
              <ExternalLink className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
              <span className="truncate">
                {locale === "th" ? "เปิดลิงก์ต้นฉบับ" : "Open Link"}
              </span>
            </a>

            <button
              type="button"
              onClick={() => setSimulatingPeerView(true)}
              className="taste-btn thai-safe inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#1A73E8]/35 bg-[#E8F0FE]/60 px-3 text-xs font-semibold text-[#174EA6] hover:bg-[#E8F0FE]"
            >
              <Eye className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
              <span>
                {locale === "th" ? "จำลองเพื่อนกดดู" : "Simulate Peer"}
              </span>
            </button>
          </div>
        ) : alreadySupported && !simulatingPeerView ? (
          <div className="flex items-center justify-between gap-2">
            <a
              href={activeLink?.url ?? clip.video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="taste-btn inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] hover:border-[#CBD5E1] hover:bg-[#F1F5F9]"
            >
              <ExternalLink className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
              <span className="truncate">
                {platformLabel(activeLink?.platform ?? clip.platform)}
              </span>
            </a>

            <span className="thai-safe inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#E6F4EA] px-3 text-xs font-semibold text-[#137333]">
              <CheckCircle2 className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>{t.hub.waveSupportedBadge}</span>
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {/* Step 1: Watch Video */}
            <a
              href={activeLink?.url ?? clip.video_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleStartWatch}
              className="taste-btn thai-safe inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-sm font-semibold text-[#0F172A] hover:border-[#CBD5E1] hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
            >
              <Play className="h-3.5 w-3.5 shrink-0 fill-[#0F172A] text-[#0F172A]" aria-hidden="true" />
              <span className="truncate">
                {locale === "th" ? "1. ดูคลิปจริง ↗" : "1. Watch clip ↗"}
              </span>
            </a>

            {/* Step 2: Confirm Buzz (25s Page Visibility timer) */}
            <button
              type="button"
              onClick={handleConfirmButtonClick}
              aria-disabled={!isWatchUnlocked || dailyCapReached}
              className={`taste-btn thai-safe inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                dailyCapReached
                  ? "border border-[#E2E8F0] bg-[#F1F5F9] text-[#64748B]"
                  : isWatchUnlocked
                    ? "bg-[#1A73E8] text-white shadow-[0_1px_2px_rgba(26,115,232,0.25)] hover:bg-[#1557B0]"
                    : isCountdownActive
                      ? "border border-[#FBBC04] bg-[#FEF7E0] text-[#451A03]"
                      : "border border-[#E2E8F0] bg-[#F1F5F9] text-[#64748B]"
              }`}
            >
              {dailyCapReached ? (
                <>
                  <Clock className="h-3.5 w-3.5 shrink-0 stroke-[1.75]" aria-hidden="true" />
                  <span className="truncate">6/6 Cap</span>
                </>
              ) : isCountdownActive ? (
                <>
                  <M3eCircularProgressIndicator
                    value={watchProgressPercent}
                    max={100}
                    style={
                      {
                        "--m3e-circular-progress-indicator-size": "16px",
                      } as React.CSSProperties
                    }
                  />
                  <span className="tabular-nums">{secondsLeft}s</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 stroke-[2]" aria-hidden="true" />
                  <span className="truncate">
                    {isOwnClip && simulatingPeerView
                      ? locale === "th"
                        ? "2. ทดลองคอมเมนต์"
                        : "2. Test Comment"
                      : `2. ${locale === "th" ? "ส่ง Buzz" : "Send Buzz"}`}
                  </span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
