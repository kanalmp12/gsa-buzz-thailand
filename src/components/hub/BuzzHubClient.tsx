"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@yusufceng1z/ding-react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MapPin,
  Plus,
  Video,
  X,
} from "lucide-react";
import { activateSpotlightAction } from "@/app/actions";
import { useLocale } from "@/components/i18n/LocaleContext";
import { runRewardAction } from "@/lib/rewards-client";
import { useAppShell } from "@/components/shell/AppShellContext";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import {
  SPOTLIGHT_COST_HONEY,
  VIP_PIN_GUARANTEED_BUZZES,
  isBountyClip,
  isRetroClip,
  platformLabel,
} from "@/lib/buzz";
import type { DailyKingInfo } from "@/lib/scoring";
import type {
  ClipItem,
  SpotlightClipItem,
  SupportKudosItem,
  SupportSource,
  UniversityRankingEntry,
  WaveClipItem,
} from "@/types/buzz";
import type { UniversityStanding } from "./BuzzerHiveBar";
import { ClipSocial } from "./ClipSocial";
import { HubMobileFullSheet } from "./HubMobileFullSheet";
import { HubStatusOrbButton } from "./HubStatusOrbButton";
import { HubToolsPage, type HubToolsSection, type WaveFilter } from "./HubToolsPage";
import { KudosPage, type ConfirmBuzzSuccessPayload } from "./KudosPage";
import { TikTokFeedItem } from "./TikTokFeedItem";

export interface BuzzHubClientProps {
  initialQueue: ClipItem[];
  initialSpotlight: SpotlightClipItem | null;
  initialWaveFeed: WaveClipItem[];
  initialRecentKudos: SupportKudosItem[];
  initialDailyKing?: DailyKingInfo | null;
  initialTopUniversityName?: string | null;
  initialHelperScoreByUid?: Record<string, number>;
  initialSupportedClipIds?: string[];
  initialWaveFilter?: WaveFilter;
  initialTotalBuzzes?: number;
  initialUniversityStanding?: UniversityStanding | null;
  initialTopUniversities?: UniversityRankingEntry[];
  initialOpenPanel?: "tools" | null;
  weekId: string;
}

type FeedTab = "for-you" | "mine";

interface ActiveVipPin {
  clip: ClipItem;
  vip_buzz_remaining: number;
  activated_at: string;
}

type ActiveHubPane =
  | { type: "hub-tools"; section: HubToolsSection }
  | { type: "comments"; clip: ClipItem }
  | {
      type: "kudos";
      clip: ClipItem;
      watchSessionId: string;
      source: SupportSource;
    }
  | null;

