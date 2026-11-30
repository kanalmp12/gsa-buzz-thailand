"use client";

import { useEffect, useMemo, useState } from "react";
import { M3eAvatar } from "@m3e/react/avatar";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import {
  M3eCircularProgressIndicator,
  M3eLinearProgressIndicator,
} from "@m3e/react/progress-indicator";
import { CheckCircle2, Clock, ExternalLink, Zap } from "lucide-react";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { useLocale } from "@/components/i18n/LocaleContext";
import {
  SOFT_CAP_BUZZ,
  getClipVideoLinks,
  getInitials,
  platformLabel,
} from "@/lib/buzz";
import { formatUniversityCompact } from "@/lib/universities";
import type { ClipItem } from "@/types/buzz";

const WATCH_DURATION_SECONDS = 25;
const PREF_PLATFORM_STORAGE_KEY = "gsa_buzz_pref_platform";

interface ClipQueueCardProps {
  clip: ClipItem;
  onConfirmClick: (clip: ClipItem) => void;
  onWatchRequiredHint?: () => void;
}

export function ClipQueueCard({
  clip,
  onConfirmClick,
  onWatchRequiredHint,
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

  const [watchStartedAt, setWatchStartedAt] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(WATCH_DURATION_SECONDS);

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
    setWatchStartedAt(null);
    setSecondsLeft(WATCH_DURATION_SECONDS);
  }, [clip.clip_id, links]);

  useEffect(() => {
    if (watchStartedAt === null) return;

    const syncRemaining = () => {
      const elapsedSec = Math.floor((Date.now() - watchStartedAt) / 1000);
      const remaining = Math.max(0, WATCH_DURATION_SECONDS - elapsedSec);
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
  }, [watchStartedAt]);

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
    if (watchStartedAt === null) {
      setWatchStartedAt(Date.now());
      setSecondsLeft(WATCH_DURATION_SECONDS);
    }
  };

  const isBoosted = clip.buzz_count >= SOFT_CAP_BUZZ;
  const isWaiting = watchStartedAt !== null && secondsLeft > 0;
  const isUnlocked = watchStartedAt !== null && secondsLeft === 0;
  const compactUni =
    formatUniversityCompact(clip.creator_university, locale) ||
    clip.creator_university;

  return (
    <div className="queue-card-container h-full">
      <M3eCard
        variant="outlined"
        className="h-full w-full"
        style={
          {
            "--m3e-outlined-card-container-color": "#FFFFFF",
            "--m3e-outlined-card-outline-color": "rgba(26, 26, 24, 0.08)",
          } as React.CSSProperties
        }
      >
        {/* Row 1: Creator Identity + University & single-platform badge */}
        <div slot="header" className="flex flex-col gap-3">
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

            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
              {compactUni ? (
                <span className="thai-safe inline-flex items-center rounded-lg bg-[#F1F1EE] px-2 py-1 text-xs font-medium text-[#1A1A18]">
                  {compactUni}
                </span>
              ) : null}
              {links.length === 1 && activeLink ? (
                <span className="inline-flex items-center gap-2 rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] px-2 py-1 text-xs font-medium text-[#1A1A18]">
                  <PlatformIcon platform={activeLink.platform} className="h-4 w-4 shrink-0" />
                  <span>{platformLabel(activeLink.platform)}</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Row 2: Mission tag, Buzz Meter & Multi-Platform Watch Picker */}
        <div slot="content" className="flex flex-col gap-3">
          <div className="rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#FFFFFF] px-2 py-1 text-xs font-medium text-[#1A1A18]">
                {t.queueCard.missionPrefix}
                {clip.mission_number}
              </span>

              <div className="flex items-center gap-2">
                <Zap
                  className={`h-4 w-4 stroke-[1.5] ${
                    isBoosted ? "text-[#188038]" : "text-[#8A5300]"
                  }`}
                  aria-hidden="true"
                />
                <span className="tabular-nums text-sm font-semibold text-[#1A1A18]">
                  {clip.buzz_count}/{SOFT_CAP_BUZZ} {t.queueCard.buzzUnit}
                </span>
                {isBoosted ? (
                  <span className="rounded-md bg-[#E6F4EA] px-2 py-1 text-xs font-medium text-[#188038]">
                    {t.queueCard.boosted}
                  </span>
                ) : null}
              </div>
            </div>

            <M3eLinearProgressIndicator
              variant="wavy"
              mode="determinate"
              value={Math.min(clip.buzz_count, SOFT_CAP_BUZZ)}
              max={SOFT_CAP_BUZZ}
              className={isBoosted ? "buzz-meter-boosted" : "buzz-meter-active"}
              aria-label={`${t.queueCard.buzzUnit}: ${clip.buzz_count}/${SOFT_CAP_BUZZ}`}
            />
          </div>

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
            {isUnlocked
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

          {isUnlocked ? (
            <M3eButton
              variant="filled"
              onClick={() => onConfirmClick(clip)}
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
                value={WATCH_DURATION_SECONDS - secondsLeft}
                max={WATCH_DURATION_SECONDS}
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
