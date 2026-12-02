"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { M3eBottomSheet } from "@m3e/react/bottom-sheet";
import { M3eHeading } from "@m3e/react/heading";
import {
  CheckCircle2,
  ExternalLink,
  Layers,
  MessageCircle,
  Play,
  Sparkles,
  Ticket,
  X,
  Zap,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { ClipSocial } from "@/components/hub/ClipSocial";
import { HoneyIcon, PlatformIcon } from "@/components/icons/PlatformIcons";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import {
  BUZZ_MORE_RETRO_POINTS,
  BUZZ_MORE_STANDARD_POINTS,
  CURRENT_CAMPAIGN_WEEK,
  MIN_WATCH_DURATION_SEC,
  getClipVideoLinks,
  isBountyClip,
  isRetroClip,
  platformLabel,
} from "@/lib/buzz";
import { formatUniversityCompact } from "@/lib/universities";
import { getVideoEmbedMeta, type VideoEmbedMeta } from "@/lib/video-embed";
import {
  MAX_SINGLE_AWAY_MS,
  isPageTrulyAway,
  readWatchState,
  requestBuzzWatchSession,
  writeWatchState,
} from "@/lib/watch-timer";
import type { ClipItem, SupportSource } from "@/types/buzz";

const PREF_PLATFORM_STORAGE_KEY = "gsa_buzz_pref_platform";
const resolvedEmbedCache = new Map<string, VideoEmbedMeta>();
let hasUserGesture = false;

function buildFeedAutoplayUrl(
  embedMeta: VideoEmbedMeta,
  unmuted: boolean,
): string | null {
  if (!embedMeta.embedUrl) return null;
  try {
    const parsed = new URL(embedMeta.embedUrl);
    const host = parsed.hostname.toLowerCase();
    if (host.includes("tiktok.com")) {
      parsed.searchParams.set("autoplay", "1");
      parsed.searchParams.set("loop", "1");
      parsed.searchParams.set("muted", unmuted ? "0" : "1");
      parsed.searchParams.set("volume_control", "1");
    } else if (host.includes("youtube.com")) {
      parsed.searchParams.set("autoplay", "1");
      parsed.searchParams.set("mute", unmuted ? "0" : "1");
      parsed.searchParams.set("loop", "1");
      parsed.searchParams.set("playsinline", "1");
      parsed.searchParams.set("enablejsapi", "1");
      if (embedMeta.videoId) {
        parsed.searchParams.set("playlist", embedMeta.videoId);
      }
    }
    return parsed.toString();
  } catch {
    return embedMeta.embedUrl;
  }
}

export interface TikTokFeedItemProps {
  clip: ClipItem;
  isActive: boolean;
  shouldPreloadMeta: boolean;
  currentCampaignWeek?: number;
  alreadySupported: boolean;
  isOwnClip: boolean;
  vipRemaining?: number | null;
  canUseFreeVipPin?: boolean;
  canAffordVipPin?: boolean;
  hasActiveVipPin?: boolean;
  onConfirmClick: (
    clip: ClipItem,
    watchSessionId: string,
    source: SupportSource,
  ) => void;
  onWatchRequiredHint: (
    secondsLeft: number,
    points: number,
    hasStarted: boolean,
  ) => void;
  onActivateFreeVipPin?: (clip: ClipItem) => void;
  onActivatePaidVipPin?: (clip: ClipItem) => void;
  onOpenComments?: (clip: ClipItem) => void;
  isCommentsOpen?: boolean;
  embeddedInStage?: boolean;
}

/**
 * Pure TikTok-style vertical scroll-snap video slide.
 * - Unobstructed 9:16 video stage (mounts live iframe only when active)
 * - Right-side circular action rail (Buzz w/ 25s real-app ring, Open App, Switch platform)
 * - Slim frameless bottom creator & pull-first CTA
 */
export function TikTokFeedItem({
  clip,
  isActive,
  shouldPreloadMeta,
  currentCampaignWeek = CURRENT_CAMPAIGN_WEEK,
  alreadySupported,
  isOwnClip,
  vipRemaining = null,
  canUseFreeVipPin = false,
  canAffordVipPin = false,
  hasActiveVipPin = false,
  onConfirmClick,
  onWatchRequiredHint,
  onActivateFreeVipPin,
  onActivatePaidVipPin,
  onOpenComments,
  isCommentsOpen = false,
  embeddedInStage = false,
}: TikTokFeedItemProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { equippedFrame, showToast } = useAppShell();
  const creatorFrame = isOwnClip
    ? equippedFrame
    : sanitizeAvatarFrameId(clip.creator_frame);
  const links = useMemo(() => getClipVideoLinks(clip), [clip]);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isSocialOpen, setIsSocialOpen] = useState(false);
  const socialTitleId = useId();

  // Freeze-proof & reload-proof real-app timer:
  // Counts away-time via Page Visibility, Window blur/focus, pagehide/pageshow,
  // iframe-focus-then-leave, and sessionStorage persistence across mobile app switches.
  const hasStartedWatchRef = useRef(false);
  const accumulatedAwayMsRef = useRef(0);
  const awaySinceRef = useRef<number | null>(null);
  const lastOpenClickAtRef = useRef<number | null>(null);
  const serverWatchSessionIdRef = useRef<string | null>(null);
  const serverWatchSessionStartedAtRef = useRef<number | null>(null);
  const watchSessionRequestRef = useRef<Promise<void> | null>(null);
  const sawTrulyAwayRef = useRef(false);
  const iframeFocusedAtRef = useRef<number | null>(null);
  const lastTickAtRef = useRef(Date.now());
  const [hasStartedWatch, setHasStartedWatch] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Restore saved platform preference (independent from watch timer so clip updates never wipe progress)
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

  // Hydrate or reset watch state strictly on clip.clip_id changes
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

      hasStartedWatchRef.current = true;
      accumulatedAwayMsRef.current = acc;
      awaySinceRef.current = awaySince;
      lastOpenClickAtRef.current = saved.lastOpenClickAt;
      sawTrulyAwayRef.current = sawAway;
      setHasStartedWatch(true);
      setElapsedSec(
        Math.floor(
          (acc +
            (awaySince !== null
              ? Math.min(MAX_SINGLE_AWAY_MS, Math.max(0, Date.now() - awaySince))
              : 0)) /
            1000,
        ),
      );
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
    setElapsedSec(0);
  }, [clip.clip_id]);

  // Always-on listeners while slide is active (captures direct CTA clicks,
  // mobile OS app-switches, browser suspension, AND iframe Watch-on-Instagram clicks)
  useEffect(() => {
    if (!isActive || isOwnClip || alreadySupported) return;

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
      const totalSec = Math.floor(computeTotalAwayMs() / 1000);
      setElapsedSec((prev) => (prev === totalSec ? prev : totalSec));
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

    const handleVisibilityOrPageHide = () => {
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
          // Link tap stayed on GSA Buzz visibly (e.g. blocked popup) -> cancel unverified tick
          awaySinceRef.current = null;
          persistState();
          syncUI();
        }
      } else if (hasStartedWatchRef.current && isPageTrulyAway()) {
        beginAway(now);
      }
    }, 500);

    document.addEventListener("visibilitychange", handleVisibilityOrPageHide);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("pageshow", handleWindowFocusOrPageShow);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("focus", handleWindowFocusOrPageShow);

    return () => {
      if (blurCheckTimer !== null) {
        window.clearTimeout(blurCheckTimer);
      }
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityOrPageHide);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("pageshow", handleWindowFocusOrPageShow);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("focus", handleWindowFocusOrPageShow);
    };
  }, [isActive, isOwnClip, alreadySupported, clip.clip_id]);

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
      (directEmbedMeta.platform === "TIKTOK" ||
        directEmbedMeta.platform === "REELS") &&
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

    if (!shouldPreloadMeta) {
      setResolvedMeta(cached ?? null);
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
        // Keep dark backdrop / poster fallback on error.
      })
      .finally(() => {
        if (!cancelled) setIsResolvingEmbed(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeUrl,
    directEmbedMeta.embedUrl,
    directEmbedMeta.platform,
    directEmbedMeta.thumbnailUrl,
    shouldPreloadMeta,
  ]);

  useEffect(() => {
    if (hasUserGesture) return;
    const markGesture = () => {
      hasUserGesture = true;
      window.removeEventListener("pointerdown", markGesture);
      window.removeEventListener("keydown", markGesture);
    };
    window.addEventListener("pointerdown", markGesture, { passive: true });
    window.addEventListener("keydown", markGesture);
    return () => {
      window.removeEventListener("pointerdown", markGesture);
      window.removeEventListener("keydown", markGesture);
    };
  }, []);

  const embedMeta = useMemo<VideoEmbedMeta>(
    () => ({
      platform: resolvedMeta?.platform ?? directEmbedMeta.platform,
      videoId: resolvedMeta?.videoId ?? directEmbedMeta.videoId,
      embedUrl: resolvedMeta?.embedUrl ?? directEmbedMeta.embedUrl,
      thumbnailUrl: resolvedMeta?.thumbnailUrl ?? directEmbedMeta.thumbnailUrl,
      embedPlayable: resolvedMeta?.embedPlayable ?? directEmbedMeta.embedPlayable,
    }),
    [directEmbedMeta, resolvedMeta],
  );
  const preferUnmutedOnMount = useMemo(
    () => hasUserGesture,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clip.clip_id, isActive],
  );
  const feedEmbedUrl = useMemo(
    () => buildFeedAutoplayUrl(embedMeta, preferUnmutedOnMount),
    // Depend only on embedUrl/videoId so adding a thumbnail never reloads the live iframe
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [embedMeta.embedUrl, embedMeta.videoId, embedMeta.platform, preferUnmutedOnMount],
  );
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (!isActive || !feedEmbedUrl) {
      return;
    }

    if (embedMeta.platform === "TIKTOK") {
      const sendTikTok = (type: "play" | "pause" | "mute" | "unMute") => {
        iframeRef.current?.contentWindow?.postMessage(
          {
            "x-tiktok-player": true,
            type,
            value: "",
          },
          "https://www.tiktok.com",
        );
      };

      const handleMessage = (event: MessageEvent) => {
        if (event.origin !== "https://www.tiktok.com") return;
        const payload = event.data as
          | { "x-tiktok-player"?: boolean; type?: string }
          | undefined;
        if (
          payload?.["x-tiktok-player"] &&
          payload.type === "onPlayerReady" &&
          !document.hidden
        ) {
          if (hasUserGesture) {
            sendTikTok("unMute");
          } else {
            sendTikTok("mute");
          }
          sendTikTok("play");
        }
      };

      const unlockWithSound = () => {
        hasUserGesture = true;
        sendTikTok("unMute");
        sendTikTok("play");
        window.removeEventListener("pointerdown", unlockWithSound);
        window.removeEventListener("keydown", unlockWithSound);
      };

      const handleVisibility = () => {
        if (document.hidden) {
          sendTikTok("pause");
        }
      };

      window.addEventListener("message", handleMessage);
      window.addEventListener("pointerdown", unlockWithSound, { passive: true });
      window.addEventListener("keydown", unlockWithSound);
      document.addEventListener("visibilitychange", handleVisibility);
      return () => {
        window.removeEventListener("message", handleMessage);
        window.removeEventListener("pointerdown", unlockWithSound);
        window.removeEventListener("keydown", unlockWithSound);
        document.removeEventListener("visibilitychange", handleVisibility);
      };
    }

    if (embedMeta.platform === "SHORTS") {
      const sendYouTube = (func: "playVideo" | "pauseVideo" | "unMute") => {
        iframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({ event: "command", func, args: "" }),
          "https://www.youtube.com",
        );
      };

      const unlockWithSound = () => {
        hasUserGesture = true;
        sendYouTube("unMute");
        sendYouTube("playVideo");
        window.removeEventListener("pointerdown", unlockWithSound);
        window.removeEventListener("keydown", unlockWithSound);
      };

      const handleVisibility = () => {
        if (document.hidden) {
          sendYouTube("pauseVideo");
        }
      };

      window.addEventListener("pointerdown", unlockWithSound, { passive: true });
      window.addEventListener("keydown", unlockWithSound);
      document.addEventListener("visibilitychange", handleVisibility);
      return () => {
        window.removeEventListener("pointerdown", unlockWithSound);
        window.removeEventListener("keydown", unlockWithSound);
        document.removeEventListener("visibilitychange", handleVisibility);
      };
    }
  }, [isActive, embedMeta.platform, feedEmbedUrl]);

  const compactUni = formatUniversityCompact(clip.creator_university, locale);
  const isRetroBonus = isRetroClip(clip, currentCampaignWeek);
  const isBounty = isBountyClip(clip);
  const baseBuzzPoints = isRetroBonus
    ? BUZZ_MORE_RETRO_POINTS
    : BUZZ_MORE_STANDARD_POINTS;
  const buzzMorePoints = isBounty ? baseBuzzPoints + 5 : baseBuzzPoints;

  const secondsLeft = Math.max(0, MIN_WATCH_DURATION_SEC - elapsedSec);
  const isWatchUnlocked = hasStartedWatch && secondsLeft === 0;
  const isCountingDown = hasStartedWatch && secondsLeft > 0;
  const watchProgressPercent = hasStartedWatch
    ? Math.min(
        100,
        Math.round(
          (Math.min(elapsedSec, MIN_WATCH_DURATION_SEC) / MIN_WATCH_DURATION_SEC) *
            100,
        ),
      )
    : 0;

  const ringRadius = 21;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference - (watchProgressPercent / 100) * ringCircumference;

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
    watchSessionRequestRef.current = requestBuzzWatchSession(clip.clip_id, "QUEUE")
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
          setElapsedSec(0);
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

  const handleCyclePlatform = () => {
    if (links.length <= 1) return;
    const nextIdx = (selectedIndex + 1) % links.length;
    setSelectedIndex(nextIdx);
    const chosen = links[nextIdx];
    if (chosen) {
      try {
        window.localStorage.setItem(PREF_PLATFORM_STORAGE_KEY, chosen.platform);
      } catch {
        // Ignore storage errors.
      }
    }
  };

  const handleBuzzClick = () => {
    if (isOwnClip || alreadySupported) return;
    if (!isWatchUnlocked) {
      onWatchRequiredHint(secondsLeft, buzzMorePoints, hasStartedWatch);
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
      "QUEUE",
    );
  };

  const bestRemaining = clip.best_feedback_remaining ?? 1;
  const tipRemaining = clip.helpful_tip_remaining ?? 2;
  const honeyChanceAmount =
    !isOwnClip && !alreadySupported
      ? bestRemaining > 0
        ? 3
        : tipRemaining > 0
          ? 1
          : 0
      : 0;

  // Single clear value-first badge: VIP > Double Points > Retro
  const specialTag =
    vipRemaining !== null && vipRemaining > 0
      ? {
          label: isTh ? `VIP · เหลือ ${vipRemaining}` : `VIP · ${vipRemaining} left`,
          accent: true,
        }
      : isBounty
        ? {
            label: `+${buzzMorePoints} pts (x2)`,
            accent: true,
          }
        : isRetroBonus
          ? {
              label: isTh
                ? `ย้อนหลัง +${buzzMorePoints} pts`
                : `Retro +${buzzMorePoints} pts`,
              accent: false,
            }
          : null;

  const stagePrompt = clip.help_prompt?.trim();
  const handleDisplayName = clip.creator_name.startsWith("@")
    ? clip.creator_name
    : `@${clip.creator_name}`;

  const renderPeerPrimaryCta = (layout: "desktop" | "mobile") => {
    const heightClass = layout === "desktop" ? "h-10 px-5" : "h-12 w-full px-4";

    if (alreadySupported) {
      return (
        <span
          className={`thai-safe inline-flex ${heightClass} items-center justify-center gap-1.5 rounded-full bg-secondary/90 text-xs font-semibold text-white`}
        >
          <CheckCircle2 className="h-4 w-4 stroke-[2]" aria-hidden="true" />
          <span>
            {layout === "mobile"
              ? isTh
                ? "ส่ง Buzz แล้ว · เลื่อนลงดูคลิปถัดไป"
                : "Buzzed · Scroll for next"
              : isTh
                ? "ส่ง Buzz แล้ว"
                : "Buzzed"}
          </span>
        </span>
      );
    }

    if (isWatchUnlocked) {
      return (
        <button
          type="button"
          onClick={handleBuzzClick}
          className={`thai-safe inline-flex ${heightClass} items-center justify-center gap-1.5 rounded-full bg-secondary text-xs font-semibold text-white transition-colors hover:bg-secondary active:scale-[0.99]`}
        >
          <Zap className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
          <span className="tabular-nums">
            {isTh
              ? `ส่ง Buzz รับ +${buzzMorePoints} pts`
              : `Send Buzz (+${buzzMorePoints} pts)`}
          </span>
        </button>
      );
    }

    if (isCountingDown) {
      return (
        <a
          href={activeUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleOpenRealApp}
          className={`thai-safe relative inline-flex ${heightClass} items-center justify-between gap-2 overflow-hidden rounded-full bg-[#FBBC04] text-xs font-semibold text-[#2B1D00] transition-opacity hover:opacity-95`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 h-[3px] bg-[#2B1D00]/25 transition-[width] duration-300"
            style={{ width: `${watchProgressPercent}%` }}
          />
          <span className="truncate">
            {isTh
              ? `เหลือ ${secondsLeft} วิ ในแอป ${activePlatformName} · กลับไปดูต่อ ↗`
              : `${secondsLeft}s left in ${activePlatformName} · keep watching ↗`}
          </span>
        </a>
      );
    }

    return (
      <a
        href={activeUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleOpenRealApp}
        className={`thai-safe inline-flex ${heightClass} items-center justify-center gap-1.5 rounded-full bg-surface-container-lowest text-xs font-semibold text-on-surface transition-opacity hover:bg-surface-container-lowest/95`}
      >
        <PlatformIcon platform={activePlatform} className="h-4 w-4 shrink-0" />
        <span className="truncate">
          {isTh
            ? `ไปดู & กดไลก์ใน ${activePlatformName} (${MIN_WATCH_DURATION_SEC} วิ) · +${buzzMorePoints} pts ↗`
            : `Watch & like in ${activePlatformName} (${MIN_WATCH_DURATION_SEC}s) · +${buzzMorePoints} pts ↗`}
        </span>
      </a>
    );
  };

  const renderRailButtons = (variant: "mobile" | "desktop") => {
    const isMobile = variant === "mobile";
    const baseBtnClass = isMobile
      ? "relative flex h-12 w-12 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition-transform active:scale-95"
      : "relative flex h-12 w-12 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 active:scale-95";
    const captionClass = isMobile
      ? "tabular-nums text-[11px] font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
      : "tabular-nums text-xs font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]";
    const showChargingRing = !isOwnClip && !alreadySupported && isCountingDown;

    return (
      <>
        {isMobile ? (
          <UserAvatar
            src={clip.creator_avatar_url}
            name={clip.creator_name}
            size="md"
            frame={creatorFrame}
            highlight={vipRemaining ? "gold" : undefined}
          />
        ) : null}

        {/* Buzz Action Button + Natural Charging Ring */}
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={handleBuzzClick}
            disabled={isOwnClip || alreadySupported}
            aria-label={isTh ? "ส่ง Buzz" : "Send Buzz"}
            className={
              isWatchUnlocked || alreadySupported
                ? "relative flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-white transition-transform hover:bg-secondary active:scale-95 disabled:opacity-90"
                : `${baseBtnClass} disabled:opacity-45`
            }
          >
            {showChargingRing ? (
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                viewBox="0 0 48 48"
                aria-hidden="true"
              >
                <circle
                  cx="24"
                  cy="24"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="3"
                />
                <circle
                  cx="24"
                  cy="24"
                  r={ringRadius}
                  fill="none"
                  stroke="#34A853"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
            ) : null}
            <Zap className="h-5 w-5 stroke-[2]" aria-hidden="true" />
          </button>
          <span className={captionClass}>{clip.buzz_count}</span>
        </div>

        {/* Peer reactions and reviews */}
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => {
              if (onOpenComments) {
                onOpenComments(clip);
              } else {
                setIsSocialOpen(true);
              }
            }}
            aria-pressed={isCommentsOpen}
            aria-label={isTh ? "ดูรีวิวและรีแอ็กชัน" : "View reviews and reactions"}
            className={
              isCommentsOpen
                ? "relative flex h-12 w-12 items-center justify-center rounded-full bg-[#FBBC04] text-[#2B1D00] shadow-sm transition-transform active:scale-95"
                : baseBtnClass
            }
          >
            <MessageCircle className="h-5 w-5 stroke-[1.85]" aria-hidden="true" />
          </button>
          <span className={captionClass}>{isTh ? "รีวิว" : "Reviews"}</span>
        </div>

        {/* Open real app */}
        <div className="flex flex-col items-center gap-1">
          <a
            href={activeUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleOpenRealApp}
            aria-label={
              isTh
                ? `เปิดคลิปใน ${activePlatformName}`
                : `Open clip in ${activePlatformName}`
            }
            className={baseBtnClass}
          >
            <PlatformIcon platform={activePlatform} className="h-5 w-5" />
          </a>
          <span className={captionClass}>{activePlatformName}</span>
        </div>

        {/* Multi-platform switcher (only if creator attached >1 platform) */}
        {links.length > 1 ? (
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={handleCyclePlatform}
              aria-label={isTh ? "สลับแพลตฟอร์ม" : "Switch platform"}
              className={baseBtnClass}
            >
              <Layers className="h-5 w-5 stroke-[1.85]" aria-hidden="true" />
            </button>
            <span className={captionClass}>
              {selectedIndex + 1}/{links.length}
            </span>
          </div>
        ) : null}
      </>
    );
  };

  return (
    <article
      className={
        embeddedInStage
          ? "relative flex h-full w-full snap-start snap-always flex-col bg-black"
          : "relative flex h-full w-full snap-start snap-always flex-col bg-black md:bg-surface-container-lowest md:p-3"
      }
    >
      {/* Full-Viewport Rounded Cinema Stage (TikTok Web Aesthetic) */}
      <div
        className={
          embeddedInStage
            ? "relative flex h-full w-full flex-col overflow-hidden bg-video-surface md:items-center md:justify-center"
            : "relative flex h-full w-full flex-col overflow-hidden bg-video-surface md:items-center md:justify-center md:rounded-[16px]"
        }
      >
        {/* Ambient Blurred Video-Color Backdrop (Desktop only) */}
        <div className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block">
          {embedMeta.thumbnailUrl ? (
            <img
              src={embedMeta.thumbnailUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="h-full w-full scale-125 object-cover opacity-55 blur-[72px] saturate-125 transition-opacity duration-500"
            />
          ) : null}
          <div className="absolute inset-0 bg-black/45" />
        </div>

        {/* Full-Height Centered 9:16 Video Player */}
        <div className="relative z-10 min-h-0 w-full flex-1 overflow-hidden bg-black md:h-full md:aspect-[9/16] md:w-auto md:flex-none">
          {isActive && feedEmbedUrl ? (
            embedMeta.platform === "REELS" ? (
              <div className="relative flex h-full w-full justify-center overflow-hidden bg-black [container-type:size]">
                <iframe
                  ref={iframeRef}
                  src={feedEmbedUrl}
                  title={`Mission #${clip.mission_number} by ${clip.creator_name}`}
                  scrolling="no"
                  className="pointer-events-auto relative -top-[54px] block h-[calc(100cqh+260px)] w-[max(100cqw,80cqh)] max-w-none shrink-0 border-0 bg-black"
                  allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <iframe
                ref={iframeRef}
                src={feedEmbedUrl}
                title={`Mission #${clip.mission_number} by ${clip.creator_name}`}
                className="block h-full w-full border-0 bg-black"
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
              />
            )
          ) : (
            <div className="relative flex h-full w-full flex-col items-center justify-center bg-video-surface p-6 text-center text-white">
              {embedMeta.thumbnailUrl ? (
                <img
                  src={embedMeta.thumbnailUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
                />
              ) : null}

              <div className="relative z-10 flex flex-col items-center gap-3">
                <a
                  href={activeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleOpenRealApp}
                  aria-label={
                    isTh
                      ? `เปิดดูใน ${activePlatformName}`
                      : `Watch in ${activePlatformName}`
                  }
                  className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-surface-container-lowest text-on-surface shadow-lg transition-colors hover:bg-white/90 active:scale-95"
                >
                  <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
                </a>
                <p className="thai-safe text-xs font-medium text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                  {isResolvingEmbed
                    ? isTh
                      ? "กำลังโหลดวิดีโอ..."
                      : "Loading video..."
                    : activePlatformName}
                </p>
              </div>
            </div>
          )}

          {/* Mobile-only right-edge floating white action stack */}
          <div className="absolute bottom-4 right-3 z-20 flex flex-col items-center gap-3.5 md:hidden">
            {renderRailButtons("mobile")}
          </div>
        </div>

        {/* Bottom Scrim on Desktop for narrow window legibility over edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 hidden h-44 bg-gradient-to-t from-black/75 via-black/25 to-transparent md:block"
        />

        {/* Desktop Bottom-Left Creator Caption + Single Primary Action CTA */}
        <div className="pointer-events-none absolute bottom-6 left-6 z-20 hidden max-w-[340px] flex-col items-start gap-2 md:flex">
          <div className="pointer-events-auto flex items-center gap-2.5">
            <UserAvatar
              src={clip.creator_avatar_url}
              name={clip.creator_name}
              size="md"
              frame={creatorFrame}
              highlight={vipRemaining ? "gold" : undefined}
            />
            <span className="thai-safe truncate text-sm font-semibold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]">
              {handleDisplayName}
            </span>
            {specialTag ? (
              <span
                className={`tabular-nums shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  specialTag.accent
                    ? "bg-honey text-on-honey-container"
                    : "bg-white/20 text-honey-emphasis backdrop-blur-sm"
                }`}
              >
                {specialTag.label}
              </span>
            ) : null}
          </div>

          {compactUni || honeyChanceAmount > 0 ? (
            <p className="thai-safe inline-flex flex-wrap items-center gap-1.5 text-xs font-medium text-white/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
              {compactUni ? <span>{compactUni}</span> : null}
              {honeyChanceAmount > 0 ? (
                <span className="tabular-nums inline-flex items-center gap-1 text-honey-emphasis">
                  {compactUni ? <span>·</span> : null}
                  <HoneyIcon className="h-3 w-3 shrink-0" />
                  <span>
                    {isTh
                      ? `ลุ้น +${honeyChanceAmount} Honey`
                      : `Up to +${honeyChanceAmount} Honey`}
                  </span>
                </span>
              ) : null}
            </p>
          ) : null}

          {stagePrompt ? (
            <p className="thai-safe line-clamp-2 text-[13px] leading-snug text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
              {stagePrompt}
            </p>
          ) : null}

          <div className="pointer-events-auto mt-1 flex flex-wrap items-center gap-2">
            {isOwnClip ? (
              <>
                <a
                  href={activeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="thai-safe inline-flex h-10 items-center gap-1.5 rounded-full bg-surface-container-lowest px-5 text-xs font-semibold text-on-surface transition-opacity hover:opacity-90"
                >
                  <ExternalLink className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                  <span>
                    {isTh
                      ? `เปิดใน ${activePlatformName}`
                      : `Open in ${activePlatformName}`}
                  </span>
                </a>
                {!hasActiveVipPin && canUseFreeVipPin && onActivateFreeVipPin ? (
                  <button
                    type="button"
                    onClick={() => onActivateFreeVipPin(clip)}
                    className="thai-safe inline-flex h-10 items-center gap-1 rounded-full bg-honey px-4 text-xs font-semibold text-on-honey-container hover:bg-honey-hover"
                  >
                    <Ticket className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                    <span>{isTh ? "ปัก VIP ฟรี" : "Free VIP"}</span>
                  </button>
                ) : !hasActiveVipPin && canAffordVipPin && onActivatePaidVipPin ? (
                  <button
                    type="button"
                    onClick={() => onActivatePaidVipPin(clip)}
                    className="thai-safe inline-flex h-10 items-center gap-1 rounded-full bg-honey px-4 text-xs font-semibold text-on-honey-container hover:bg-honey-hover"
                  >
                    <Sparkles className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                    <span>{isTh ? "ปัก VIP (5H)" : "VIP Pin (5H)"}</span>
                  </button>
                ) : null}
              </>
            ) : (
              renderPeerPrimaryCta("desktop")
            )}
          </div>
        </div>

        {/* Desktop Bottom-Right Floating White TikTok Action Stack */}
        <div className="absolute bottom-6 right-5 z-20 hidden flex-col items-center gap-4 md:flex">
          {renderRailButtons("desktop")}
        </div>

        {/* Mobile Slim Bottom Creator + Single Primary Action Dock */}
        <div className="shrink-0 bg-black px-3.5 pb-2.5 pt-2 md:hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="thai-safe truncate text-sm font-semibold text-white">
                {handleDisplayName}
              </span>
              {compactUni ? (
                <span className="thai-safe shrink-0 text-xs text-white/70">
                  · {compactUni}
                </span>
              ) : null}
              {honeyChanceAmount > 0 ? (
                <span className="tabular-nums inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-honey-emphasis">
                  <HoneyIcon className="h-3 w-3 shrink-0" />
                  <span>+{honeyChanceAmount}</span>
                </span>
              ) : null}
            </div>

            {specialTag ? (
              <span
                className={`tabular-nums shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  specialTag.accent
                    ? "bg-honey text-on-honey-container"
                    : "bg-white/20 text-honey-emphasis"
                }`}
              >
                {specialTag.label}
              </span>
            ) : null}
          </div>

          {stagePrompt ? (
            <p className="thai-safe mt-1 truncate text-xs text-white/80">
              {stagePrompt}
            </p>
          ) : null}

          <div className="mt-2.5">
            {isOwnClip ? (
              <div className="flex items-center gap-2">
                <a
                  href={activeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="thai-safe inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-surface-container-lowest text-xs font-semibold text-on-surface transition-opacity hover:opacity-90"
                >
                  <ExternalLink className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                  <span>
                    {isTh
                      ? `เปิดใน ${activePlatformName}`
                      : `Open in ${activePlatformName}`}
                  </span>
                </a>
                {!hasActiveVipPin && canUseFreeVipPin && onActivateFreeVipPin ? (
                  <button
                    type="button"
                    onClick={() => onActivateFreeVipPin(clip)}
                    className="thai-safe inline-flex h-12 shrink-0 items-center gap-1 rounded-full bg-honey px-4 text-xs font-semibold text-on-honey-container hover:bg-honey-hover"
                  >
                    <Ticket className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                    <span>{isTh ? "ปัก VIP ฟรี" : "Free VIP"}</span>
                  </button>
                ) : !hasActiveVipPin && canAffordVipPin && onActivatePaidVipPin ? (
                  <button
                    type="button"
                    onClick={() => onActivatePaidVipPin(clip)}
                    className="thai-safe inline-flex h-12 shrink-0 items-center gap-1 rounded-full bg-honey px-4 text-xs font-semibold text-on-honey-container hover:bg-honey-hover"
                  >
                    <Sparkles className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                    <span>{isTh ? "ปัก VIP (5H)" : "VIP Pin (5H)"}</span>
                  </button>
                ) : null}
              </div>
            ) : (
              renderPeerPrimaryCta("mobile")
            )}
          </div>
        </div>
      </div>

      {!onOpenComments ? (
        <M3eBottomSheet
          open={isSocialOpen}
          modal
          handle
          hideable
          detents={["full"]}
          aria-labelledby={socialTitleId}
          onClosed={() => setIsSocialOpen(false)}
        >
          <div slot="header" className="flex items-start justify-between gap-3 pb-2">
            <div className="min-w-0">
              <M3eHeading
                id={socialTitleId}
                variant="title"
                size="large"
                emphasized
                level={2}
                className="thai-safe text-on-surface"
              >
                {isTh ? "รีวิวและรีแอ็กชัน" : "Reviews & reactions"}
              </M3eHeading>
              <p className="thai-safe mt-1 truncate text-xs text-on-surface-variant">
                {clip.creator_name} · {platformLabel(activePlatform)}
              </p>
            </div>
            <button
              type="button"
              aria-label={isTh ? "ปิดรีวิว" : "Close reviews"}
              onClick={() => setIsSocialOpen(false)}
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
            >
              <X className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
            </button>
          </div>
          <div className="max-h-[78dvh] overflow-y-auto px-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
            <ClipSocial
              clipId={clip.clip_id}
              isOwnClip={isOwnClip}
              showEmptyState
            />
          </div>
        </M3eBottomSheet>
      ) : null}
    </article>
  );
}