export function BuzzHubClient({
  initialQueue,
  initialSpotlight,
  initialWaveFeed,
  initialDailyKing = null,
  initialTopUniversityName = null,
  initialHelperScoreByUid = {},
  initialSupportedClipIds = [],
  initialWaveFilter = "all",
  initialTotalBuzzes = 0,
  initialUniversityStanding = null,
  initialTopUniversities = [],
  initialOpenPanel = null,
  weekId,
}: BuzzHubClientProps) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const {
    profile,
    isSupporter,
    equippedFrame,
    setProfile,
    wallet,
    setWallet,
    habitState,
    refreshHabitState,
    applyRewardStatus,
    refreshShadowClips,
    openStoryModal,
    ticketSummary,
    setWeeklySupportCount,
    myClips,
    openSubmitSheet,
    showToast,
    refreshAppData,
  } = useAppShell();

  const [feedTab, setFeedTab] = useState<FeedTab>("for-you");
  const [waveFilter, setWaveFilter] = useState<WaveFilter>(initialWaveFilter);
  const [queue, setQueue] = useState<ClipItem[]>(initialQueue);
  const [waveClips, setWaveClips] = useState<WaveClipItem[]>(initialWaveFeed);
  const [vipPin, setVipPin] = useState<ActiveVipPin | null>(() =>
    initialSpotlight
      ? {
          clip: initialSpotlight,
          vip_buzz_remaining: initialSpotlight.reward_vip_remaining ?? VIP_PIN_GUARANTEED_BUZZES,
          activated_at: initialSpotlight.created_at,
        }
      : null,
  );
  const [dailyKing, setDailyKing] = useState<DailyKingInfo | null>(
    initialDailyKing,
  );
  const [supportedIds, setSupportedIds] = useState<Set<string>>(
    () => new Set(initialSupportedClipIds),
  );
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(min-width: 768px)").matches
      : false,
  );
  const [activePane, setActivePane] = useState<ActiveHubPane>(() => {
    if (
      initialOpenPanel === "tools" &&
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 768px)").matches
    ) {
      return { type: "hub-tools", section: "today" };
    }
    return null;
  });
  const [activatingClipId, setActivatingClipId] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => {
      setIsDesktop(mq.matches);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!isDesktop) {
      setActivePane((prev) => (prev?.type === "hub-tools" ? null : prev));
    }
  }, [isDesktop]);

  useEffect(() => {
    const handleToggleTools = () => {
      if (typeof window === "undefined") return;
      if (!window.matchMedia("(min-width: 768px)").matches) {
        router.push("/hub/tools?section=today");
        return;
      }
      setActivePane((prev) =>
        prev?.type === "hub-tools"
          ? null
          : { type: "hub-tools", section: "today" },
      );
    };
    window.addEventListener("gsa-hub-toggle-tools", handleToggleTools);
    return () =>
      window.removeEventListener("gsa-hub-toggle-tools", handleToggleTools);
  }, [router]);

  useEffect(() => {
    setVipPin(initialSpotlight ? {
      clip: initialSpotlight,
      vip_buzz_remaining: initialSpotlight.reward_vip_remaining ?? VIP_PIN_GUARANTEED_BUZZES,
      activated_at: initialSpotlight.created_at,
    } : null);
  }, [initialSpotlight]);

  useEffect(() => {
    setDailyKing(initialDailyKing ?? null);
  }, [initialDailyKing]);

  const topUniLower = (initialTopUniversityName ?? "").trim().toLowerCase();

  const focusQueueList = useMemo<ClipItem[]>(() => {
    const byId = new Map<string, ClipItem>();

    for (const c of queue) {
      if (c.creator_uid !== profile.uid && !supportedIds.has(c.clip_id)) {
        byId.set(c.clip_id, c);
      }
    }

    for (const c of waveClips) {
      if (
        !byId.has(c.clip_id) &&
        c.creator_uid !== profile.uid &&
        !c.is_own_clip &&
        !c.is_supported_by_me &&
        !supportedIds.has(c.clip_id)
      ) {
        byId.set(c.clip_id, c);
      }
    }

    return Array.from(byId.values()).sort((a, b) => {
      const aBounty = isBountyClip(a) ? 0 : 1;
      const bBounty = isBountyClip(b) ? 0 : 1;
      if (aBounty !== bBounty) return aBounty - bBounty;

      const aWave1 = a.buzz_count < 5 ? 0 : 1;
      const bWave1 = b.buzz_count < 5 ? 0 : 1;
      if (aWave1 !== bWave1) return aWave1 - bWave1;

      if (aWave1 === 0 && bWave1 === 0) {
        const diff =
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        if (diff !== 0) return diff;
      }

      const aPrio =
        topUniLower &&
        a.creator_university.trim().toLowerCase() === topUniLower
          ? 0
          : 1;
      const bPrio =
        topUniLower &&
        b.creator_university.trim().toLowerCase() === topUniLower
          ? 0
          : 1;
      if (aPrio !== bPrio) return aPrio - bPrio;

      const aHelper = initialHelperScoreByUid[a.creator_uid] ?? 0;
      const bHelper = initialHelperScoreByUid[b.creator_uid] ?? 0;
      if (aHelper !== bHelper) return bHelper - aHelper;

      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [
    queue,
    waveClips,
    supportedIds,
    profile.uid,
    topUniLower,
    initialHelperScoreByUid,
  ]);

  const hasActiveVipPin = Boolean(vipPin && vipPin.vip_buzz_remaining > 0);

  const forYouFeed = useMemo<ClipItem[]>(() => {
    if (
      hasActiveVipPin &&
      vipPin &&
      vipPin.clip.creator_uid !== profile.uid &&
      !supportedIds.has(vipPin.clip.clip_id)
    ) {
      const rest = focusQueueList.filter(
        (c) => c.clip_id !== vipPin.clip.clip_id,
      );
      return [vipPin.clip, ...rest];
    }
    return focusQueueList;
  }, [hasActiveVipPin, vipPin, profile.uid, supportedIds, focusQueueList]);

  const myClipsFeed = useMemo<ClipItem[]>(
    () =>
      [...myClips].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      ),
    [myClips],
  );

  const filteredForYouFeed = useMemo(
    () =>
      waveFilter === "all"
        ? forYouFeed
        : forYouFeed.filter((clip) => {
            const wave =
              clip.buzz_count >= 30
                ? 4
                : clip.buzz_count >= 15
                  ? 3
                  : clip.buzz_count >= 5
                    ? 2
                    : 1;
            return wave === waveFilter;
          }),
    [forYouFeed, waveFilter],
  );
  const activeFeed = feedTab === "for-you" ? filteredForYouFeed : myClipsFeed;

  const activeIndexRef = useRef(0);
  const suppressObserverUntilRef = useRef(0);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    setActiveIndex(0);
    activeIndexRef.current = 0;
    if (feedRef.current) {
      feedRef.current.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [feedTab, waveFilter]);

  useEffect(() => {
    if (activeFeed.length > 0 && activeIndex >= activeFeed.length) {
      setActiveIndex(activeFeed.length - 1);
    } else if (activeFeed.length === 0 && activeIndex !== 0) {
      setActiveIndex(0);
    }
  }, [activeFeed.length, activeIndex]);

  useEffect(() => {
    const container = feedRef.current;
    if (!container || activeFeed.length === 0) return;

    const slides = container.querySelectorAll<HTMLElement>("[data-feed-index]");
    if (slides.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < suppressObserverUntilRef.current) return;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            const idx = Number(entry.target.getAttribute("data-feed-index"));
            if (Number.isFinite(idx)) {
              setActiveIndex(idx);
            }
          }
        }
      },
      {
        root: container,
        threshold: [0.55, 0.8],
      },
    );

    slides.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [activeFeed]);

  // Keep active slide snapped flush whenever viewport resizes (mobile <-> desktop)
  useEffect(() => {
    const container = feedRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;

    let lastHeight = container.clientHeight;
    let rafId: number | null = null;

    const ro = new ResizeObserver(() => {
      const nextHeight = container.clientHeight;
      if (nextHeight === 0 || Math.abs(nextHeight - lastHeight) <= 4) {
        return;
      }
      lastHeight = nextHeight;

      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      suppressObserverUntilRef.current = Date.now() + 180;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const target = container.querySelector<HTMLElement>(
          `[data-feed-index="${activeIndexRef.current}"]`,
        );
        if (target) {
          target.scrollIntoView({ behavior: "auto", block: "start" });
        }
      });
    });

    ro.observe(container);
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      ro.disconnect();
    };
  }, []);

  const scrollToIndex = useCallback(
    (nextIdx: number) => {
      const container = feedRef.current;
      if (!container) return;
      const clamped = Math.max(0, Math.min(activeFeed.length - 1, nextIdx));
      const target = container.querySelector<HTMLElement>(
        `[data-feed-index="${clamped}"]`,
      );
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [activeFeed.length],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isDesktop && activePane) {
        setActivePane(null);
        return;
      }
      if (activePane?.type === "kudos") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, scrollToIndex, activePane, isDesktop]);

  // Keep Desktop comments right pane synced to the currently visible slide (TikTok Web behavior)
  useEffect(() => {
    if (!isDesktop) return;
    setActivePane((prev) => {
      if (prev?.type !== "comments") return prev;
      const currentClip = activeFeed[activeIndex];
      if (!currentClip) return null;
      if (prev.clip.clip_id === currentClip.clip_id) return prev;
      return { type: "comments", clip: currentClip };
    });
  }, [activeFeed, activeIndex, isDesktop]);

  const handleOpenBuzzPage = (
    clip: ClipItem,
    watchSessionId: string,
    source: SupportSource,
  ) => {
    setActivePane({
      type: "kudos",
      clip,
      watchSessionId,
      source,
    });
  };

  const handleOpenComments = useCallback((clip: ClipItem) => {
    setActivePane((prev) =>
      prev?.type === "comments" && prev.clip.clip_id === clip.clip_id && isDesktop
        ? null
        : { type: "comments", clip },
    );
  }, [isDesktop]);

  const handleOrbClick = () => {
    if (!isDesktop) {
      router.push("/hub/tools?section=today");
      return;
    }
    setActivePane((prev) =>
      prev?.type === "hub-tools"
        ? null
        : { type: "hub-tools", section: "today" },
    );
  };

  const liveWaveClipsForTools = useMemo<WaveClipItem[]>(
    () =>
      waveClips.map((clip) => ({
        ...clip,
        is_supported_by_me:
          clip.is_supported_by_me || supportedIds.has(clip.clip_id),
        is_own_clip: clip.creator_uid === profile.uid,
      })),
    [waveClips, supportedIds, profile.uid],
  );

  const handleBuzzConfirmed = async (
    confirmedClip: ClipItem,
    result: ConfirmBuzzSuccessPayload,
  ) => {
    setSupportedIds((prev) => {
      const next = new Set(prev);
      next.add(confirmedClip.clip_id);
      return next;
    });

    const isBounty = isBountyClip(confirmedClip);
    const awardedPts = result.buzz_more_awarded;
    const nextDailyCount = result.daily_buzz_count;

    if (confirmedClip.is_shadow_boost) {
      void refreshShadowClips();
    }

    const prevUnlocked = ticketSummary.unlockedCount;
    setWeeklySupportCount(result.weekly_support_count);
    setWallet((prev) => {
      const nextWeeklyBuzz = result.weekly_support_count;
      const nextBacklogUnlockedCount =
        1 +
        (nextWeeklyBuzz >= 2 ? 1 : 0) +
        (nextWeeklyBuzz >= 4 ? 1 : 0);
      return {
        ...prev,
        daily_buzz_count: nextDailyCount,
        daily_buzz_limit: result.daily_buzz_limit,
        weekly_buzz_earned: nextWeeklyBuzz,
        weekly_buzz_more: result.weekly_buzz_more,
        season_buzz_more: result.season_buzz_more,
        backlog_unlocked_tickets: nextBacklogUnlockedCount,
        backlog_unlocked:
          prev.backlog_submitted_this_week < nextBacklogUnlockedCount,
      };
    });
    setProfile((prev) => ({
      ...prev,
      daily_buzz_count: nextDailyCount,
      weekly_buzz_earned: Math.max(
        prev.weekly_buzz_earned ?? 0,
        result.weekly_support_count,
      ),
      weekly_buzz_more: result.weekly_buzz_more,
      season_buzz_more: result.season_buzz_more,
      total_supports_all_time: (prev.total_supports_all_time ?? 0) + 1,
    }));
    setActivePane(null);

    setQueue((prev) => prev.filter((c) => c.clip_id !== confirmedClip.clip_id));
    setWaveClips((prev) =>
      prev.map((c) =>
        c.clip_id === confirmedClip.clip_id
          ? {
              ...c,
              buzz_count: result.buzz_count,
              is_supported_by_me: true,
            }
          : c,
      ),
    );

    const buzzMoreBadge = isSupporter
      ? `+${awardedPts} pts`
      : isBounty
        ? `+${awardedPts} pts (+5 Bounty)`
        : result.is_retro_bonus
          ? `+${awardedPts} pts (1.5x Retro)`
          : `+${awardedPts} pts`;

    if (!isSupporter && result.unlocked_tickets > prevUnlocked) {
      const unlockedMission = Math.min(
        3,
        Math.max(1, result.unlocked_tickets),
      ) as 1 | 2 | 3;
      showToast(
        `${t.hub.buzzToastUnlockedPrefix}${result.unlocked_tickets} · ${buzzMoreBadge}`,
        "success",
        {
          description: `${t.hub.ticketUnlockedDesc}${unlockedMission}`,
          action: {
            label: t.nav.submitShort,
            onClick: () => openSubmitSheet(unlockedMission),
          },
          duration: 6000,
        },
      );
    } else {
      showToast(
        isSupporter
          ? isTh
            ? `ปั๊มใจสำเร็จ! ส่ง ${buzzMoreBadge} ช่วยดันจังหวัดและมหาลัยของคุณแล้ว`
            : `Buzz sent! ${buzzMoreBadge} added to your campus & province`
          : isTh
            ? `ส่ง Buzz สำเร็จ · ${buzzMoreBadge} เข้าคะแนนมหาลัย`
            : `Buzz sent · ${buzzMoreBadge} credited to your university`,
        "success",
      );
    }

    refreshHabitState();
    refreshAppData();
  };

  const handleUseFreeGachaVipPin = async (clip: ClipItem) => {
    try {
      const result = await runRewardAction("use_vip", clip.clip_id);
      applyRewardStatus(result);
      refreshAppData();
      showToast(isTh ? "ใช้บัตรปักหมุด VIP ฟรีแล้ว" : "Free VIP Pin activated", "success");
    } catch {
      showToast(isTh ? "ใช้บัตรปักหมุด VIP ไม่สำเร็จ" : "Could not activate the free VIP Pin.", "error");
    }
  };

  const handleActivateSpotlight = async (clip: ClipItem) => {
    if (activatingClipId) return;
    if (wallet.honey_spendable < SPOTLIGHT_COST_HONEY) {
      showToast(t.hub.spotlightNeedHoney, "warning");
      return;
    }
    setActivatingClipId(clip.clip_id);
    const toastId = toast.loading(
      isTh
        ? "กำลังปักหมุด VIP การันตี 10 Buzz..."
        : "Activating Guaranteed 10-Buzz VIP Pin...",
    );

    const result = await activateSpotlightAction({ clip_id: clip.clip_id }).catch(() => null);
    setActivatingClipId(null);
    if (!result?.ok || !result.data) {
      toast.update(toastId, { type: "error", title: result?.error ?? (isTh ? "ปักหมุดไม่สำเร็จ" : "Could not activate the VIP Pin.") });
      return;
    }
    const nextSpendable = result.data.honey_spendable;
    setWallet((prev) => ({
      ...prev,
      honey_spendable: nextSpendable,
    }));

    toast.update(toastId, {
      type: "success",
      title: isTh
        ? "เปิดใช้งาน VIP Pin สำเร็จ · ปักหมุดบนสุดจนครบ 10 Buzz จริง"
        : "VIP Pin active · Pinned at the top until 10 verified Buzzes",
      duration: 5000,
    });
    refreshAppData();
  };

  const desktopPaneOpen = isDesktop && activePane !== null;
  const mobileSheetOpen =
    !isDesktop &&
    (activePane?.type === "comments" || activePane?.type === "kudos");

  const renderCommentsPane = (clip: ClipItem) => (
    <section
      aria-label={isTh ? "คอมเมนต์และรีวิว" : "Comments and reviews"}
      className="flex h-full min-h-0 flex-col bg-surface-container-lowest text-on-surface"
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-outline-variant/45 px-4 pb-3 pt-3.5">
        <UserAvatar
          src={clip.creator_avatar_url}
          name={clip.creator_name}
          size="sm"
          frame={
            clip.creator_uid === profile.uid
              ? equippedFrame
              : sanitizeAvatarFrameId(clip.creator_frame)
          }
        />
        <div className="min-w-0 flex-1">
          <h2 className="thai-safe truncate text-base font-bold leading-snug text-on-surface">
            {isTh ? "รีวิว & คอมเมนต์" : "Comments & reviews"}
          </h2>
          <p className="thai-safe truncate text-xs text-on-surface-variant">
            {clip.creator_name} · {platformLabel(clip.platform)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActivePane(null)}
          aria-label={isTh ? "ปิดคอมเมนต์" : "Close comments"}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
        >
          <X className="h-5 w-5 stroke-[1.9]" aria-hidden="true" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-hidden">
        <ClipSocial
          key={clip.clip_id}
          clipId={clip.clip_id}
          isOwnClip={clip.creator_uid === profile.uid}
          showEmptyState
          layout="pane"
        />
      </div>
    </section>
  );

  return (
    <div className="relative flex h-dvh w-full overflow-hidden bg-black md:flex-row md:bg-surface-container-low md:p-3">
      {/* Main Cinema Video Stage (Shrinks smoothly to the left when Desktop Right Pane opens) */}
      <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-black md:rounded-[20px]">
        {/* Top-Left Live Animated Mission Center Status Orb */}
        <div
          className="pointer-events-none absolute left-3 top-0 z-40 pt-2 md:left-4 md:top-3 md:pt-0"
          style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top, 0px))" }}
        >
          <HubStatusOrbButton
            isPaneOpen={isDesktop && activePane?.type === "hub-tools"}
            waveFilter={waveFilter}
            onClick={handleOrbClick}
          />
        </div>

        {/* Floating Minimal Top Tabs: For You | My Clips */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-center gap-6 px-4 pb-2 pt-3 md:top-2 md:pt-4"
          style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
        >
          <button
            type="button"
            onClick={() => setFeedTab("for-you")}
            className="pointer-events-auto relative flex flex-col items-center gap-1 py-1"
          >
            <span
              className={`thai-safe text-sm font-semibold drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] transition-colors ${
                feedTab === "for-you"
                  ? "text-white"
                  : "text-white/55 hover:text-white/85"
              }`}
            >
              {isTh ? "สำหรับคุณ" : "For You"}
            </span>
            <span
              className={`h-[3px] w-7 rounded-full bg-[#FBBC04] transition-opacity ${
                feedTab === "for-you" ? "opacity-100" : "opacity-0"
              }`}
            />
          </button>

          {!isSupporter ? (
            <button
              type="button"
              onClick={() => setFeedTab("mine")}
              className="pointer-events-auto relative flex flex-col items-center gap-1 py-1"
            >
              <span
                className={`thai-safe inline-flex items-center gap-1.5 text-sm font-semibold drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] transition-colors ${
                  feedTab === "mine"
                    ? "text-white"
                    : "text-white/55 hover:text-white/85"
                }`}
              >
                <span>{isTh ? "คลิปของฉัน" : "My Clips"}</span>
                {myClips.length > 0 ? (
                  <span className="tabular-nums text-xs opacity-80">
                    ({myClips.length})
                  </span>
                ) : null}
              </span>
              <span
                className={`h-[3px] w-7 rounded-full bg-[#FBBC04] transition-opacity ${
                  feedTab === "mine" ? "opacity-100" : "opacity-0"
                }`}
              />
            </button>
          ) : (
            <Link
              href="/community#territory-map"
              className="pointer-events-auto relative flex flex-col items-center gap-1 py-1"
            >
              <span className="thai-safe inline-flex items-center gap-1 text-sm font-semibold text-[#FBBC04] drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] hover:text-white">
                <MapPin className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                <span>{isTh ? "แผนที่ 77 จว." : "77-Prov Map"}</span>
              </span>
              <span className="h-[3px] w-7 rounded-full bg-[#FBBC04] opacity-0" />
            </Link>
          )}
        </div>

        {/* Desktop Floating Up / Down Video Stepper (Docked inside Cinema Stage) */}
        {activeFeed.length > 1 ? (
          <div className="absolute right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 md:flex">
            <button
              type="button"
              disabled={activeIndex <= 0}
              onClick={() => scrollToIndex(activeIndex - 1)}
              aria-label={isTh ? "คลิปก่อนหน้า" : "Previous clip"}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-25"
            >
              <ChevronUp className="h-5 w-5 stroke-[2]" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={activeIndex >= activeFeed.length - 1}
              onClick={() => scrollToIndex(activeIndex + 1)}
              aria-label={isTh ? "คลิปถัดไป" : "Next clip"}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-25"
            >
              <ChevronDown className="h-5 w-5 stroke-[2]" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Full-Height Vertical Scroll-Snap Video Feed */}
        <div
          ref={feedRef}
          className="tiktok-snap-feed h-[calc(100dvh-78px-env(safe-area-inset-bottom,0px))] w-full snap-y snap-mandatory overflow-y-auto overscroll-y-contain scroll-smooth md:h-full"
        >
          {activeFeed.length > 0 ? (
            activeFeed.map((clip, idx) => {
              const isMine = clip.creator_uid === profile.uid;
              const isThisVip =
                hasActiveVipPin && vipPin?.clip.clip_id === clip.clip_id;
              return (
                <div
                  key={`${feedTab}-${clip.clip_id}`}
                  data-feed-index={idx}
                  className="h-full w-full snap-start snap-always"
                >
                  <TikTokFeedItem
                    clip={clip}
                    isActive={idx === activeIndex}
                    shouldPreloadMeta={Math.abs(idx - activeIndex) <= 1}
                    currentCampaignWeek={wallet.current_campaign_week}
                    alreadySupported={supportedIds.has(clip.clip_id)}
                    isOwnClip={isMine}
                    vipRemaining={
                      isThisVip && vipPin ? vipPin.vip_buzz_remaining : null
                    }
                    canUseFreeVipPin={
                      isMine && habitState.gachaVipFreeTickets > 0
                    }
                    canAffordVipPin={
                      isMine && wallet.honey_spendable >= SPOTLIGHT_COST_HONEY
                    }
                    hasActiveVipPin={hasActiveVipPin}
                    embeddedInStage
                    onOpenComments={handleOpenComments}
                    isCommentsOpen={
                      desktopPaneOpen &&
                      activePane?.type === "comments" &&
                      activePane.clip.clip_id === clip.clip_id
                    }
                    onConfirmClick={handleOpenBuzzPage}
                    onWatchRequiredHint={(secLeft, pts, hasStarted) => {
                      const effectivePts = isSupporter ? 5 : pts;
                      showToast(
                        hasStarted
                          ? isTh
                            ? `เหลือเวลาดูในแอปจริงอีก ${secLeft} วิ เพื่อส่ง Buzz รับ +${effectivePts} pts`
                            : `Watch ${secLeft}s more in the real app to earn +${effectivePts} pts`
                          : isTh
                            ? `กดเปิดคลิปในแอปจริงเพื่อดูและกดไลก์ครบ 25 วิ รับ +${effectivePts} pts`
                            : `Open the clip in the real app for 25s to like, comment & earn +${effectivePts} pts`,
                        "info",
                      );
                    }}
                    onActivateFreeVipPin={handleUseFreeGachaVipPin}
                    onActivatePaidVipPin={(c) => void handleActivateSpotlight(c)}
                  />
                </div>
              );
            })
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-video-surface px-6 text-center text-white">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white">
                {feedTab === "mine" ? (
                  <Video className="h-6 w-6 stroke-[1.75]" aria-hidden="true" />
                ) : (
                  <CheckCircle2
                    className="h-6 w-6 stroke-[1.75]"
                    aria-hidden="true"
                  />
                )}
              </div>

              <p className="thai-safe mt-4 text-base font-semibold">
                {feedTab === "mine"
                  ? isTh
                    ? "ยังไม่มีคลิปในคิวของคุณสัปดาห์นี้"
                    : "You haven't submitted a clip yet"
                  : isTh
                    ? "คุณช่วยดูครบทุกคลิปในคิวแล้ว"
                    : "You've caught up on every clip"}
              </p>
              <p className="thai-safe mt-1.5 max-w-xs text-xs leading-relaxed text-white/80">
                {isSupporter
                  ? isTh
                    ? "ขอบคุณกองเชียร์! กลับไปเช็กคะแนนจังหวัดของคุณบนแผนที่สด 77 จังหวัดได้เลย"
                    : "Thanks for rallying! Check your province's live ranking on the 77-Province Map."
                  : feedTab === "mine"
                    ? isTh
                      ? "ไม่ต้องถ่ายใหม่! เอาคลิปเก่าที่เคยลงแล้วบน TikTok / Reels / Shorts มาก๊อปลิงก์วางให้เพื่อนช่วยดันยอดได้เลยใน 10 วิ"
                      : "No need to film a new video! Paste any existing TikTok, Reels, or Shorts link you already posted."
                    : isTh
                      ? "ไม่ต้องถ่ายใหม่! เอาคลิปเก่าที่เคยลงไว้แล้วมาวางให้เพื่อนช่วยปั๊มใจได้เลย"
                      : "No need to film new — paste any existing clip link so peers can boost it!"}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                {isSupporter ? (
                  <Link
                    href="/map"
                    className="thai-safe inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-honey px-5 text-xs font-semibold text-on-honey-container hover:bg-honey-hover"
                  >
                    <MapPin className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                    <span>
                      {isTh ? "ดูแผนที่สด 77 จังหวัด" : "View Live 77-Province Map"}
                    </span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => openSubmitSheet()}
                    className="thai-safe inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-honey px-5 text-xs font-semibold text-on-honey-container hover:bg-honey-hover"
                  >
                    <Plus className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                    <span>
                      {feedTab === "mine"
                        ? isTh
                          ? "วางลิงก์คลิปเก่า / คลิปใหม่เลย"
                          : "Paste existing or new clip"
                        : isTh
                          ? "วางลิงก์คลิปของคุณ"
                          : "Submit clip link"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Desktop TikTok-Style Docked Right Side Pane (Hub Tools | Comments | Buzz) */}
      <aside
        aria-label={isTh ? "แผงด้านข้าง" : "Side pane"}
        aria-hidden={!desktopPaneOpen}
        className={`hidden h-full min-h-0 shrink-0 overflow-hidden rounded-[24px] bg-surface-container-lowest shadow-sm transition-[width,margin,opacity] duration-300 ease-[var(--m3e-spring-spatial-default)] md:flex md:flex-col ${
          desktopPaneOpen
            ? "ml-3 w-[360px] opacity-100 xl:w-[416px]"
            : "pointer-events-none ml-0 w-0 opacity-0"
        }`}
      >
        <div className="flex h-full min-h-0 w-[360px] flex-col xl:w-[416px]">
          {desktopPaneOpen && activePane?.type === "hub-tools" ? (
            <HubToolsPage
              mode="pane"
              initialSection={activePane.section}
              totalBuzzes={initialTotalBuzzes}
              universityStanding={initialUniversityStanding}
              topUniversities={initialTopUniversities}
              dailyKing={dailyKing}
              waveClips={liveWaveClipsForTools}
              queuePreview={focusQueueList}
              selectedWave={waveFilter}
              onSelectWave={(wave) => setWaveFilter(wave)}
              onClose={() => setActivePane(null)}
            />
          ) : null}

          {desktopPaneOpen && activePane?.type === "comments"
            ? renderCommentsPane(activePane.clip)
            : null}

          {desktopPaneOpen && activePane?.type === "kudos" ? (
            <KudosPage
              presentation="embedded"
              clip={activePane.clip}
              watchSessionId={activePane.watchSessionId}
              source={activePane.source}
              isSimulation={activePane.clip.creator_uid === profile.uid}
              onClose={() => setActivePane(null)}
              onConfirmed={(c, res) => void handleBuzzConfirmed(c, res)}
            />
          ) : null}
        </div>
      </aside>

      {/* Mobile Full-Height Bottom Sheet (Slides straight up to max 94dvh height) */}
      <HubMobileFullSheet
        open={mobileSheetOpen}
        onClose={() => setActivePane(null)}
        ariaLabel={
          activePane?.type === "kudos"
            ? isTh
              ? "ส่ง Buzz"
              : "Send Buzz"
            : isTh
              ? "รีวิวและคอมเมนต์"
              : "Comments and reviews"
        }
      >
        {mobileSheetOpen && activePane?.type === "comments"
          ? renderCommentsPane(activePane.clip)
          : null}

        {mobileSheetOpen && activePane?.type === "kudos" ? (
          <KudosPage
            presentation="embedded"
            clip={activePane.clip}
            watchSessionId={activePane.watchSessionId}
            source={activePane.source}
            isSimulation={activePane.clip.creator_uid === profile.uid}
            onClose={() => setActivePane(null)}
            onConfirmed={(c, res) => void handleBuzzConfirmed(c, res)}
          />
        ) : null}
      </HubMobileFullSheet>
    </div>
  );
}
