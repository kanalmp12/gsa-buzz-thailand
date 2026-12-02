"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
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
  getClipVideoLinks,
  getClipWave,
  getWaveMeta,
  isBountyClip,
  isRetroClip,
  isSameUniversity,
  platformLabel,
} from "@/lib/buzz";
import { buildShadowCopyComment } from "@/lib/shadow-codec";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import { useAppShell } from "@/components/shell/AppShellContext";
import { formatUniversityCompact } from "@/lib/universities";
import { getVideoEmbedMeta, type VideoEmbedMeta } from "@/lib/video-embed";
import {
  MAX_SINGLE_AWAY_MS,
  isPageTrulyAway,
  readWatchState,
  requestBuzzWatchSession,
  writeWatchState,
} from "@/lib/watch-timer";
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
    watchSessionId: string,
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
  const { profile, equippedFrame, showToast } = useAppShell();
  const links = useMemo(() => getClipVideoLinks(clip), [clip]);

  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [simulatingPeerView, setSimulatingPeerView] =
    useState<boolean>(peerPreviewMode);
  const [copiedShadowComment, setCopiedShadowComment] = useState(false);

  // Freeze-proof & reload-proof away-time tracking (shared via sessionStorage)
  const hasStartedWatchRef = useRef<boolean>(false);
  const accumulatedAwayMsRef = useRef<number>(0);
  const awaySinceRef = useRef<number | null>(null);
  const lastOpenClickAtRef = useRef<number | null>(null);
  const serverWatchSessionIdRef = useRef<string | null>(null);
  const serverWatchSessionStartedAtRef = useRef<number | null>(null);
  const watchSessionRequestRef = useRef<Promise<void> | null>(null);
  const sawTrulyAwayRef = useRef<boolean>(false);
  const iframeFocusedAtRef = useRef<number | null>(null);
  const lastTickAtRef = useRef<number>(Date.now());
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [hasStartedWatch, setHasStartedWatch] = useState(false);
  const [elapsedAwaySec, setElapsedAwaySec] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(MIN_WATCH_DURATION_SEC);
  const [isCurrentlyHidden, setIsCurrentlyHidden] = useState(false);

  // Restore saved platform preference (independent from watch timer)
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
  }, [clip.clip_id, links]);

  // Hydrate or reset watch state strictly when clip.clip_id changes
  useEffect(() => {
    const saved = readWatchState(clip.clip_id);
    serverWatchSessionIdRef.current = saved?.serverSessionId ?? null;
    serverWatchSessionStartedAtRef.current = saved?.serverSessionStartedAt ?? null;
    if (saved && saved.started) {
      let acc = saved.accumulatedMs;
      let awaySince = saved.awaySince;
      let sawAway = awaySince !== null;

      if (awaySince !== null && !isPageTrulyAway()) {
        acc += Math.min(MAX_SINGLE_AWAY_MS, Math.max(0, Date.now() - awaySince));
        awaySince = null;
        sawAway = false;
        writeWatchState(clip.clip_id, {
          started: true,
          accumulatedMs: acc,
          awaySince: null,
          lastOpenClickAt: saved.lastOpenClickAt,
        });
      }

      const totalMs =
        acc +
        (awaySince !== null
          ? Math.min(MAX_SINGLE_AWAY_MS, Math.max(0, Date.now() - awaySince))
          : 0);
      const totalSec = Math.floor(totalMs / 1000);

      hasStartedWatchRef.current = true;
      accumulatedAwayMsRef.current = acc;
      awaySinceRef.current = awaySince;
      lastOpenClickAtRef.current = saved.lastOpenClickAt;
      sawTrulyAwayRef.current = sawAway;
      setHasStartedWatch(true);
      setElapsedAwaySec(totalSec);
      setSecondsLeft(Math.max(0, MIN_WATCH_DURATION_SEC - totalSec));
      setIsCurrentlyHidden(isPageTrulyAway());
      return;
    }

    hasStartedWatchRef.current = false;
    accumulatedAwayMsRef.current = 0;
    awaySinceRef.current = null;
    lastOpenClickAtRef.current = null;
    serverWatchSessionIdRef.current = null;
    serverWatchSessionStartedAtRef.current = null;
    sawTrulyAwayRef.current = false;
    iframeFocusedAtRef.current = null;
    setHasStartedWatch(false);
    setElapsedAwaySec(0);
    setSecondsLeft(MIN_WATCH_DURATION_SEC);
    setIsCurrentlyHidden(false);
  }, [clip.clip_id]);

  useEffect(() => {
    setSimulatingPeerView(peerPreviewMode);
  }, [peerPreviewMode]);

  // Freeze-proof real-app timer (captures direct links, iframe Watch-on-Instagram,
  // mobile OS app-switches, and browser suspension)
  useEffect(() => {
    const persistState = () => {
      writeWatchState(clip.clip_id, {
        started: hasStartedWatchRef.current,
        accumulatedMs: accumulatedAwayMsRef.current,
        awaySince: awaySinceRef.current,
        lastOpenClickAt: lastOpenClickAtRef.current,
      });
    };

    const computeTotalAwayMs = (): number => {
      const runningDelta =
        awaySinceRef.current !== null && (isPageTrulyAway() || sawTrulyAwayRef.current)
          ? Math.min(MAX_SINGLE_AWAY_MS, Math.max(0, Date.now() - awaySinceRef.current))
          : 0;
      return accumulatedAwayMsRef.current + runningDelta;
    };

    const syncUI = () => {
      const totalMs = computeTotalAwayMs();
      const totalSec = Math.floor(totalMs / 1000);
      setElapsedAwaySec(totalSec);
      setSecondsLeft(Math.max(0, MIN_WATCH_DURATION_SEC - totalSec));
      setIsCurrentlyHidden(isPageTrulyAway());
    };

    const beginAway = (now: number) => {
      hasStartedWatchRef.current = true;
      setHasStartedWatch(true);
      sawTrulyAwayRef.current = true;
      if (awaySinceRef.current === null) {
        awaySinceRef.current = now;
      }
      persistState();
      syncUI();
    };

    const flushAwayTime = (now: number) => {
      if (awaySinceRef.current === null) return;
      accumulatedAwayMsRef.current += Math.min(
        MAX_SINGLE_AWAY_MS,
        Math.max(0, now - awaySinceRef.current),
      );
      awaySinceRef.current = null;
      sawTrulyAwayRef.current = false;
      persistState();
      syncUI();
    };

    const wasLikelyIframeInteraction = (now: number): boolean => {
      try {
        if (iframeRef.current && document.activeElement === iframeRef.current) {
          iframeFocusedAtRef.current = now;
          return true;
        }
      } catch {
        // Ignore cross-origin checks
      }
      return (
        iframeFocusedAtRef.current !== null &&
        now - iframeFocusedAtRef.current < 10000
      );
    };

    const handleVisibilityChange = () => {
      const now = Date.now();
      if (document.hidden) {
        if (hasStartedWatchRef.current || wasLikelyIframeInteraction(now)) {
          beginAway(now);
        }
      } else if (awaySinceRef.current !== null) {
        flushAwayTime(now);
      } else {
        syncUI();
      }
    };

    let blurCheckTimer: number | null = null;
    const handleWindowBlur = () => {
      const now = Date.now();
      const fromIframe = wasLikelyIframeInteraction(now);
      if (blurCheckTimer !== null) {
        window.clearTimeout(blurCheckTimer);
      }
      blurCheckTimer = window.setTimeout(() => {
        blurCheckTimer = null;
        if (isPageTrulyAway() && (hasStartedWatchRef.current || fromIframe)) {
          beginAway(now);
        }
      }, 80);
    };

    const handleWindowFocusOrPageShow = () => {
      if (blurCheckTimer !== null) {
        window.clearTimeout(blurCheckTimer);
        blurCheckTimer = null;
      }
      const now = Date.now();
      if (awaySinceRef.current !== null && !isPageTrulyAway()) {
        flushAwayTime(now);
      } else {
        syncUI();
      }
    };

    const handlePageHide = () => {
      const now = Date.now();
      if (hasStartedWatchRef.current || wasLikelyIframeInteraction(now)) {
        beginAway(now);
      }
    };

    lastTickAtRef.current = Date.now();
    syncUI();

    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const tickGap = now - lastTickAtRef.current;
      lastTickAtRef.current = now;

      if (awaySinceRef.current !== null) {
        if (isPageTrulyAway()) {
          sawTrulyAwayRef.current = true;
          syncUI();
        } else if (tickGap > 2000 || sawTrulyAwayRef.current) {
          flushAwayTime(now);
        } else if (
          lastOpenClickAtRef.current !== null &&
          now - lastOpenClickAtRef.current > 1500
        ) {
          awaySinceRef.current = null;
          persistState();
          syncUI();
        }
      } else if (hasStartedWatchRef.current && isPageTrulyAway()) {
        beginAway(now);
      }
    }, 500);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("pageshow", handleWindowFocusOrPageShow);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("focus", handleWindowFocusOrPageShow);
    return () => {
      if (blurCheckTimer !== null) {
        window.clearTimeout(blurCheckTimer);
      }
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("pageshow", handleWindowFocusOrPageShow);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("focus", handleWindowFocusOrPageShow);
    };
  }, [clip.clip_id]);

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
    const needsMetaEnrich =
      Boolean(directEmbedMeta.embedUrl) &&
      directEmbedMeta.platform === "REELS" &&
      !directEmbedMeta.thumbnailUrl;

    if (directEmbedMeta.embedUrl && !needsMetaEnrich) {
      setResolvedMeta(null);
      setIsResolvingEmbed(false);
      return;
    }

    const cached = resolvedEmbedCache.get(activeUrl);
    if (
      cached &&
      (!needsMetaEnrich ||
        Boolean(cached.thumbnailUrl) ||
        typeof cached.embedPlayable === "boolean")
    ) {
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
    if (!directEmbedMeta.embedUrl) {
      setIsResolvingEmbed(true);
    }

    fetch(`/api/resolve-embed?v=5&url=${encodeURIComponent(activeUrl)}`)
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
  }, [activeUrl, directEmbedMeta.embedUrl, directEmbedMeta.platform, directEmbedMeta.thumbnailUrl]);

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
  const buzzMorePoints = isBounty ? baseBuzzPoints + 5 : baseBuzzPoints;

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
    if (isOwnClip || alreadySupported) return;
    const now = Date.now();
    hasStartedWatchRef.current = true;
    setHasStartedWatch(true);
    lastOpenClickAtRef.current = now;
    sawTrulyAwayRef.current = false;
    if (awaySinceRef.current === null) {
      awaySinceRef.current = now;
    }
    writeWatchState(clip.clip_id, {
      started: true,
      accumulatedMs: accumulatedAwayMsRef.current,
      awaySince: awaySinceRef.current,
      lastOpenClickAt: now,
    });

    if (watchSessionRequestRef.current) return;
    watchSessionRequestRef.current = requestBuzzWatchSession(clip.clip_id, source)
      .then((session) => {
        const previousStartedAt = serverWatchSessionStartedAtRef.current;
        const isNewSession =
          previousStartedAt === null || Math.abs(previousStartedAt - session.startedAt) > 1000;
        serverWatchSessionIdRef.current = session.sessionId;
        serverWatchSessionStartedAtRef.current = session.startedAt;
        if (isNewSession) {
          const restartedAt = Date.now();
          accumulatedAwayMsRef.current = 0;
          awaySinceRef.current = restartedAt;
          lastOpenClickAtRef.current = restartedAt;
          sawTrulyAwayRef.current = isPageTrulyAway();
          setElapsedAwaySec(0);
          setSecondsLeft(MIN_WATCH_DURATION_SEC);
          setHasStartedWatch(true);
        }
        writeWatchState(clip.clip_id, {
          started: true,
          accumulatedMs: accumulatedAwayMsRef.current,
          awaySince: awaySinceRef.current,
          lastOpenClickAt: lastOpenClickAtRef.current,
          serverSessionId: session.sessionId,
          serverSessionStartedAt: session.startedAt,
        });
      })
      .catch(() => {
        serverWatchSessionIdRef.current = null;
        serverWatchSessionStartedAtRef.current = null;
        writeWatchState(clip.clip_id, {
          started: hasStartedWatchRef.current,
          accumulatedMs: accumulatedAwayMsRef.current,
          awaySince: awaySinceRef.current,
          lastOpenClickAt: lastOpenClickAtRef.current,
          serverSessionId: null,
          serverSessionStartedAt: null,
        });
        showToast(
          isTh
            ? "เริ่มจับเวลาดูคลิปไม่สำเร็จ แตะเปิดคลิปอีกครั้งแล้วลองใหม่"
            : "Could not start the secure watch timer. Open the clip again and retry.",
          "error",
        );
      })
      .finally(() => {
        watchSessionRequestRef.current = null;
      });
  };

  const handleConfirmButtonClick = () => {
    if (isOwnClip && simulatingPeerView) {
      onConfirmClick(
        clip,
        serverWatchSessionIdRef.current ?? "",
        source,
      );
      return;
    }
    if (isOwnClip || alreadySupported) return;
    if (!isWatchUnlocked) {
      onWatchRequiredHint?.();
      return;
    }
    const watchSessionId = serverWatchSessionIdRef.current;
    if (!watchSessionId) {
      showToast(
        isTh
          ? "ตัวจับเวลายังไม่เชื่อมต่อ แตะเปิดคลิปในแอปอีกครั้งก่อนส่ง Buzz"
          : "The secure timer is not connected yet. Open the clip again before sending Buzz.",
        "warning",
      );
      return;
    }
    onConfirmClick(
      clip,
      watchSessionId,
      source,
    );
  };

  const stagePrompt = clip.help_prompt?.trim();
  const showPeerActionControls = !isOwnClip || simulatingPeerView;
  const canRenderEmbed = Boolean(embedMeta.embedUrl);

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-surface-container-lowest shadow-[0_2px_12px_-4px_rgba(15,23,42,0.08)] transition-[border-color,box-shadow] duration-200 ${
        alreadySupported && !simulatingPeerView
          ? "border-outline-variant opacity-75"
          : vipRemaining !== null
            ? "border-honey shadow-[0_4px_16px_-8px_rgba(15,23,42,0.1)]"
            : isBounty || isRetroBonus
              ? "border-honey-hover/75 hover:shadow-[0_6px_18px_-8px_rgba(15,23,42,0.12)]"
              : "border-outline-variant hover:border-outline hover:shadow-[0_8px_24px_-10px_rgba(15,23,42,0.12)]"
      }`}
    >
      {/* 1. Top Compact Creator + Bounty/Priority/VIP Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar
            src={clip.creator_avatar_url}
            name={clip.creator_name}
            size="md"
            frame={
              isOwnClip || clip.creator_uid === profile.uid
                ? equippedFrame
                : sanitizeAvatarFrameId(clip.creator_frame)
            }
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="thai-safe truncate text-sm font-semibold text-on-surface">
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
                <span className="thai-safe inline-flex shrink-0 items-center gap-0.5 rounded-full bg-primary-container px-2 py-0.5 text-[10px] font-semibold text-on-primary-container">
                  <ShieldCheck className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                  <span>+Priority</span>
                </span>
              ) : null}
              {crossUni ? (
                <span className="thai-safe inline-flex shrink-0 items-center gap-0.5 rounded-full bg-secondary-container px-1.5 py-0.5 text-[10px] font-semibold text-on-secondary-container">
                  <Globe2 className="h-2.5 w-2.5 stroke-[2]" aria-hidden="true" />
                  <span>{t.queueCard.crossUniBadge}</span>
                </span>
              ) : null}
            </div>
            <p className="tabular-nums truncate text-[11px] text-muted">
              {compactUni || clip.creator_gsa_id} · W{clipMissionWeek} #{clip.mission_number}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {vipRemaining !== null && vipRemaining > 0 ? (
            <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-inverse-surface px-2.5 py-1 text-[11px] font-semibold text-on-honey-container">
              <span>
                {isTh ? `VIP เหลือ ${vipRemaining}/10` : `VIP ${vipRemaining}/10 left`}
              </span>
            </span>
          ) : null}

          {isBounty ? (
            <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-honey-container px-2.5 py-1 text-[11px] font-semibold text-tertiary ring-1 ring-honey/60">
              <Target className="h-3 w-3 shrink-0 stroke-[2.2]" aria-hidden="true" />
              <span>Bounty · +{buzzMorePoints} pts</span>
            </span>
          ) : (
            <span
              className={`tabular-nums inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                isRetroBonus
                  ? "bg-honey-container text-tertiary ring-1 ring-honey/50"
                  : "bg-primary-container text-on-primary-container"
              }`}
            >
              <Zap className="h-3 w-3 shrink-0 stroke-[2]" aria-hidden="true" />
              <span>+{buzzMorePoints} pts</span>
            </span>
          )}

          {isOwnClip ? (
            <button
              type="button"
              onClick={() => setSimulatingPeerView((prev) => !prev)}
              className={`thai-safe inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold transition-colors ${
                simulatingPeerView
                  ? "border-primary bg-primary-container text-on-primary-container"
                  : "border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <Eye className="h-3 w-3 stroke-[2]" aria-hidden="true" />
              <span>{simulatingPeerView ? (isTh ? "จำลอง" : "Peer") : (isTh ? "มุมมองเพื่อน" : "Preview")}</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* 2. Immersive Reels-Style Video Preview Stage */}
      <div className="relative bg-inverse-surface">
        {canRenderEmbed && embedMeta.embedUrl ? (
          <div className="relative w-full bg-black">
            <div className="flex items-center justify-between bg-inverse-surface px-3 py-1.5 text-[11px] text-white/90">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <PlatformIcon platform={activePlatform} className="h-3.5 w-3.5" />
                <span>
                  {activePlatformName} · {isTh ? "วิดีโอเต็ม" : "Full video"}
                </span>
              </span>
            </div>
            {embedMeta.platform === "REELS" ? (
              <div
                className={`relative flex w-full justify-center overflow-hidden bg-black [container-type:size] ${
                  focusMode
                    ? "aspect-[9/16] min-h-[500px] max-h-[700px] sm:min-h-[580px]"
                    : "aspect-[9/16] min-h-[420px] max-h-[600px]"
                }`}
              >
                <iframe
                  ref={iframeRef}
                  src={embedMeta.embedUrl}
                  title={`Mission #${clip.mission_number} video preview`}
                  scrolling="no"
                  className="pointer-events-auto relative -top-[54px] block h-[calc(100cqh+260px)] w-[max(100cqw,80cqh)] max-w-none shrink-0 border-0 bg-black"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  loading="lazy"
                />
              </div>
            ) : (
              <div
                className={`relative w-full bg-black ${
                  focusMode
                    ? "aspect-[9/16] min-h-[500px] max-h-[700px] sm:min-h-[580px]"
                  : "aspect-[9/16] min-h-[420px] max-h-[600px]"
                }`}
              >
                <iframe
                  ref={iframeRef}
                  src={embedMeta.embedUrl}
                  title={`Mission #${clip.mission_number} video preview`}
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  loading="lazy"
                />
              </div>
            )}
          </div>
        ) : (
          /* Tap anywhere on the fallback poster to open the clip and start its real-app timer. */
          <a
            href={activeLink?.url ?? clip.video_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleOpenRealApp}
            aria-label={isTh ? `แตะเพื่อเปิดคลิปใน ${activePlatformName}` : `Tap to open clip in ${activePlatformName}`}
            className={`group relative flex cursor-pointer flex-col justify-between bg-inverse-surface p-4 text-white transition-colors hover:bg-inverse-surface-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${
              focusMode ? "min-h-[380px] sm:min-h-[440px]" : "min-h-[220px]"
            }`}
          >
            {embedMeta.thumbnailUrl ? (
              <img
                src={embedMeta.thumbnailUrl}
                alt=""
                referrerPolicy="no-referrer"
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
                  <span>{isTh ? "กำลังโหลดวิดีโอเต็มจอ..." : "Loading full video..."}</span>
                </span>
              ) : null}
            </div>

            <div className="relative z-10 my-4 flex flex-col items-center gap-3 text-center">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-surface-container-lowest text-on-surface shadow-md transition-transform group-hover:scale-105">
                <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
              </span>
              <span className="thai-safe inline-flex min-h-10 items-center rounded-full bg-white/95 px-4 text-xs font-semibold text-on-surface shadow-sm">
                {hasStartedWatch
                  ? isWatchUnlocked
                    ? isTh
                      ? "ดูครบแล้ว · กดส่ง Buzz ด้านล่าง"
                      : "Done · send Buzz below"
                    : isTh
                      ? `เหลือ ${secondsLeft} วิ · แตะเพื่อดูต่อ`
                      : `${secondsLeft}s left · tap to continue`
                  : isTh
                    ? `แตะคลิปเพื่อเปิดใน ${activePlatformName} · 25 วิ`
                    : `Tap to watch in ${activePlatformName} · 25s`}
              </span>
              {stagePrompt ? (
                <span className="thai-safe line-clamp-2 max-w-[30ch] text-xs font-medium text-white/85">
                  “{stagePrompt}”
                </span>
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
        <div className="h-[3px] w-full bg-surface-container-high" aria-hidden="true">
          <div
            className={`h-full transition-[width] duration-300 ${
              wave >= 2 ? "bg-secondary" : "bg-honey"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* 3. Card Body: Prompt + Wave/Honey Meta + Step-by-Step Engagement */}
      <div className="flex flex-col gap-3 p-3.5">
        {/* Creator Prompt (when player is open) + Compact Meta Row */}
        {stagePrompt && canRenderEmbed ? (
          <div className="flex items-start gap-2 rounded-xl bg-surface-container-low px-3 py-2 text-xs text-on-surface">
            <MessageSquareQuote
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary stroke-[1.75]"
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
            <span className="tabular-nums font-semibold text-on-surface-variant">
              {waveMeta.nextThreshold
                ? `${clip.buzz_count}/${waveMeta.nextThreshold} Buzz`
                : `${clip.buzz_count} Buzz`}
            </span>
          </div>

          {source === "QUEUE" && hasHoneyBudget ? (
            <span className="tabular-nums inline-flex items-center gap-1 font-semibold text-tertiary">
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
                      ? "bg-inverse-surface text-white"
                      : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
                  }`}
                >
                  <PlatformIcon platform={item.platform} className="h-3 w-3 shrink-0" />
                  <span>{platformLabel(item.platform)}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <ClipSocial clipId={clip.clip_id} isOwnClip={isOwnClip} />

        {/* Step-by-Step Engagement Controls */}
        {!showPeerActionControls ? (
          <div className="grid grid-cols-2 gap-2">
            <a
              href={activeLink?.url ?? clip.video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="taste-btn thai-safe inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-outline bg-surface-container-lowest px-3 text-xs font-semibold text-on-surface hover:bg-surface-container-low"
            >
              <ExternalLink className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
              <span>{isTh ? "เปิดลิงก์จริง" : "Open link"}</span>
            </a>
            <button
              type="button"
              onClick={() => setSimulatingPeerView(true)}
              className="taste-btn thai-safe inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-primary-container px-3 text-xs font-semibold text-on-primary-container hover:bg-primary-container"
            >
              <Eye className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
              <span>{isTh ? "จำลองมุมมองเพื่อน" : "Simulate peer"}</span>
            </button>
          </div>
        ) : alreadySupported && !simulatingPeerView ? (
          <div className="flex items-center justify-between gap-2">
            <a
              href={activeLink?.url ?? clip.video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="thai-safe inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-low px-3 text-xs font-semibold text-on-surface-variant hover:text-on-surface"
            >
              <ExternalLink className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
              <span>{activePlatformName}</span>
            </a>
            <span className="thai-safe inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-secondary-container px-3.5 text-xs font-semibold text-on-secondary-container">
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

            {/* Unmistakable Real-App Algorithm Prompt */}
            <div className="flex items-center gap-1.5 rounded-lg bg-surface-container-low px-2.5 py-1.5 text-[11px] font-medium text-on-surface-variant">
              <Heart className="h-3.5 w-3.5 shrink-0 text-error stroke-[2]" aria-hidden="true" />
              <span className="thai-safe">
                {isTh
                  ? `กดไลก์ + คอมเมนต์ในแอป ${activePlatformName} จริง (25 วิ) แล้วกลับมาส่ง Buzz`
                  : `Like & comment in ${activePlatformName} app (25s away), then confirm Buzz`}
              </span>
            </div>

            {/* Paused Early Warning (Strict Visibility Timer) */}
            {isPausedEarly ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-honey/60 bg-honey-subtle px-2.5 py-1.5 text-[11px] font-semibold text-tertiary">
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

            {/* 2-Step Action Buttons */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <a
                href={activeLink?.url ?? clip.video_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleOpenRealApp}
                className="taste-btn thai-safe inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-outline/15 bg-inverse-surface px-3 text-xs font-semibold text-white hover:bg-inverse-surface-hover"
              >
                <PlatformIcon platform={activePlatform} className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {isTh
                    ? `1. เปิดแอป ${activePlatformName} ↗`
                    : `1. Open ${activePlatformName} ↗`}
                </span>
              </a>

              <button
                type="button"
                onClick={handleConfirmButtonClick}
                aria-disabled={!isWatchUnlocked || effectiveCapReached}
                className={`taste-btn thai-safe inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
                  effectiveCapReached
                    ? "border border-outline-variant bg-surface-container text-muted"
                    : isWatchUnlocked || (isOwnClip && simulatingPeerView)
                      ? "bg-secondary text-white shadow-[0_2px_8px_rgba(24,128,56,0.28)] hover:bg-secondary"
                      : isPausedEarly
                        ? "border border-honey bg-honey-container text-on-honey-container"
                        : "border border-outline-variant bg-surface-container text-muted"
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
                          ? isTh
                            ? "ยืนยัน & ส่ง Buzz"
                            : "Verify & Buzz"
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
