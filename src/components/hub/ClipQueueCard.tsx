"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { M3eAvatar } from "@m3e/react/avatar";
import { M3eCircularProgressIndicator } from "@m3e/react/progress-indicator";
import {
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  Globe2,
  Lightbulb,
  Play,
  Zap,
} from "lucide-react";
import { HoneyIcon, PlatformIcon } from "@/components/icons/PlatformIcons";
import { useLocale } from "@/components/i18n/LocaleContext";
import {
  BUZZ_MORE_RETRO_POINTS,
  BUZZ_MORE_STANDARD_POINTS,
  CURRENT_CAMPAIGN_WEEK,
  MIN_WATCH_DURATION_SEC,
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
import type { ClipItem, SupportSource } from "@/types/buzz";

const PREF_PLATFORM_STORAGE_KEY = "gsa_buzz_pref_platform";

interface ClipQueueCardProps {
  clip: ClipItem;
  source?: SupportSource;
  currentCampaignWeek?: number;
  myUniversity?: string | null;
  dailyCapReached?: boolean;
  alreadySupported?: boolean;
  isOwnClip?: boolean;
  onConfirmClick: (
    clip: ClipItem,
    watchDurationSec: number,
    source: SupportSource,
  ) => void;
  onWatchRequiredHint?: () => void;
  onDailyCapHint?: () => void;
}

/**
 * HookTrack-inspired ultra-clean library card:
 * 1. Clean visual stage showing platform, week, Buzz meter, Retro 1.5x badge & creator hook/prompt
 * 2. Minimal 1-row creator identity footer (avatar, name, university, cross-uni)
 * 3. Crisp 2-step Watch (25s Page Visibility API) & Confirm Buzz action bar
 */
export function ClipQueueCard({
  clip,
  source = "QUEUE",
  currentCampaignWeek = CURRENT_CAMPAIGN_WEEK,
  myUniversity,
  dailyCapReached = false,
  alreadySupported = false,
  isOwnClip = false,
  onConfirmClick,
  onWatchRequiredHint,
  onDailyCapHint,
}: ClipQueueCardProps) {
  const { locale, t } = useLocale();
  const links = useMemo(() => getClipVideoLinks(clip), [clip]);

  const [selectedIndex, setSelectedIndex] = useState<number>(0);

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
    if (!hasStartedWatch || watchStartedPerfRef.current === null) return;

    const syncRemaining = () => {
      if (watchStartedPerfRef.current === null) return MIN_WATCH_DURATION_SEC;
      const stats = getWatchElapsedStats(watchStartedPerfRef.current);
      setElapsedWatchSec(stats.totalSec);
      const remaining = Math.max(0, MIN_WATCH_DURATION_SEC - stats.totalSec);
      setSecondsLeft(remaining);
      return remaining;
    };

    if (syncRemaining() === 0) return;

    const intervalId = window.setInterval(() => {
      if (syncRemaining() === 0) {
        window.clearInterval(intervalId);
      }
    }, 250);

    const handleVisibility = () => {
      syncRemaining();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleVisibility);
    };
  }, [hasStartedWatch]);

  const activeLink = links[selectedIndex] ?? links[0];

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

  const handleWatchClick = () => {
    if (watchStartedPerfRef.current === null) {
      watchStartedPerfRef.current =
        typeof performance !== "undefined" ? performance.now() : 0;
      setHasStartedWatch(true);
      setElapsedWatchSec(0);
      setSecondsLeft(MIN_WATCH_DURATION_SEC);
    }
  };

  const handleConfirm = () => {
    const finalStats =
      watchStartedPerfRef.current !== null
        ? getWatchElapsedStats(watchStartedPerfRef.current)
        : { totalSec: elapsedWatchSec };
    const verifiedSec = Math.max(MIN_WATCH_DURATION_SEC, finalStats.totalSec);
    onConfirmClick(clip, verifiedSec, source);
  };

  const wave = getClipWave(clip.buzz_count);
  const waveMeta = getWaveMeta(wave, locale);
  const clipMissionWeek = clip.mission_week ?? currentCampaignWeek;
  const isRetroBonus = isRetroClip(clip, currentCampaignWeek);
  const buzzMorePoints = isRetroBonus
    ? BUZZ_MORE_RETRO_POINTS
    : BUZZ_MORE_STANDARD_POINTS;
  const isCrossUni =
    Boolean(myUniversity) &&
    !isSameUniversity(myUniversity, clip.creator_university);
  const isWaiting = hasStartedWatch && secondsLeft > 0;
  const isUnlocked = hasStartedWatch && secondsLeft === 0;
  const compactUni =
    formatUniversityCompact(clip.creator_university, locale) ||
    clip.creator_university;

  const bestRemaining = clip.best_feedback_remaining ?? 1;
  const tipRemaining = clip.helpful_tip_remaining ?? 2;
  const hasHoneyBudget = bestRemaining > 0 || tipRemaining > 0;

  const progressMax = waveMeta.nextThreshold ?? Math.max(clip.buzz_count, 30);
  const progressPct = Math.min(
    100,
    Math.round((Math.min(clip.buzz_count, progressMax) / progressMax) * 100),
  );

  const stagePrompt = clip.help_prompt?.trim();

  return (
    <article
      className={`taste-card taste-card-interactive group flex h-full flex-col overflow-hidden bg-white ${
        isRetroBonus ? "border-[#F5B400]" : "border-[#E2E8F0]"
      }`}
    >
      {/* 1. HookTrack-Style Clean Media / Prompt Stage */}
      <div
        className={`relative flex min-h-[156px] flex-col justify-between p-4 ${
          isRetroBonus
            ? "bg-gradient-to-br from-[#FEF7E0] via-[#FFFDF5] to-[#F8FAFC]"
            : "bg-gradient-to-br from-[#F8FAFC] via-[#FFFFFF] to-[#F1F5F9]"
        }`}
      >
        {/* Top Floating Pills: Platform + Week on left | Buzz Count + Retro 1.5x on right */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A]">
              <PlatformIcon
                platform={activeLink?.platform ?? clip.platform}
                className="h-3.5 w-3.5 shrink-0"
              />
              <span>{platformLabel(activeLink?.platform ?? clip.platform)}</span>
            </span>
            <span className="tabular-nums rounded-full bg-white/90 px-2 py-1 text-[11px] font-semibold text-[#475569] ring-1 ring-[#E2E8F0]">
              W{clipMissionWeek} · #{clip.mission_number}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {isRetroBonus ? (
              <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-[#FBBC04] px-2.5 py-1 text-[11px] font-bold text-[#451A03]">
                <Zap className="h-3 w-3 stroke-[2.2]" aria-hidden="true" />
                <span>1.5x (+{buzzMorePoints})</span>
              </span>
            ) : (
              <span className="tabular-nums rounded-full bg-[#E8F0FE] px-2 py-1 text-[11px] font-semibold text-[#174EA6]">
                +{buzzMorePoints} pts
              </span>
            )}
            <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-[#0F172A] px-2.5 py-1 text-[11px] font-bold text-white">
              <Zap className="h-3 w-3 fill-[#FBBC04] text-[#FBBC04]" aria-hidden="true" />
              {waveMeta.nextThreshold
                ? `${clip.buzz_count}/${waveMeta.nextThreshold}`
                : clip.buzz_count}
            </span>
          </div>
        </div>

        {/* Center Focal Content: Creator's Help Prompt (instant 1-second scan) */}
        <div className="my-3.5 flex flex-col gap-1">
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

        {/* Bottom Stage Pills: Wave Badge + Honey Bounty / Directory Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span
            className="thai-safe inline-flex items-center rounded-md px-2 py-0.5 font-semibold"
            style={{
              backgroundColor: waveMeta.badgeBg,
              color: waveMeta.badgeText,
            }}
          >
            {waveMeta.shortLabel}
          </span>

          {source === "DIRECTORY" ? (
            <span className="thai-safe font-medium text-[#64748B]">
              {locale === "th" ? "Directory · กำลังใจเท่านั้น" : "Directory only"}
            </span>
          ) : hasHoneyBudget ? (
            <span className="tabular-nums inline-flex items-center gap-1.5 font-semibold text-[#9A4A00]">
              <HoneyIcon className="h-3.5 w-3.5" />
              <span className="inline-flex items-center gap-0.5">
                <Crown className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                {bestRemaining}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-0.5">
                <Lightbulb className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                {tipRemaining}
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

      {/* 2. Clean HookTrack-Style Footer: Creator Identity + Compact Actions */}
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
              <p className="thai-safe truncate text-sm font-semibold text-[#0F172A]">
                {clip.creator_name}
              </p>
              <p className="tabular-nums truncate text-[11px] text-[#64748B]">
                {compactUni || clip.creator_gsa_id} · {clip.creator_gsa_id}
              </p>
            </div>
          </div>

          {isCrossUni ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[11px] font-semibold text-[#137333]">
              <Globe2 className="h-3 w-3" aria-hidden="true" />
              <span className="thai-safe">{t.queueCard.crossUniBadge}</span>
            </span>
          ) : null}
        </div>

        {/* Multi-Platform Switcher (only shown if creator attached >1 platform) */}
        {links.length > 1 ? (
          <div
            role="radiogroup"
            aria-label={t.queueCard.availableOn}
            className="flex flex-wrap items-center gap-1.5"
          >
            {links.map((link, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={`${link.platform}-${idx}-${link.url}`}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => handleSelectPlatform(idx)}
                  className={`taste-btn inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                    isSelected
                      ? "border-[#1A73E8] bg-[#E8F0FE] text-[#174EA6]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1]"
                  }`}
                >
                  <PlatformIcon platform={link.platform} className="h-3 w-3 shrink-0" />
                  <span>{platformLabel(link.platform)}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Clean 2-Step Action Bar */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <a
            href={activeLink?.url ?? clip.video_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleWatchClick}
            className="taste-btn inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            <Play className="h-3.5 w-3.5 fill-[#0F172A] text-[#0F172A]" aria-hidden="true" />
            <span className="truncate">
              {locale === "th" ? "1. ดูคลิป" : "1. Watch"}
            </span>
            <ExternalLink className="h-3 w-3 shrink-0 text-[#64748B]" aria-hidden="true" />
          </a>

          {alreadySupported ? (
            <button
              type="button"
              disabled
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#E6F4EA] px-3 text-xs font-semibold text-[#137333]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="truncate">{t.hub.waveSupportedBadge}</span>
            </button>
          ) : isOwnClip ? (
            <button
              type="button"
              disabled
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#64748B]"
            >
              <span className="truncate">{t.hub.waveOwnBadge}</span>
            </button>
          ) : dailyCapReached ? (
            <button
              type="button"
              onClick={() => onDailyCapHint?.()}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#F1F5F9] px-3 text-xs font-semibold text-[#64748B]"
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="truncate">{t.queueCard.dailyCapBtn}</span>
            </button>
          ) : isUnlocked ? (
            <button
              type="button"
              onClick={handleConfirm}
              className="taste-btn inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#137333] px-3 text-xs font-bold text-white hover:bg-[#0D5B27]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="truncate">{t.queueCard.confirmBtn}</span>
            </button>
          ) : isWaiting ? (
            <button
              type="button"
              onClick={() => onWatchRequiredHint?.()}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#FBBC04]/50 bg-[#FEF7E0] px-3 text-xs font-bold text-[#451A03]"
            >
              <M3eCircularProgressIndicator
                variant="flat"
                indeterminate={false}
                value={MIN_WATCH_DURATION_SEC - secondsLeft}
                max={MIN_WATCH_DURATION_SEC}
                style={
                  {
                    "--m3e-circular-flat-progress-indicator-diameter": "16px",
                    "--m3e-circular-progress-indicator-thickness": "2.5px",
                  } as React.CSSProperties
                }
              />
              <span className="tabular-nums">
                {t.queueCard.waitPrefix} {secondsLeft}
                {t.queueCard.waitSuffix}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onWatchRequiredHint?.()}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#F1F5F9] px-3 text-xs font-semibold text-[#64748B] hover:bg-[#E2E8F0]"
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="truncate">{t.queueCard.watchFirstBtn}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
