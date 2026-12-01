"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  Gift,
  Globe2,
  Heart,
  MessageSquareQuote,
  Pause,
  Play,
  ShieldCheck,
  Target,
  Zap,
} from "lucide-react";
import { HoneyIcon, PlatformIcon } from "@/components/icons/PlatformIcons";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { ClipSocial } from "@/components/hub/ClipSocial";
import { useLocale } from "@/components/i18n/LocaleContext";
import {
  BUZZ_MORE_RETRO_POINTS,
  BUZZ_MORE_STANDARD_POINTS,
  CURRENT_CAMPAIGN_WEEK,
  MIN_WATCH_DURATION_SEC,
  formatRelativeBangkok,
  getBuzzPinBountyTier,
  getClipVideoLinks,
  getClipWave,
  getWaveMeta,
  isBountyClip,
  isRetroClip,
  isSameUniversity,
  platformLabel,
} from "@/lib/buzz";
import { buildShadowCopyComment } from "@/lib/shadow-codec";
import { formatUniversityCompact } from "@/lib/universities";
import { getVideoEmbedMeta, type VideoEmbedMeta } from "@/lib/video-embed";
import type { AvatarFrameId } from "@/lib/avatar-frames";
import type { ClipItem, SupportKudosItem, SupportSource } from "@/types/buzz";

const PREF_PLATFORM_STORAGE_KEY = "gsa_buzz_pref_platform";
const resolvedEmbedCache = new Map<string, VideoEmbedMeta>();

