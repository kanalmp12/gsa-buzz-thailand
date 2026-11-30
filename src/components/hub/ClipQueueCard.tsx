"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { M3eAvatar } from "@m3e/react/avatar";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import {
  M3eCircularProgressIndicator,
  M3eLinearProgressIndicator,
} from "@m3e/react/progress-indicator";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe2,
  MessageSquareQuote,
  Zap,
} from "lucide-react";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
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
  onConfirmClick: (clip: ClipItem, watchDurationSec: number, source: SupportSource) => void;
  onWatchRequiredHint?: () => void;
  onDailyCapHint?: () => void;
}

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

  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    try {
      const savedPref = window.localStorage.getItem(PREF_PLATFORM_STORAGE_KEY);
      if (savedPref) {
        const idx = links.findIndex((item) => item.platform === savedPref);
        if (idx >= 0) return idx;
      }
    } catch {
      // Ignore storage access errors.
    }
    return 0;
  });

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
      // Ignore storage access errors.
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
    Boolean(myUniversity) && !isSameUniversity(myUniversity, clip.creator_university);
  const isWaiting = hasStartedWatch && secondsLeft > 0;
  const isUnlocked = hasStartedWatch && secondsLeft === 0;
  const compactUni =
    formatUniversityCompact(clip.creator_university, locale) ||
    clip.creator_university;

  const bestRemaining = clip.best_feedback_remaining ?? 1;
  const tipRemaining = clip.helpful_tip_remaining ?? 2;
  const hasHoneyBudget = bestRemaining > 0 || tipRemaining > 0;

  const progressMax = waveMeta.nextThreshold ?? Math.max(clip.buzz_count, 30);
  const progressValue = waveMeta.nextThreshold
    ? Math.min(clip.buzz_count, waveMeta.nextThreshold)
    : progressMax;

  return (
    <div className="queue-card-container h-full">
      <M3eCard
        variant="outlined"
        className="h-full w-full"
        style={
          {
            "--m3e-outlined-card-container-color": "#FFFFFF",
            "--m3e-outlined-card-outline-color": isRetroBonus
              ? "rgba(251, 188, 4, 0.55)"
              : "rgba(26, 26, 24, 0.08)",
          } as React.CSSProperties
        }
      >
        {/* Row 1: Creator Identity + University & Cross-Uni Badge */}
        <div slot="header" className="flex flex-col gap-2.5">
          {isRetroBonus ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FBBC04]/50 bg-[#FEF7E0] px-2.5 py-1 text-[11px] font-bold text-[#B45309]">
              <span>⚡ Retro 1.5x Buzz More</span>
              <span className="tabular-nums">
                Week {clipMissionWeek} · +{buzzMorePoints} pts
              </span>
            </div>
          ) : null}

          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <M3eAvatar
                style={
                  {
                    "--m3e-avatar-color": "#E8F0FE",
                    "--m3e-avatar-label-color": "#174EA6",
                    "--m3e-avatar-size": "40px",
                  } as React.CSSProperties
                }
              >
                {getInitials(clip.creator_name)}
              </M3eAvatar>
              <div className="min-w-0">
                <p className="thai-safe truncate text-base font-semibold text-[#1A1A18]">
                  {clip.creator_name}
                </p>
                <p className="tabular-nums text-xs font-medium text-[#575752]">
                  {clip.creator_gsa_id}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
              {isCrossUni ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#E6F4EA] px-2 py-1 text-[11px] font-semibold text-[#188038]">
                  <Globe2 className="h-3 w-3 stroke-[1.75]" aria-hidden="true" />
                  <span className="thai-safe">{t.queueCard.crossUniBadge}</span>
                </span>
              ) : null}
              {compactUni ? (
                <span className="thai-safe inline-flex items-center rounded-lg bg-[#F1F1EE] px-2 py-1 text-xs font-medium text-[#1A1A18]">
                  {compactUni}
                </span>
              ) : null}
              {links.length === 1 && activeLink ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] px-2 py-1 text-xs font-medium text-[#1A1A18]">
                  <PlatformIcon platform={activeLink.platform} className="h-3.5 w-3.5 shrink-0" />
                  <span>{platformLabel(activeLink.platform)}</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Row 2: 4-Wave Meter, Creator Help Prompt, Honey Budget & Platform Picker */}
        <div slot="content" className="flex flex-col gap-3">
          <div className="rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="tabular-nums inline-flex items-center rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#FFFFFF] px-2 py-0.5 text-xs font-medium text-[#1A1A18]">
                  W{clipMissionWeek} · {t.queueCard.missionPrefix}
                  {clip.mission_number}
                </span>
                <span
                  className="thai-safe inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: waveMeta.badgeBg,
                    color: waveMeta.badgeText,
                  }}
                >
                  {waveMeta.shortLabel}
                </span>
                <span className="tabular-nums inline-flex items-center rounded-lg bg-[#E8F0FE] px-2 py-0.5 text-[11px] font-semibold text-[#1A73E8]">
                  +{buzzMorePoints} Buzz More
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <Zap
                  className={`h-4 w-4 stroke-[1.5] ${
                    wave >= 2 ? "text-[#188038]" : "text-[#8A5300]"
                  }`}
                  aria-hidden="true"
                />
                <span className="tabular-nums text-sm font-semibold text-[#1A1A18]">
                  {waveMeta.nextThreshold
                    ? `${clip.buzz_count}/${waveMeta.nextThreshold}`
                    : `${clip.buzz_count}`}{" "}
                  {t.queueCard.buzzUnit}
                </span>
              </div>
            </div>

            <M3eLinearProgressIndicator
              variant="wavy"
              mode="determinate"
              value={progressValue}
              max={progressMax}
              className={wave >= 2 ? "buzz-meter-boosted" : "buzz-meter-active"}
              aria-label={`${waveMeta.label}: ${clip.buzz_count} ${t.queueCard.buzzUnit}`}
            />
          </div>

          {/* Creator Help Prompt */}
          {clip.help_prompt && clip.help_prompt.trim().length > 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-[#1A73E8]/20 bg-[#E8F0FE]/60 px-3 py-2.5">
              <MessageSquareQuote
                className="mt-0.5 h-4 w-4 shrink-0 text-[#174EA6] stroke-[1.75]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="thai-safe text-[11px] font-semibold text-[#174EA6]">
                  {t.queueCard.helpPromptLabel}
                </p>
                <p className="thai-safe break-words text-sm font-medium text-[#1A1A18]">
                  {clip.help_prompt}
                </p>
              </div>
            </div>
          ) : null}

          {/* Honey Bounty (Queue) vs Directory Non-Eligible Notice */}
          {source === "DIRECTORY" ? (
            <div className="thai-safe rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#F1F1EE] px-2.5 py-1.5 text-xs text-[#575752]">
              {t.queueCard.directoryNoHoney}
            </div>
          ) : hasHoneyBudget ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FBBC04]/35 bg-[#FEF7E0]/70 px-2.5 py-1.5 text-xs text-[#291F00]">
              <span className="thai-safe font-medium text-[#8A5300]">
                🍯 {t.queueCard.honeyQuotaPrefix}
              </span>
              <span className="tabular-nums font-semibold">
                👑 {bestRemaining}/1 (+3) · 💡 {tipRemaining}/2 (+1)
              </span>
            </div>
          ) : null}

          {links.length > 1 ? (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[#7A7A74]">
                {t.queueCard.availableOn}
              </span>
              <div
                role="radiogroup"
                aria-label={t.queueCard.availableOn}
                className="flex flex-wrap items-center gap-2"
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
                      className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                        isSelected
                          ? "border-[#1A73E8] bg-[#E8F0FE] text-[#174EA6]"
                          : "border-[rgba(26,26,24,0.1)] bg-[#F7F7F5] text-[#575752] hover:bg-[#ECECE8]"
                      }`}
                    >
                      <PlatformIcon platform={link.platform} className="h-4 w-4 shrink-0" />
                      <span>{platformLabel(link.platform)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <p className="thai-safe text-xs text-[#575752]">
            {alreadySupported
              ? t.hub.waveSupportedBadge
              : isOwnClip
                ? t.hub.waveOwnBadge
                : dailyCapReached
                  ? t.queueCard.helperDailyCapped
                  : isUnlocked
                    ? t.queueCard.helperUnlocked
                    : isWaiting
                      ? t.queueCard.helperWaiting
                      : t.queueCard.helperIdle}
          </p>
        </div>

        {/* Row 3: 2-Step Anti-Cheat Action Footer */}
        <div
          slot="actions"
          className="grid w-full grid-cols-1 gap-3 @[340px]:grid-cols-2"
        >
          <M3eButton
            variant="tonal"
            href={activeLink?.url ?? clip.video_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleWatchClick}
            className="min-h-[48px] w-full"
          >
            <span
              slot="icon"
              className="inline-flex items-center justify-center"
              aria-hidden="true"
            >
              <PlatformIcon
                platform={activeLink?.platform ?? clip.platform}
                className="h-4 w-4 shrink-0"
              />
            </span>
            {t.queueCard.watchPrefix}{" "}
            {platformLabel(activeLink?.platform ?? clip.platform)}
            <ExternalLink
              slot="trailing-icon"
              className="h-4 w-4 stroke-[1.5]"
              aria-hidden="true"
            />
          </M3eButton>

          {alreadySupported ? (
            <M3eButton
              variant="tonal"
              disabled
              className="min-h-[48px] w-full"
            >
              <CheckCircle2 slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              {t.hub.waveSupportedBadge}
            </M3eButton>
          ) : isOwnClip ? (
            <M3eButton
              variant="outlined"
              disabled
              className="min-h-[48px] w-full"
            >
              {t.hub.waveOwnBadge}
            </M3eButton>
          ) : dailyCapReached ? (
            <M3eButton
              variant="filled"
              disabledInteractive
              className="min-h-[48px] w-full opacity-60"
              onClick={() => onDailyCapHint?.()}
            >
              <Clock slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              {t.queueCard.dailyCapBtn}
            </M3eButton>
          ) : isUnlocked ? (
            <M3eButton
              variant="filled"
              onClick={handleConfirm}
              className="buzz-btn-unlocked expressive-motion min-h-[48px] w-full"
            >
              <CheckCircle2
                slot="icon"
                className="h-4 w-4 stroke-[1.5]"
                aria-hidden="true"
              />
              {t.queueCard.confirmBtn}
            </M3eButton>
          ) : isWaiting ? (
            <M3eButton
              variant="filled"
              disabledInteractive
              className="buzz-btn-waiting expressive-motion min-h-[48px] w-full"
              onClick={() => onWatchRequiredHint?.()}
            >
              <M3eCircularProgressIndicator
                slot="icon"
                variant="flat"
                indeterminate={false}
                value={MIN_WATCH_DURATION_SEC - secondsLeft}
                max={MIN_WATCH_DURATION_SEC}
                style={
                  {
                    "--m3e-circular-flat-progress-indicator-diameter": "18px",
                    "--m3e-circular-progress-indicator-thickness": "2.5px",
                  } as React.CSSProperties
                }
              />
              <span className="tabular-nums">
                {t.queueCard.waitPrefix} {secondsLeft}
                {t.queueCard.waitSuffix}
              </span>
            </M3eButton>
          ) : (
            <M3eButton
              variant="filled"
              disabledInteractive
              className="min-h-[48px] w-full opacity-60"
              onClick={() => onWatchRequiredHint?.()}
            >
              <Clock slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              {t.queueCard.watchFirstBtn}
            </M3eButton>
          )}
        </div>
      </M3eCard>
    </div>
  );
}