interface ClipQueueCardProps {
  clip: ClipItem;
  source?: SupportSource;
  currentCampaignWeek?: number;
  myUniversity?: string | null;
  dailyCapReached?: boolean;
  alreadySupported?: boolean;
  isOwnClip?: boolean;
  peerPreviewMode?: boolean;
  isPriorityUniversity?: boolean;
  vipRemaining?: number | null;
  focusMode?: boolean;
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
 * Always-Full Reels-Style Feed Card:
 * - Renders full vertical video preview immediately (no collapse or view switching)
 * - Auto-resolves shortened TikTok links (vt.tiktok.com / vm.tiktok.com) via /api/resolve-embed
 * - Enforces Strict Visibility Timer (`document.hidden`): ONLY counts time spent away in the external app; pauses immediately if the user returns early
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
  isPriorityUniversity = false,
  vipRemaining = null,
  focusMode = false,
  comments,
  defaultShowPlayer = true,
  onConfirmClick,
  onWatchRequiredHint,
  onDailyCapHint,
}: ClipQueueCardProps) {
  void defaultShowPlayer;
  void comments;
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const links = useMemo(() => getClipVideoLinks(clip), [clip]);

  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [simulatingPeerView, setSimulatingPeerView] =
    useState<boolean>(peerPreviewMode);
  const [copiedShadowComment, setCopiedShadowComment] = useState(false);

  // Strict Visibility Timer (`document.hidden`) refs & state
  const accumulatedAwayMsRef = useRef<number>(0);
  const hiddenSinceRef = useRef<number | null>(null);
  const [hasStartedWatch, setHasStartedWatch] = useState(false);
  const [elapsedAwaySec, setElapsedAwaySec] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(MIN_WATCH_DURATION_SEC);
  const [isCurrentlyHidden, setIsCurrentlyHidden] = useState(false);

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
    accumulatedAwayMsRef.current = 0;
    hiddenSinceRef.current = null;
    setHasStartedWatch(false);
    setElapsedAwaySec(0);
    setSecondsLeft(MIN_WATCH_DURATION_SEC);
    setIsCurrentlyHidden(false);
  }, [clip.clip_id, links]);

  useEffect(() => {
    setSimulatingPeerView(peerPreviewMode);
  }, [peerPreviewMode]);

  // Strict Page Visibility API timer:
  // Automatically arms on the active Focus Clip (so tapping ANYWHERE inside TikTok/IG/YT
  // or leaving the web immediately starts counting the 25s away timer — zero button guesswork!).
  // Pauses IMMEDIATELY when the user switches back to GSA Buzz early.
  const autoArmVisibility =
    focusMode && (!isOwnClip || simulatingPeerView) && !alreadySupported;

  useEffect(() => {
    if (!hasStartedWatch && !autoArmVisibility) return;

    const computeTotalAwayMs = (): number => {
      const runningDelta =
        document.hidden && hiddenSinceRef.current !== null
          ? Math.max(0, Date.now() - hiddenSinceRef.current)
          : 0;
      return accumulatedAwayMsRef.current + runningDelta;
    };

    const syncUI = () => {
      const totalMs = computeTotalAwayMs();
      const totalSec = Math.floor(totalMs / 1000);
      setElapsedAwaySec(totalSec);
      setSecondsLeft(Math.max(0, MIN_WATCH_DURATION_SEC - totalSec));
      setIsCurrentlyHidden(document.hidden);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setHasStartedWatch(true);
        if (hiddenSinceRef.current === null) {
          hiddenSinceRef.current = Date.now();
        }
      } else {
        if (hiddenSinceRef.current !== null) {
          accumulatedAwayMsRef.current += Math.max(
            0,
            Date.now() - hiddenSinceRef.current,
          );
          hiddenSinceRef.current = null;
        }
      }
      syncUI();
    };

    if (document.hidden && hiddenSinceRef.current === null) {
      setHasStartedWatch(true);
      hiddenSinceRef.current = Date.now();
    }
    syncUI();

    const intervalId = window.setInterval(() => {
      if (document.hidden) {
        syncUI();
      }
    }, 500);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [hasStartedWatch, autoArmVisibility]);

  const activeLink = links[selectedIndex] ?? links[0];
  const activeUrl = activeLink?.url ?? clip.video_url;
  const activePlatform = activeLink?.platform ?? clip.platform;
  const activePlatformName = platformLabel(activePlatform);
  const directEmbedMeta = useMemo(
    () => getVideoEmbedMeta(activeUrl, activePlatform),
    [activeUrl, activePlatform],
  );

  const [resolvedMeta, setResolvedMeta] = useState<VideoEmbedMeta | null>(() =>
    resolvedEmbedCache.get(activeUrl) ?? null,
  );
  const [isResolvingEmbed, setIsResolvingEmbed] = useState(false);

  useEffect(() => {
    if (directEmbedMeta.embedUrl) {
      setResolvedMeta(null);
      setIsResolvingEmbed(false);
      return;
    }

    const cached = resolvedEmbedCache.get(activeUrl);
    if (cached) {
      setResolvedMeta(cached);
      setIsResolvingEmbed(false);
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
      setIsResolvingEmbed(false);
      return;
    }

    let cancelled = false;
    setIsResolvingEmbed(true);

    fetch(`/api/resolve-embed?url=${encodeURIComponent(activeUrl)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; embed?: VideoEmbedMeta } | null) => {
        if (cancelled) return;
        if (json?.embed && (json.embed.embedUrl || json.embed.thumbnailUrl)) {
          resolvedEmbedCache.set(activeUrl, json.embed);
          setResolvedMeta(json.embed);
        }
      })
      .catch(() => {
        // Keep clean poster fallback on network error
      })
      .finally(() => {
        if (!cancelled) setIsResolvingEmbed(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeUrl, directEmbedMeta.embedUrl]);

  const embedMeta = resolvedMeta ?? directEmbedMeta;

  const wave = getClipWave(clip.buzz_count);
  const waveMeta = getWaveMeta(wave, locale);
  const compactUni = formatUniversityCompact(clip.creator_university, locale);
  const crossUni =
    Boolean(myUniversity && clip.creator_university) &&
    !isSameUniversity(myUniversity, clip.creator_university);

  const clipMissionWeek = clip.mission_week ?? currentCampaignWeek;
  const isRetroBonus = isRetroClip(clip, currentCampaignWeek);
  const isBounty = isBountyClip(clip);
  const baseBuzzPoints = isRetroBonus
    ? BUZZ_MORE_RETRO_POINTS
    : BUZZ_MORE_STANDARD_POINTS;
  const buzzPinTier =
    vipRemaining !== null && vipRemaining > 0
      ? getBuzzPinBountyTier(vipRemaining)
      : null;
  const standardOrBountyPoints = isBounty ? baseBuzzPoints + 5 : baseBuzzPoints;
  const buzzMorePoints = buzzPinTier
    ? Math.max(standardOrBountyPoints, buzzPinTier.totalPoints)
    : standardOrBountyPoints;

  // Unlimited daily grind — ignore legacy dailyCapReached
  const effectiveCapReached = false && dailyCapReached;
  void onDailyCapHint;

  const isWatchUnlocked = hasStartedWatch && secondsLeft === 0;
  const isPausedEarly =
    hasStartedWatch && secondsLeft > 0 && !isCurrentlyHidden;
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

  const handleOpenRealApp = () => {
    if (!hasStartedWatch) {
      setHasStartedWatch(true);
    }
  };

  const handleConfirmButtonClick = () => {
    if (isOwnClip && simulatingPeerView) {
      onConfirmClick(
        clip,
        Math.max(MIN_WATCH_DURATION_SEC, elapsedAwaySec),
        source,
      );
      return;
    }
    if (isOwnClip || alreadySupported) return;
    if (!isWatchUnlocked) {
      onWatchRequiredHint?.();
      return;
    }
    onConfirmClick(
      clip,
      Math.max(MIN_WATCH_DURATION_SEC, elapsedAwaySec),
      source,
    );
  };

  const stagePrompt = clip.help_prompt?.trim();
  const showPeerActionControls = !isOwnClip || simulatingPeerView;
  const canRenderEmbed = Boolean(embedMeta.embedUrl);

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.08)] transition-[border-color,box-shadow] duration-200 ${
        alreadySupported && !simulatingPeerView
          ? "border-[#E2E8F0] opacity-75"
          : vipRemaining !== null
            ? "border-[#FBBC04] shadow-[0_8px_28px_-12px_rgba(251,188,4,0.35)]"
            : isBounty || isRetroBonus
              ? "border-[#F5B400]/75 hover:shadow-[0_8px_24px_-10px_rgba(245,180,0,0.28)]"
              : "border-[#E2E8F0] hover:border-[#CBD5E1] hover:shadow-[0_8px_24px_-10px_rgba(15,23,42,0.12)]"
      }`}
    >
      {/* 1. Top Compact Creator + Bounty/Priority/VIP Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar
            src={clip.creator_avatar_url}
            name={clip.creator_name}
            size="md"
            frame={(clip.creator_frame as AvatarFrameId | undefined) ?? "none"}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="thai-safe truncate text-sm font-semibold text-[#0F172A]">
                {clip.creator_name}
              </p>
              {clip.is_shadow_boost ? (
                <span className="thai-safe inline-flex shrink-0 items-center gap-1 rounded-full border border-black/5 bg-[#FAF9F6] px-2.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                  <Gift className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                  <span>
                    {isTh
                      ? "เพื่อนแอบช่วยดัน (รอเจ้าตัวมารับสิทธิ์)"
                      : "Friend-Boosted (Unclaimed)"}
                  </span>
                </span>
              ) : null}
              {isPriorityUniversity ? (
                <span className="thai-safe inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#E8F0FE] px-2 py-0.5 text-[10px] font-semibold text-[#174EA6]">
                  <ShieldCheck className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                  <span>+Priority</span>
                </span>
              ) : null}
              {crossUni ? (
                <span className="thai-safe inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#E6F4EA] px-1.5 py-0.5 text-[10px] font-semibold text-[#137333]">
                  <Globe2 className="h-2.5 w-2.5 stroke-[2]" aria-hidden="true" />
                  <span>{t.queueCard.crossUniBadge}</span>
                </span>
              ) : null}
            </div>
            <p className="tabular-nums truncate text-[11px] text-[#64748B]">
              {compactUni || clip.creator_gsa_id} · W{clipMissionWeek} #{clip.mission_number}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {buzzPinTier ? (
            <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-[#FBBC04] px-2.5 py-1 text-[11px] font-extrabold text-[#451A03] shadow-xs">
              <Flame className="h-3 w-3 shrink-0 stroke-[2.4]" aria-hidden="true" />
              <span>{isTh ? buzzPinTier.shortTh : buzzPinTier.shortEn}</span>
            </span>
          ) : isBounty ? (
            <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-[#FEF7E0] px-2.5 py-1 text-[11px] font-semibold text-[#9A4A00] ring-1 ring-[#FBBC04]/60">
              <Target className="h-3 w-3 shrink-0 stroke-[2.2]" aria-hidden="true" />
              <span>Bounty · +{buzzMorePoints} pts</span>
            </span>
          ) : (
            <span
              className={`tabular-nums inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                isRetroBonus
                  ? "bg-[#FEF7E0] text-[#9A4A00] ring-1 ring-[#FBBC04]/50"
                  : "bg-[#F0F7FF] text-[#174EA6]"
              }`}
            >
              <Zap className="h-3 w-3 shrink-0 stroke-[2]" aria-hidden="true" />
              <span>+{buzzMorePoints} pts</span>
            </span>
          )}
        </div>
      </div>

      {/* 2. Always-Full Vertical Video Stage (Never Collapsed, Zero Fold Button) */}
      <div className="relative bg-[#0F172A]">
        {canRenderEmbed && embedMeta.embedUrl ? (
          <div
            className={`relative w-full bg-black ${
              focusMode
                ? "aspect-[9/16] min-h-[540px] max-h-[760px] sm:min-h-[620px]"
                : "aspect-[9/16] min-h-[480px] max-h-[680px]"
            }`}
          >
            <iframe
              src={embedMeta.embedUrl}
              title={`Mission #${clip.mission_number} video`}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
            />
            {showPeerActionControls && !alreadySupported ? (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-black/65 via-black/20 to-transparent px-3 pb-4 pt-10">
                <a
                  href={activeLink?.url ?? clip.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleOpenRealApp}
                  aria-label={isTh ? `เปิดดูใน ${activePlatformName} แล้วเม้นต์จริง` : `Watch & comment in ${activePlatformName}`}
                  className="pointer-events-auto thai-safe inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-white/95 px-5 text-xs font-semibold text-[#0F172A] shadow-lg transition-colors hover:bg-white sm:text-sm"
                >
                  {hasStartedWatch ? (
                    isWatchUnlocked ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#188038]" aria-hidden="true" />
                        <span>{isTh ? "ครบ 25 วิแล้ว · กดส่ง Buzz ด้านล่าง" : "25s complete · send Buzz below"}</span>
                      </>
                    ) : (
                      <>
                        <Clock className="h-4 w-4 shrink-0 text-[#1A73E8]" aria-hidden="true" />
                        <span className="tabular-nums">
                          {isTh ? `เหลือ ${secondsLeft} วิ · เปิดดูต่อใน ${activePlatformName}` : `${secondsLeft}s left · continue in ${activePlatformName}`}
                        </span>
                      </>
                    )
                  ) : (
                    <>
                      <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                      <span>
                        {isTh
                          ? `เปิดใน ${activePlatformName} (ดู 25 วิ + เม้นต์ในแอปจริง)`
                          : `Open ${activePlatformName} (25s + comment in app)`}
                      </span>
                    </>
                  )}
                </a>
              </div>
            ) : null}
          </div>
        ) : (
          /* Tap-Anywhere Video Poster Fallback (opens real app & starts 25s timer immediately) */
          <a
            href={activeLink?.url ?? clip.video_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleOpenRealApp}
            aria-label={isTh ? `แตะเพื่อดูใน ${activePlatformName}` : `Tap to watch in ${activePlatformName}`}
            className={`relative flex cursor-pointer flex-col justify-between bg-[#0F172A] p-5 text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1A73E8] ${
              focusMode ? "min-h-[460px] sm:min-h-[520px]" : "min-h-[380px]"
            }`}
          >
            {embedMeta.thumbnailUrl ? (
              <img
                src={embedMeta.thumbnailUrl}
                alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
              />
            ) : null}

            <div className="relative z-10 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                <PlatformIcon platform={activePlatform} className="h-3.5 w-3.5" />
                <span>{activePlatformName}</span>
              </span>
              {isResolvingEmbed ? (
                <span className="thai-safe inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white/90">
                  <span>{isTh ? "กำลังโหลดวิดีโอ..." : "Loading video..."}</span>
                </span>
              ) : null}
            </div>

            <div className="relative z-10 my-4 flex flex-col items-center gap-3 text-center">
              <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#0F172A] shadow-lg transition-transform group-hover:scale-105">
                <Play className="ml-0.5 h-7 w-7 fill-current" aria-hidden="true" />
              </span>
              <span className="thai-safe inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/95 px-4 text-xs font-semibold text-[#0F172A] shadow">
                {hasStartedWatch
                  ? isWatchUnlocked
                    ? isTh
                      ? "ดูครบแล้ว กดส่ง Buzz ด้านล่าง"
                      : "Done — send Buzz below"
                    : isTh
                      ? `เหลือ ${secondsLeft} วิ · แตะเพื่อดูต่อ`
                      : `${secondsLeft}s left · tap to continue`
                  : isTh
                    ? `แตะที่คลิปเพื่อเปิดใน ${activePlatformName} (25 วิ)`
                    : `Tap clip to watch in ${activePlatformName} (25s)`}
              </span>
              {stagePrompt ? (
                <p className="thai-safe line-clamp-2 max-w-[30ch] text-xs font-medium text-white/85">
                  “{stagePrompt}”
                </p>
              ) : null}
            </div>

            <div className="relative z-10 flex items-center justify-between text-[11px] text-white/75">
              <span>{waveMeta.shortLabel}</span>
              <span className="tabular-nums">
                {waveMeta.nextThreshold
                  ? `${clip.buzz_count}/${waveMeta.nextThreshold} Buzz`
                  : `${clip.buzz_count} Buzz`}
              </span>
            </div>
          </a>
        )}

        {/* Thin Buzz Wave Progress Bar */}
        <div className="h-[3px] w-full bg-[#E2E8F0]" aria-hidden="true">
          <div
            className={`h-full transition-[width] duration-300 ${
              wave >= 2 ? "bg-[#34A853]" : "bg-[#FBBC04]"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* 3. Card Body: Prompt + Wave/Honey Meta + Step-by-Step Engagement */}
      <div className="flex flex-col gap-3 p-3.5">
        {/* Creator Prompt + Compact Meta Row */}
        {stagePrompt && canRenderEmbed ? (
          <div className="flex items-start gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]">
            <MessageSquareQuote
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1A73E8] stroke-[1.75]"
              aria-hidden="true"
            />
            <p className="thai-safe line-clamp-2 leading-snug">{stagePrompt}</p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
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
            <span className="tabular-nums font-semibold text-[#475569]">
              {waveMeta.nextThreshold
                ? `${clip.buzz_count}/${waveMeta.nextThreshold} Buzz`
                : `${clip.buzz_count} Buzz`}
            </span>
          </div>

          {source === "QUEUE" && hasHoneyBudget ? (
            <span className="tabular-nums inline-flex items-center gap-1 font-semibold text-[#9A4A00]">
              <HoneyIcon className="h-3.5 w-3.5" />
              <span>
                {bestRemaining > 0
                  ? isTh
                    ? "ลุ้น +3 Honey"
                    : "Up to +3 Honey"
                  : isTh
                    ? `ลุ้น +1 Honey`
                    : "+1 Honey"}
              </span>
            </span>
          ) : null}
        </div>

        {/* Multi-Platform Switcher */}
        {links.length > 1 ? (
          <div
            role="group"
            aria-label={isTh ? "สลับแพลตฟอร์ม" : "Switch platform"}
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
                  className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                    isSelected
                      ? "bg-[#0F172A] text-white"
                      : "bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]"
                  }`}
                >
                  <PlatformIcon platform={item.platform} className="h-3 w-3 shrink-0" />
                  <span>{platformLabel(item.platform)}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <ClipSocial
          clipId={clip.clip_id}
          isOwnClip={isOwnClip}
          clipLabel={`W${clipMissionWeek} #${clip.mission_number}`}
          bestRemaining={clip.best_feedback_remaining}
          tipRemaining={clip.helpful_tip_remaining}
        />

        {/* Step-by-Step Engagement Controls */}
        {!showPeerActionControls ? (
          <a
            href={activeLink?.url ?? clip.video_url}
            target="_blank"
            rel="noopener noreferrer"
            className="taste-btn thai-safe inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            <ExternalLink className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
            <span>
              {isTh
                ? `เปิดคลิปในแอป ${activePlatformName}`
                : `Open clip in ${activePlatformName}`}
            </span>
          </a>
        ) : alreadySupported ? (
          <div className="flex items-center justify-between gap-2">
            <a
              href={activeLink?.url ?? clip.video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="thai-safe inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#475569] hover:text-[#0F172A]"
            >
              <ExternalLink className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
              <span>{activePlatformName}</span>
            </a>
            <span className="thai-safe inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#E6F4EA] px-3.5 text-xs font-semibold text-[#137333]">
              <CheckCircle2 className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>{t.hub.waveSupportedBadge}</span>
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {/* Shadow Boost 1-Click Copy Comment Helper */}
            {clip.is_shadow_boost && clip.shadow_claim_slug ? (
              <div className="flex flex-col gap-2 rounded-xl border border-black/[0.06] bg-[#FAF9F6] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="thai-safe text-[11px] font-semibold text-[#92400E]">
                    {isTh
                      ? "คัดลอกคอมเมนต์นี้ไปแปะใต้คลิปเพื่อนเพื่อชวนมารับแต้ม"
                      : "Copy this comment to invite your friend to claim their Buzz"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const origin =
                        typeof window !== "undefined"
                          ? window.location.origin
                          : "https://gsa-buzz-thailand.vercel.app";
                      const claimUrl = `${origin}/claim/${encodeURIComponent(clip.shadow_claim_slug || "")}`;
                      const text = buildShadowCopyComment(
                        Math.max(1, clip.buzz_count),
                        claimUrl,
                      );
                      navigator.clipboard?.writeText(text).catch(() => {});
                      setCopiedShadowComment(true);
                      window.setTimeout(
                        () => setCopiedShadowComment(false),
                        2200,
                      );
                    }}
                    className="thai-safe inline-flex shrink-0 items-center gap-1 rounded-full bg-[#111315] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1E293B]"
                  >
                    {copiedShadowComment ? (
                      <Check className="h-3 w-3 stroke-[2.2]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                    )}
                    <span>
                      {copiedShadowComment
                        ? isTh
                          ? "คัดลอกแล้ว"
                          : "Copied"
                        : isTh
                          ? "คัดลอกคอมเมนต์"
                          : "Copy comment"}
                    </span>
                  </button>
                </div>
                <p className="thai-safe line-clamp-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-[#475569] ring-1 ring-black/5">
                  {buildShadowCopyComment(
                    Math.max(1, clip.buzz_count),
                    `https://gsa-buzz-thailand.vercel.app/claim/${clip.shadow_claim_slug}`,
                  )}
                </p>
              </div>
            ) : null}

            {/* Paused Early Warning (Strict Visibility Timer) */}
            {isPausedEarly ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#FBBC04]/60 bg-[#FFFBEB] px-2.5 py-1.5 text-[11px] font-semibold text-[#9A4A00]">
                <span className="thai-safe inline-flex items-center gap-1.5">
                  <Pause className="h-3 w-3 shrink-0 stroke-[2.2]" aria-hidden="true" />
                  <span>
                    {isTh
                      ? `หยุดนับเวลา (เหลือ ${secondsLeft} วิ) — กลับไปดูในแอปจริงต่อ`
                      : `Paused (${secondsLeft}s left) — switch back to real app`}
                  </span>
                </span>
                <span className="tabular-nums">{watchProgressPercent}%</span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={handleConfirmButtonClick}
                aria-disabled={!isWatchUnlocked || effectiveCapReached}
                className={`taste-btn thai-safe inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
                  effectiveCapReached
                    ? "border border-[#E2E8F0] bg-[#F1F5F9] text-[#64748B]"
                    : isWatchUnlocked || (isOwnClip && simulatingPeerView)
                      ? "bg-[#188038] text-white shadow-[0_2px_8px_rgba(24,128,56,0.28)] hover:bg-[#137333]"
                      : isPausedEarly
                        ? "border border-[#FBBC04] bg-[#FEF7E0] text-[#451A03]"
                        : "border border-[#E2E8F0] bg-[#F1F5F9] text-[#64748B]"
                }`}
              >
                {effectiveCapReached ? (
                  <>
                    <Clock className="h-3.5 w-3.5 shrink-0 stroke-[1.75]" aria-hidden="true" />
                    <span>Cap</span>
                  </>
                ) : isPausedEarly ? (
                  <>
                    <Pause className="h-3.5 w-3.5 shrink-0 stroke-[2]" aria-hidden="true" />
                    <span className="tabular-nums">
                      {isTh ? `รออีก ${secondsLeft} วิ` : `${secondsLeft}s left`}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 stroke-[2]" aria-hidden="true" />
                    <span className="truncate">
                      {isOwnClip && simulatingPeerView
                        ? isTh
                          ? "ทดลองคอมเมนต์"
                          : "Test comment"
                        : isWatchUnlocked
                          ? buzzPinTier
                            ? isTh
                              ? `ยืนยัน & รับ +${buzzMorePoints} PTS (โบนัส Buzz Pin!)`
                              : `Verify & Claim +${buzzMorePoints} PTS (Buzz Pin!)`
                            : isTh
                              ? "ยืนยัน & ส่ง Buzz"
                              : "Verify & Buzz"
                          : buzzPinTier
                            ? isTh
                              ? `แตะคลิปด้านบนก่อน เพื่อรับ +${buzzMorePoints} PTS`
                              : `Tap clip first to claim +${buzzMorePoints} PTS`
                            : isTh
                              ? "แตะคลิปด้านบนก่อน แล้วส่ง Buzz"
                              : "Tap the clip first, then send Buzz"}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
