"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eAvatar } from "@m3e/react/avatar";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import { M3eHeading } from "@m3e/react/heading";
import { M3eLoadingIndicator } from "@m3e/react/loading-indicator";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { QueueCardsSkullet } from "@/components/shared/SkulletSkeletons";
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  ExternalLink,
  Eye,
  Flame,
  Lightbulb,
  Lock,
  Mail,
  MessageSquareQuote,
  Plus,
  RefreshCw,
  Sparkles,
  Ticket,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import {
  activateSpotlightAction,
  fetchBuzzQueueAction,
  fetchWaveFeedAction,
} from "@/app/actions";
import { useLocale } from "@/components/i18n/LocaleContext";
import { HoneyIcon, PlatformIcon } from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  MIN_WATCH_DURATION_SEC,
  SPOTLIGHT_COST_HONEY,
  formatRelativeBangkok,
  formatSpotlightRemaining,
  getClipVideoLinks,
  getClipWave,
  getInitials,
  getWaveMeta,
  isRetroClip,
  platformLabel,
} from "@/lib/buzz";
import {
  getLocalSupportedClipIds,
  getLocalUniversityBonus,
  saveLocalBuzz,
} from "@/lib/local-backup";
import { formatUniversityCompact } from "@/lib/universities";
import type {
  ClipItem,
  SpotlightClipItem,
  SupportKudosItem,
  SupportSource,
  WaveClipItem,
  WaveNumber,
} from "@/types/buzz";
import { BuzzerHiveBar, type UniversityStanding } from "./BuzzerHiveBar";
import { ClipQueueCard } from "./ClipQueueCard";
import { KudosDrawer, type ConfirmBuzzSuccessPayload } from "./KudosDrawer";
import { TicketStatusBar } from "./TicketStatusBar";

export interface BuzzHubClientProps {
  initialQueue: ClipItem[];
  initialSpotlight: SpotlightClipItem | null;
  initialWaveFeed: WaveClipItem[];
  initialRecentKudos: SupportKudosItem[];
  initialTotalBuzzes?: number;
  initialUniversityStanding?: UniversityStanding | null;
  weekId: string;
}

type WaveFilterValue = "ALL" | "1" | "2" | "3" | "4";

export function BuzzHubClient({
  initialQueue,
  initialSpotlight,
  initialWaveFeed,
  initialRecentKudos,
  initialTotalBuzzes = 0,
  initialUniversityStanding = null,
}: BuzzHubClientProps) {
  const { locale, t } = useLocale();
  const {
    profile,
    wallet,
    setWallet,
    ticketSummary,
    setWeeklySupportCount,
    myClips,
    setMyClips,
    openSubmitSheet,
    showToast,
    refreshAppData,
  } = useAppShell();

  const [queue, setQueue] = useState<ClipItem[]>(initialQueue);
  const [totalBuzzes, setTotalBuzzes] = useState<number>(initialTotalBuzzes);
  const [spotlight, setSpotlight] = useState<SpotlightClipItem | null>(
    initialSpotlight,
  );
  const [spotlightTimer, setSpotlightTimer] = useState(() =>
    formatSpotlightRemaining(initialSpotlight?.spotlight_expires_at),
  );
  const [waveFilter, setWaveFilter] = useState<WaveFilterValue>("ALL");
  const [retroOnly, setRetroOnly] = useState(false);
  const [myClipsOnly, setMyClipsOnly] = useState(false);
  const [waveClips, setWaveClips] = useState<WaveClipItem[]>(initialWaveFeed);
  const [isWaveLoading, setIsWaveLoading] = useState(false);

  const [recentKudos] = useState<SupportKudosItem[]>(initialRecentKudos);
  const [selectedBuzzTarget, setSelectedBuzzTarget] = useState<{
    clip: ClipItem;
    watchDurationSec: number;
    source: SupportSource;
  } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Inline 2-step confirmation for Spotlight activation (no window.confirm)
  const [confirmSpotlightClipId, setConfirmSpotlightClipId] = useState<
    string | null
  >(null);
  const [activatingClipId, setActivatingClipId] = useState<string | null>(null);

  const skippedIdsRef = useRef<Set<string>>(new Set());
  const supportedIdsRef = useRef<Set<string>>(new Set());
  const [skippedCount, setSkippedCount] = useState(0);

  useEffect(() => {
    setSpotlight(initialSpotlight);
    setSpotlightTimer(
      formatSpotlightRemaining(initialSpotlight?.spotlight_expires_at),
    );
  }, [initialSpotlight]);

  useEffect(() => {
    if (!spotlight?.spotlight_expires_at) return;

    const tick = () => {
      const next = formatSpotlightRemaining(spotlight.spotlight_expires_at);
      setSpotlightTimer(next);
      if (!next.active) {
        setSpotlight(null);
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [spotlight?.spotlight_expires_at]);

  useEffect(() => {
    const localIds = getLocalSupportedClipIds(profile.uid);
    if (localIds.size === 0) return;
    localIds.forEach((id) => supportedIdsRef.current.add(id));
    setQueue((prev) => prev.filter((c) => !localIds.has(c.clip_id)));
    setWaveClips((prev) =>
      prev.map((c) =>
        localIds.has(c.clip_id) ? { ...c, is_supported_by_me: true } : c,
      ),
    );
  }, [profile.uid]);

  const isDailyCapped = wallet.daily_buzz_count >= wallet.daily_buzz_limit;

  const loadQueue = async (excludeIds: string[]) => {
    setIsRefreshing(true);
    const res = await fetchBuzzQueueAction({ exclude_ids: excludeIds });
    setIsRefreshing(false);

    if (!res.ok) {
      return [];
    }

    const nextClips = (res.data ?? []).filter(
      (c) => !supportedIdsRef.current.has(c.clip_id),
    );
    setQueue(nextClips);
    return nextClips;
  };

  const loadWaveFeed = async (nextFilter: WaveFilterValue) => {
    setIsWaveLoading(true);
    const waveArg: WaveNumber | null =
      nextFilter === "ALL"
        ? null
        : (Number.parseInt(nextFilter, 10) as WaveNumber);
    const res = await fetchWaveFeedAction({ wave: waveArg, limit: 16 });
    setIsWaveLoading(false);

    if (!res.ok) {
      showToast(res.error ?? t.hub.loadQueueError, "error");
      return;
    }
    setWaveClips(res.data ?? []);
  };

  const selectWaveFilter = (next: WaveFilterValue) => {
    if (next === waveFilter && !retroOnly) return;
    setWaveFilter(next);
    void loadWaveFeed(next);
  };

  const handleSkipAndRefresh = async () => {
    for (const item of queue) {
      skippedIdsRef.current.add(item.clip_id);
    }
    setSkippedCount(skippedIdsRef.current.size);

    const excludeAll = Array.from(
      new Set([...skippedIdsRef.current, ...supportedIdsRef.current]),
    );
    const nextClips = await loadQueue(excludeAll);
    if (nextClips.length === 0 && skippedIdsRef.current.size > 0) {
      showToast(t.hub.noMoreUnvisited, "info");
    }
  };

  const handleResetSkipped = async () => {
    skippedIdsRef.current.clear();
    setSkippedCount(0);
    const excludeSupported = Array.from(supportedIdsRef.current);
    await loadQueue(excludeSupported);
  };

  const handleOpenConfirmDrawer = (
    clip: ClipItem,
    watchDurationSec: number,
    source: SupportSource,
  ) => {
    setSelectedBuzzTarget({
      clip,
      watchDurationSec: Math.max(MIN_WATCH_DURATION_SEC, watchDurationSec),
      source,
    });
  };

  const handleBuzzConfirmed = async (
    confirmedClip: ClipItem,
    result: ConfirmBuzzSuccessPayload,
  ) => {
    supportedIdsRef.current.add(confirmedClip.clip_id);
    skippedIdsRef.current.delete(confirmedClip.clip_id);
    setSkippedCount(skippedIdsRef.current.size);

    saveLocalBuzz(
      profile.uid,
      {
        clip_id: confirmedClip.clip_id,
        kudos_message: "",
        week_id: wallet.week_id,
        bangkok_date: wallet.bangkok_date,
        buzz_more_awarded: result.buzz_more_awarded || 10,
        created_at: new Date().toISOString(),
      },
      profile.university,
    );

    const prevUnlocked = ticketSummary.unlockedCount;
    setTotalBuzzes((prev) => prev + 1);
    setWeeklySupportCount((prev) =>
      Math.max(prev + 1, result.weekly_support_count),
    );
    setWallet((prev) => {
      const nextWeeklyBuzz = Math.max(
        prev.weekly_buzz_earned + 1,
        result.weekly_support_count,
      );
      const nextBacklogUnlockedCount =
        1 +
        (nextWeeklyBuzz >= 2 ? 1 : 0) +
        (nextWeeklyBuzz >= 4 ? 1 : 0);
      return {
        ...prev,
        daily_buzz_count: Math.max(
          prev.daily_buzz_count + 1,
          result.daily_buzz_count,
        ),
        daily_buzz_limit: result.daily_buzz_limit,
        weekly_buzz_earned: nextWeeklyBuzz,
        weekly_buzz_more: Math.max(
          result.weekly_buzz_more || 0,
          prev.weekly_buzz_more + (result.buzz_more_awarded || 10),
        ),
        season_buzz_more: Math.max(
          result.season_buzz_more || 0,
          prev.season_buzz_more + (result.buzz_more_awarded || 10),
        ),
        backlog_unlocked_tickets: nextBacklogUnlockedCount,
        backlog_unlocked:
          prev.backlog_submitted_this_week < nextBacklogUnlockedCount,
      };
    });
    setSelectedBuzzTarget(null);

    const remaining = queue.filter((c) => c.clip_id !== confirmedClip.clip_id);
    setQueue(remaining);

    // Update Spotlight and Wave Feed optimistically
    setSpotlight((prev) =>
      prev && prev.clip_id === confirmedClip.clip_id
        ? { ...prev, buzz_count: result.buzz_count, is_supported_by_me: true }
        : prev,
    );
    setWaveClips((prev) =>
      prev.map((c) =>
        c.clip_id === confirmedClip.clip_id
          ? {
              ...c,
              buzz_count: result.buzz_count,
              wave_number: getClipWave(result.buzz_count),
              is_supported_by_me: true,
            }
          : c,
      ),
    );

    const buzzMoreBadge = result.is_retro_bonus
      ? `+${result.buzz_more_awarded} Buzz More (1.5x Retro!)`
      : `+${result.buzz_more_awarded} Buzz More`;

    if (result.unlocked_tickets > prevUnlocked) {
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
      const nextTarget =
        result.weekly_support_count < 3
          ? 2
          : result.weekly_support_count < 6
            ? 3
            : null;
      showToast(
        nextTarget
          ? `${t.hub.buzzToastProgressPrefix}${nextTarget} · ${buzzMoreBadge}`
          : `${t.hub.buzzToastDone} · ${buzzMoreBadge}`,
        "success",
      );
    }

    refreshAppData();

    if (remaining.length === 0) {
      const excludeAll = Array.from(
        new Set([...skippedIdsRef.current, ...supportedIdsRef.current]),
      );
      await loadQueue(excludeAll);
    }
  };

  const handleActivateSpotlight = async (clip: ClipItem) => {
    if (activatingClipId) return;
    setActivatingClipId(clip.clip_id);
    const toastId = toast.loading(t.hub.spotlightTitle);

    const res = await activateSpotlightAction({ clip_id: clip.clip_id });
    setActivatingClipId(null);
    setConfirmSpotlightClipId(null);

    if (!res.ok || !res.data) {
      toast.update(toastId, {
        type: "error",
        title: res.error ?? t.hub.spotlightActiveElsewhere,
        duration: 5500,
      });
      return;
    }

    toast.update(toastId, {
      type: "success",
      title: t.hub.spotlightSuccess,
      duration: 5000,
    });

    setWallet((prev) => ({
      ...prev,
      honey_spendable: res.data!.honey_spendable,
    }));
    setMyClips((prev) =>
      prev.map((c) =>
        c.clip_id === clip.clip_id
          ? { ...c, spotlight_expires_at: res.data!.spotlight_expires_at }
          : c,
      ),
    );
    setSpotlight({
      ...clip,
      spotlight_expires_at: res.data.spotlight_expires_at,
      is_own_clip: true,
      is_supported_by_me: false,
    });
    refreshAppData();
  };

  const activeSlots = useMemo(() => ticketSummary.slots, [ticketSummary.slots]);
  const backlogClips = useMemo(
    () =>
      myClips.filter(
        (c) =>
          typeof c.mission_week === "number" &&
          c.mission_week < wallet.current_campaign_week,
      ),
    [myClips, wallet.current_campaign_week],
  );

  // Merge user's own clips into waveClips so newly submitted clips always appear in the 4-Wave Feed
  const mergedWaveClips = useMemo<WaveClipItem[]>(() => {
    const map = new Map<string, WaveClipItem>();
    for (const c of waveClips) {
      map.set(c.clip_id, {
        ...c,
        is_own_clip: c.is_own_clip || c.creator_uid === profile.uid,
      });
    }
    for (const own of myClips) {
      if (!map.has(own.clip_id)) {
        const wn = getClipWave(own.buzz_count);
        map.set(own.clip_id, {
          ...own,
          wave_number: wn,
          is_supported_by_me: false,
          is_own_clip: true,
        });
      }
    }
    return Array.from(map.values());
  }, [waveClips, myClips, profile.uid]);

  const kudosByClipMap = useMemo(() => {
    const map = new Map<string, SupportKudosItem[]>();
    for (const k of recentKudos) {
      const list = map.get(k.clip_id) ?? [];
      list.push(k);
      map.set(k.clip_id, list);
    }
    return map;
  }, [recentKudos]);

  const retroWaveCount = useMemo(
    () =>
      mergedWaveClips.filter((c) => isRetroClip(c, wallet.current_campaign_week))
        .length,
    [mergedWaveClips, wallet.current_campaign_week],
  );
  const [showStatsDrawer, setShowStatsDrawer] = useState(false);

  const visibleWaveClips = useMemo(() => {
    let list = mergedWaveClips;
    if (waveFilter !== "ALL") {
      const targetWave = Number.parseInt(waveFilter, 10);
      list = list.filter((c) => getClipWave(c.buzz_count) === targetWave);
    }
    if (retroOnly) {
      list = list.filter((c) => isRetroClip(c, wallet.current_campaign_week));
    }
    if (myClipsOnly) {
      list = list.filter(
        (c) => c.is_own_clip || c.creator_uid === profile.uid,
      );
    }

    // For You Sorting: fresh unwatched peer clips ALWAYS stay on top;
    // already-watched / buzzed clips automatically sink to the bottom.
    return [...list].sort((a, b) => {
      const aDone = a.is_supported_by_me ? 1 : 0;
      const bDone = b.is_supported_by_me ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;

      const aMine = a.is_own_clip || a.creator_uid === profile.uid ? 1 : 0;
      const bMine = b.is_own_clip || b.creator_uid === profile.uid ? 1 : 0;
      if (!myClipsOnly && aMine !== bMine) return aMine - bMine;

      return (a.buzz_count ?? 0) - (b.buzz_count ?? 0);
    });
  }, [
    mergedWaveClips,
    waveFilter,
    retroOnly,
    myClipsOnly,
    wallet.current_campaign_week,
    profile.uid,
  ]);
  const hasActiveSpotlight = Boolean(spotlight && spotlightTimer.active);

  const nextLockedSlot = ticketSummary.slots.find((s) => s.state === "locked");
  const clipsToUnlockNext = nextLockedSlot
    ? Math.max(0, nextLockedSlot.requiredSupports - wallet.weekly_buzz_earned)
    : 0;
  const localUniBonus = getLocalUniversityBonus(profile.uid, profile.university);
  const myUniCompact = formatUniversityCompact(profile.university, locale);
  const liveUniStanding = useMemo(() => {
    if (!initialUniversityStanding && !profile.university) return null;
    return {
      rank: initialUniversityStanding?.rank ?? 0,
      university:
        initialUniversityStanding?.university || profile.university || "",
      weekly_buzz_more:
        (initialUniversityStanding?.weekly_buzz_more ?? 0) + localUniBonus,
      total_universities: initialUniversityStanding?.total_universities ?? 0,
    };
  }, [initialUniversityStanding, profile.university, localUniBonus]);

  const waveFilterOptions: { value: WaveFilterValue; label: string }[] = [
    { value: "ALL", label: t.hub.waveAll },
    { value: "1", label: t.hub.wave1 },
    { value: "2", label: t.hub.wave2 },
    { value: "3", label: t.hub.wave3 },
    { value: "4", label: t.hub.wave4 },
  ];

  return (
    <div className="flex flex-col gap-5 pb-10">
      {/* Compact Video-First Top Header Pill Bar (Videos stay immediately above the fold) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center gap-2">
          {/* Tiny Ticket Progress Pill */}
          <button
            type="button"
            onClick={() => setShowStatsDrawer((prev) => !prev)}
            aria-expanded={showStatsDrawer}
            className="thai-safe inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#1A73E8]/30 bg-[#F0F7FF] px-3 py-1 text-xs font-semibold text-[#174EA6] transition-colors hover:bg-[#E8F0FE]"
          >
            <Ticket className="h-3.5 w-3.5 shrink-0 stroke-[2]" aria-hidden="true" />
            <span>
              {ticketSummary.remainingUnlockedCount > 0
                ? locale === "th"
                  ? `ตั๋วพร้อมใช้ ${ticketSummary.remainingUnlockedCount} ใบ`
                  : `${ticketSummary.remainingUnlockedCount} ticket ready`
                : clipsToUnlockNext > 0
                  ? locale === "th"
                    ? `อีก ${clipsToUnlockNext} คลิป ปลดล็อกตั๋วถัดไป`
                    : `${clipsToUnlockNext} more clips to unlock ticket`
                  : locale === "th"
                    ? "ส่งครบ 3 ตั๋วแล้ว"
                    : "All 3 tickets sent"}
            </span>
            {showStatsDrawer ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          {/* Compact University Standing Pill -> Links directly to Podium */}
          {liveUniStanding ? (
            <Link
              href="/community"
              className="thai-safe inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#CBD5E1] hover:bg-[#F1F5F9]"
            >
              <Trophy className="h-3.5 w-3.5 shrink-0 text-[#B45309] stroke-[2]" aria-hidden="true" />
              <span className="tabular-nums">
                {myUniCompact || liveUniStanding.university}
                {liveUniStanding.rank > 0 ? ` #${liveUniStanding.rank}` : ""} ·{" "}
                {liveUniStanding.weekly_buzz_more.toLocaleString()} pts
              </span>
            </Link>
          ) : null}

          <span className="thai-safe hidden items-center gap-1 rounded-full bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#64748B] xl:inline-flex">
            <Zap className="h-3 w-3 shrink-0 fill-[#FBBC04] text-[#9A4A00]" aria-hidden="true" />
            <span>
              {locale === "th" ? "ซิงก์สำรองอัตโนมัติ" : "Auto-backup on"}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void handleSkipAndRefresh()}
            className="thai-safe inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 stroke-[2] ${isRefreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{locale === "th" ? "สุ่มใหม่" : "Refresh"}</span>
          </button>

          <button
            type="button"
            onClick={() => openSubmitSheet()}
            className="taste-btn thai-safe inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#1A73E8] px-3.5 text-xs font-semibold text-white hover:bg-[#1557B0]"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
            <span>{locale === "th" ? "ส่งคลิป" : "Submit"}</span>
          </button>
        </div>
      </div>

      {/* Expandable Full Ticket Ledger & Buzzer Hive Drawer (Hidden by default so Videos sit on Top!) */}
      {showStatsDrawer ? (
        <section
          aria-label={locale === "th" ? "สถานะตั๋วและอันดับมหาลัย" : "Tickets and university rank"}
          className="grid grid-cols-1 gap-4 xl:grid-cols-2"
        >
          <TicketStatusBar />
          <BuzzerHiveBar
            totalBuzzes={totalBuzzes}
            currentCampaignWeek={wallet.current_campaign_week}
            universityStanding={liveUniStanding}
            myUniversity={profile.university ?? undefined}
          />
        </section>
      ) : null}

      {/* Active 15-Minute Spotlight Pinned Clip */}
      {hasActiveSpotlight && spotlight ? (
        <section aria-label={t.hub.spotlightTitle}>
          <div className="flex flex-col gap-3 rounded-2xl border border-[#FBBC04]/70 bg-[#FFFBEB] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FBBC04] px-3 py-1 text-xs font-bold text-[#451A03]">
                <Sparkles className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                <span className="thai-safe">{t.hub.spotlightTitle}</span>
              </span>
              <span className="tabular-nums rounded-full bg-[#0F172A] px-3 py-1 text-xs font-semibold text-[#FEF7E0]">
                {t.hub.spotlightEndsIn} {spotlightTimer.formatted}
              </span>
            </div>

            <div className="max-w-md">
              <ClipQueueCard
                clip={spotlight}
                source="QUEUE"
                currentCampaignWeek={wallet.current_campaign_week}
                myUniversity={profile.university}
                dailyCapReached={isDailyCapped}
                alreadySupported={spotlight.is_supported_by_me}
                isOwnClip={spotlight.is_own_clip}
                onConfirmClick={handleOpenConfirmDrawer}
                onWatchRequiredHint={() => showToast(t.hub.watchRequiredHint, "warning")}
                onDailyCapHint={() => showToast(t.hub.dailyCapHint, "warning")}
              />
            </div>
          </div>
        </section>
      ) : null}

      {/* SECTION 1 (TOP): "For You" Immersive Reels-Style Video Queue */}
      <section aria-label="For You Buzz Feed" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h1 className="thai-safe text-lg font-semibold tracking-[-0.015em] text-[#0F172A]">
              {locale === "th" ? "สำหรับคุณ · คิวช่วยดันคลิป" : "For You · Buzz Feed"}
            </h1>
            <span className="tabular-nums rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-semibold text-[#475569]">
              {queue.length}
            </span>
            {isRefreshing ? (
              <M3eLoadingIndicator
                variant="contained"
                style={
                  {
                    "--m3e-loading-indicator-container-size": "24px",
                    "--m3e-loading-indicator-active-indicator-size": "16px",
                  } as React.CSSProperties
                }
              />
            ) : null}
          </div>
          <span className="thai-safe text-xs text-[#64748B]">
            {locale === "th" ? "เปิดแอปดูจริง 25 วิ · +10–15 pts" : "25s in real app · +10–15 pts"}
          </span>
        </div>

        {isRefreshing ? (
          <QueueCardsSkullet loading={true} />
        ) : queue.length > 0 ? (
          <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {queue.map((clip) => (
              <ClipQueueCard
                key={clip.clip_id}
                clip={clip}
                source="QUEUE"
                currentCampaignWeek={wallet.current_campaign_week}
                myUniversity={profile.university}
                dailyCapReached={isDailyCapped}
                defaultShowPlayer={true}
                onConfirmClick={handleOpenConfirmDrawer}
                onWatchRequiredHint={() => showToast(t.hub.watchRequiredHint, "warning")}
                onDailyCapHint={() => showToast(t.hub.dailyCapHint, "warning")}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-8 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E6F4EA] text-[#188038]">
              <CheckCircle2 className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
            </div>
            <p className="thai-safe text-sm font-semibold text-[#0F172A]">
              {skippedCount > 0 ? t.hub.emptySkippedTitle : t.hub.emptyCaughtUpTitle}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {skippedCount > 0 ? (
                <button
                  type="button"
                  onClick={() => void handleResetSkipped()}
                  className="taste-btn inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#0F172A] px-4 text-xs font-semibold text-white hover:bg-[#1E293B]"
                >
                  <RefreshCw className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                  <span className="thai-safe">
                    {t.hub.resetSkipped} ({skippedCount})
                  </span>
                </button>
              ) : null}
              <Link
                href="/community"
                className="taste-btn inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <Users className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                <span className="thai-safe">{t.hub.exploreCommunity}</span>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 2: 4-Wave Feed Explorer (Auto-Sorted: Fresh on Top, Watched Sinks to Bottom) */}
      <section aria-label={t.hub.waveTitle} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-3 py-2">
          <div
            role="tablist"
            aria-label={t.hub.waveTitle}
            className="flex flex-nowrap items-center gap-1.5 overflow-x-auto py-0.5"
          >
            {waveFilterOptions.map((opt) => {
              const active = waveFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectWaveFilter(opt.value)}
                  className={`thai-safe inline-flex min-h-[34px] shrink-0 items-center rounded-full px-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[#0F172A] text-white"
                      : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {myClips.length > 0 ? (
              <button
                type="button"
                aria-pressed={myClipsOnly}
                onClick={() => setMyClipsOnly((prev) => !prev)}
                className={`thai-safe inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                  myClipsOnly
                    ? "bg-[#1A73E8] text-white"
                    : "border border-[#1A73E8]/35 bg-[#F0F7FF] text-[#174EA6] hover:bg-[#E8F0FE]"
                }`}
              >
                <Eye className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                <span>{locale === "th" ? "คลิปของฉัน" : "My clips"}</span>
                <span className="tabular-nums rounded-full bg-white/85 px-1.5 text-[10px] font-bold text-[#174EA6]">
                  {myClips.length}
                </span>
              </button>
            ) : null}

            <button
              type="button"
              aria-pressed={retroOnly}
              onClick={() => setRetroOnly((prev) => !prev)}
              className={`thai-safe inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                retroOnly
                  ? "bg-[#FBBC04] text-[#451A03]"
                  : "border border-[#FBBC04]/50 bg-[#FFFBEB] text-[#9A4A00] hover:bg-[#FEF7E0]"
              }`}
            >
              <Zap className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
              <span>1.5x Retro</span>
              <span className="tabular-nums rounded-full bg-white/80 px-1.5 text-[10px] font-bold text-[#9A4A00]">
                {retroWaveCount}
              </span>
            </button>
          </div>
        </div>

        {isWaveLoading ? (
          <QueueCardsSkullet loading={true} />
        ) : visibleWaveClips.length > 0 ? (
          <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleWaveClips.map((clip) => {
              const isMine =
                clip.is_own_clip || clip.creator_uid === profile.uid;
              return (
                <ClipQueueCard
                  key={`wave-${clip.clip_id}`}
                  clip={clip}
                  source="QUEUE"
                  currentCampaignWeek={wallet.current_campaign_week}
                  myUniversity={profile.university}
                  dailyCapReached={isDailyCapped}
                  defaultShowPlayer={true}
                  alreadySupported={clip.is_supported_by_me}
                  isOwnClip={isMine}
                  peerPreviewMode={isMine && myClipsOnly}
                  comments={kudosByClipMap.get(clip.clip_id)}
                  onConfirmClick={handleOpenConfirmDrawer}
                  onWatchRequiredHint={() =>
                    showToast(t.hub.watchRequiredHint, "warning")
                  }
                  onDailyCapHint={() =>
                    showToast(t.hub.dailyCapHint, "warning")
                  }
                />
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-10 text-center">
            <Flame className="h-5 w-5 text-[#94A3B8] stroke-[1.75]" aria-hidden="true" />
            <p className="thai-safe text-sm font-semibold text-[#0F172A]">
              {myClipsOnly
                ? locale === "th"
                  ? "ยังไม่มีคลิปของคุณในคลื่นนี้"
                  : "None of your clips are in this wave"
                : retroOnly
                  ? locale === "th"
                    ? "ยังไม่มีคลิป Backlog 1.5x ในคลื่นนี้"
                    : "No 1.5x Retro clips in this wave"
                  : t.hub.waveEmptyTitle}
            </p>
            <p className="thai-safe max-w-md text-xs text-[#475569]">
              {myClipsOnly || retroOnly
                ? locale === "th"
                  ? "ลองกดแสดงคลิปทั้งหมดเพื่อดูคลิปในคลื่นนี้"
                  : "Reset the active filter to view all clips in this wave."
                : t.hub.waveEmptyDesc}
            </p>
            {myClipsOnly || retroOnly ? (
              <button
                type="button"
                onClick={() => {
                  setRetroOnly(false);
                  setMyClipsOnly(false);
                }}
                className="mt-1 inline-flex min-h-[36px] items-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                {locale === "th" ? "แสดงคลิปทั้งหมด" : "Show all clips"}
              </button>
            ) : null}
          </div>
        )}
      </section>

      {/* Section 4: My Active Clips (+ Spotlight Burn) & Recent Kudos Preview */}
      <section
        aria-label={t.hub.myClipsTitle}
        className="grid grid-cols-1 gap-4 lg:grid-cols-12"
      >
        {/* My Active Clips */}
        <div className="lg:col-span-7">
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
            <div slot="header" className="flex items-center justify-between gap-3">
              <div>
                <M3eHeading
                  variant="title"
                  size="large"
                  emphasized
                  level={2}
                  className="thai-safe text-[#1A1A18]"
                >
                  {t.hub.myClipsTitle}
                </M3eHeading>
                <p className="thai-safe text-xs text-[#575752]">
                  {t.hub.myClipsSubtitle}
                </p>
              </div>
              <span className="tabular-nums rounded-lg bg-[#F1F1EE] px-3 py-1 text-xs font-medium text-[#1A1A18]">
                {ticketSummary.submittedCount}/3 {t.hub.activeRatio}
              </span>
            </div>

            <div slot="content" className="flex flex-col gap-3">
              {activeSlots.map((slot) => {
                if (slot.clip) {
                  const clip = slot.clip;
                  const wave = getClipWave(clip.buzz_count);
                  const waveMeta = getWaveMeta(wave, locale);
                  const mirrorLinks = getClipVideoLinks(clip);
                  const bestRem = clip.best_feedback_remaining ?? 1;
                  const tipRem = clip.helpful_tip_remaining ?? 2;
                  const canAffordSpotlight =
                    wallet.honey_spendable >= SPOTLIGHT_COST_HONEY;
                  const isThisClipSpotlight =
                    hasActiveSpotlight && spotlight?.clip_id === clip.clip_id;
                  const isConfirming = confirmSpotlightClipId === clip.clip_id;

                  const progressMax =
                    waveMeta.nextThreshold ?? Math.max(clip.buzz_count, 30);
                  const progressValue = waveMeta.nextThreshold
                    ? Math.min(clip.buzz_count, waveMeta.nextThreshold)
                    : progressMax;

                  return (
                    <div
                      key={slot.missionNumber}
                      className="flex flex-col gap-3 rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#FFFFFF] px-2 py-1 text-xs font-medium text-[#1A1A18]">
                            {t.hub.missionLabel}
                            {slot.missionNumber}
                          </span>
                          <span
                            className="thai-safe rounded-lg px-2 py-1 text-xs font-semibold"
                            style={{
                              backgroundColor: waveMeta.badgeBg,
                              color: waveMeta.badgeText,
                            }}
                          >
                            {waveMeta.shortLabel}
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
                        aria-label={`${t.hub.missionLabel}${slot.missionNumber} ${clip.buzz_count} ${t.queueCard.buzzUnit}`}
                      />

                      {clip.help_prompt && clip.help_prompt.trim().length > 0 ? (
                        <div className="flex items-start gap-2 rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A1A18]">
                          <MessageSquareQuote
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1A73E8] stroke-[1.75]"
                            aria-hidden="true"
                          />
                          <span className="thai-safe break-words">{clip.help_prompt}</span>
                        </div>
                      ) : null}

                      {/* Honey Budget Status + Spotlight Burn Action */}
                      <div className="flex flex-col items-start gap-2 rounded-lg border border-[#FBBC04]/35 bg-[#FEF7E0]/60 px-3 py-2.5 text-xs text-[#291F00]">
                        <span className="tabular-nums inline-flex items-center gap-1.5 font-medium">
                          <HoneyIcon className="h-3.5 w-3.5" />
                          <span className="inline-flex items-center gap-0.5">
                            <Crown className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                            <span>{bestRem}/1 (+3)</span>
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Lightbulb className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                            <span>{tipRem}/2 (+1)</span>
                          </span>
                        </span>

                        {isThisClipSpotlight ? (
                          <span className="tabular-nums inline-flex items-center gap-1 rounded-md bg-[#FBBC04] px-2 py-0.5 font-semibold text-[#291F00]">
                            <Sparkles className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                            <span>{spotlightTimer.formatted}</span>
                          </span>
                        ) : isConfirming ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={activatingClipId === clip.clip_id}
                              onClick={() => void handleActivateSpotlight(clip)}
                              className="thai-safe inline-flex min-h-[32px] items-center rounded-lg bg-[#291F00] px-2.5 py-1 text-xs font-semibold text-[#FEF7E0] hover:bg-[#3F3000] disabled:opacity-60"
                            >
                              {t.hub.spotlightConfirmAction}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmSpotlightClipId(null)}
                              className="thai-safe inline-flex min-h-[32px] items-center rounded-lg border border-[rgba(26,26,24,0.14)] bg-white px-2.5 py-1 text-xs font-medium text-[#575752]"
                            >
                              {t.submitSheet.cancel}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAffordSpotlight || hasActiveSpotlight}
                            onClick={() => setConfirmSpotlightClipId(clip.clip_id)}
                            title={
                              hasActiveSpotlight
                                ? t.hub.spotlightActiveElsewhere
                                : !canAffordSpotlight
                                  ? t.hub.spotlightNeedHoney
                                  : t.hub.spotlightConfirmDesc
                            }
                            className="thai-safe inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#FBBC04] px-2.5 py-1 text-xs font-semibold text-[#291F00] transition-colors hover:bg-[#F2B400] disabled:cursor-not-allowed disabled:bg-[#E6E6E1] disabled:text-[#7A7A74]"
                          >
                            <Sparkles className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                            <span>
                              {canAffordSpotlight
                                ? t.hub.spotlightBurnBtn
                                : t.hub.spotlightNeedHoney}
                            </span>
                          </button>
                        )}
                      </div>

                      {isConfirming ? (
                        <p className="thai-safe text-xs text-[#8A5300]">
                          {t.hub.spotlightConfirmDesc}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-2">
                        {mirrorLinks.map((link, idx) => (
                          <a
                            key={`${link.platform}-${idx}-${link.url}`}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-[rgba(26,26,24,0.1)] bg-[#FFFFFF] px-3 py-1 text-xs font-medium text-[#1A1A18] transition-colors hover:bg-[#ECECE8]"
                          >
                            <PlatformIcon
                              platform={link.platform}
                              className="h-4 w-4 shrink-0"
                            />
                            <span>{platformLabel(link.platform)}</span>
                            <ExternalLink
                              className="h-4 w-4 text-[#7A7A74] stroke-[1.5]"
                              aria-hidden="true"
                            />
                          </a>
                        ))}
                      </div>
                    </div>
                  );
                }

                if (slot.state === "unlocked") {
                  return (
                    <div
                      key={slot.missionNumber}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#1A73E8]/40 bg-[#FFFFFF] p-4"
                    >
                      <div>
                        <p className="thai-safe text-sm font-semibold text-[#1A1A18]">
                          {t.hub.ticketUnlockedTitle}
                          {slot.missionNumber} {t.hub.ticketUnlockedSuffix}
                        </p>
                        <p className="thai-safe text-xs text-[#575752]">
                          {t.hub.ticketUnlockedDesc}
                          {slot.missionNumber}
                        </p>
                      </div>
                      <M3eButton
                        variant="tonal"
                        size="small"
                        onClick={() => openSubmitSheet(slot.missionNumber)}
                        className="min-h-[44px]"
                      >
                        <Plus slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                        {t.hub.submitMissionBtn}
                        {slot.missionNumber}
                      </M3eButton>
                    </div>
                  );
                }

                return (
                  <div
                    key={slot.missionNumber}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-4 text-[#475569]"
                  >
                    <div className="flex items-center gap-3">
                      <Lock
                        className="h-4 w-4 shrink-0 text-[#64748B] stroke-[1.5]"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="thai-safe text-sm font-semibold text-[#0F172A]">
                          {t.hub.missionLockedTitle}
                          {slot.missionNumber} {t.hub.missionLockedSuffix}
                        </p>
                        <p className="tabular-nums thai-safe text-xs text-[#475569]">
                          {t.hub.missionLockedDescPrefix} {slot.requiredSupports}{" "}
                          {t.hub.missionLockedDescSuffix}
                        </p>
                      </div>
                    </div>
                    <span className="tabular-nums rounded-lg bg-[#FFFFFF] px-3 py-1 text-xs font-semibold text-[#475569]">
                      {Math.min(ticketSummary.weeklySupportCount, slot.requiredSupports)}/
                      {slot.requiredSupports}
                    </span>
                  </div>
                );
              })}

              {/* Submitted Backlog Vault Clips (Weeks 1-6) */}
              {backlogClips.length > 0 ? (
                <div className="mt-1 flex flex-col gap-2.5 border-t border-[#E2E8F0] pt-3">
                  <span className="thai-safe inline-flex items-center gap-1.5 text-xs font-bold text-[#9A4A00]">
                    <Archive className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                    <span>
                      Backlog Vault ({backlogClips.length}/{wallet.backlog_limit})
                    </span>
                  </span>
                  {backlogClips.map((clip) => (
                    <div
                      key={clip.clip_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FBBC04]/45 bg-[#FEF7E0]/55 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular-nums rounded-md bg-[#FBBC04] px-2 py-0.5 font-bold text-[#451A03]">
                          Week {clip.mission_week} · #{clip.mission_number}
                        </span>
                        <span className="tabular-nums inline-flex items-center gap-1 font-semibold text-[#0F172A]">
                          <Zap className="h-3 w-3 text-[#1A73E8] stroke-[2]" aria-hidden="true" />
                          <span>{clip.buzz_count} Buzz</span>
                        </span>
                        <span className="tabular-nums inline-flex items-center gap-1.5 text-[#9A4A00]">
                          <HoneyIcon className="h-3 w-3" />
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
                      <a
                        href={clip.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#1A73E8] hover:underline"
                      >
                        <span>{platformLabel(clip.platform)}</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </M3eCard>
        </div>

        {/* Recent Kudos Preview */}
        <div className="lg:col-span-5">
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
            <div slot="header" className="flex flex-col items-start gap-1">
              <div>
                <M3eHeading
                  variant="title"
                  size="large"
                  emphasized
                  level={2}
                  className="thai-safe text-[#1A1A18]"
                >
                  {t.hub.recentKudosTitle}
                </M3eHeading>
                <p className="thai-safe text-xs text-[#575752]">
                  {t.hub.recentKudosSubtitle}
                </p>
              </div>
              <Link
                href="/inbox"
                className="taste-link inline-flex min-h-[36px] items-center gap-1 text-sm font-semibold text-[#1A73E8] hover:text-[#174EA6]"
              >
                <span className="thai-safe">
                  {locale === "th" ? "เปิดกล่อง Kudos เพื่อมอบ Honey" : "Open Kudos inbox to award Honey"}
                </span>
                <ArrowRight className="taste-arrow h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              </Link>
            </div>

            <div slot="content" className="flex flex-col gap-3">
              {recentKudos.length > 0 ? (
                recentKudos.map((item) => (
                  <div
                    key={item.support_id}
                    className="flex flex-col gap-2 rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <M3eAvatar
                          style={
                            {
                              "--m3e-avatar-color": "#FEF7E0",
                              "--m3e-avatar-label-color": "#291F00",
                              "--m3e-avatar-size": "32px",
                              "--m3e-avatar-font-size": "12px",
                            } as React.CSSProperties
                          }
                        >
                          {getInitials(item.supporter_name)}
                        </M3eAvatar>
                        <div className="min-w-0">
                          <p className="thai-safe truncate text-sm font-semibold text-[#1A1A18]">
                            {item.supporter_name}
                          </p>
                          <p className="tabular-nums text-xs text-[#575752]">
                            {item.supporter_gsa_id}
                            {item.mission_number
                              ? ` · ${t.hub.missionLabel}${item.mission_number}`
                              : ""}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 tabular-nums text-xs text-[#7A7A74]">
                        {formatRelativeBangkok(item.created_at, locale)}
                      </span>
                    </div>

                    <p className="thai-safe break-words text-sm leading-relaxed text-[#1A1A18]">
                      {item.kudos_message}
                    </p>

                    {item.reward_type === "BEST_FEEDBACK" ? (
                      <span className="thai-safe w-fit rounded-md bg-[#FEF7E0] px-2 py-0.5 text-xs font-semibold text-[#8A5300]">
                        {t.inbox.bestFeedbackBadge}
                      </span>
                    ) : item.reward_type === "HELPFUL_TIP" ? (
                      <span className="thai-safe w-fit rounded-md bg-[#E6F4EA] px-2 py-0.5 text-xs font-semibold text-[#188038]">
                        {t.inbox.helpfulTipBadge}
                      </span>
                    ) : item.reward_type === "THANK_YOU" ? (
                      <span className="thai-safe w-fit rounded-md bg-[#F1F1EE] px-2 py-0.5 text-xs font-medium text-[#575752]">
                        {t.inbox.thankYouBadge}
                      </span>
                    ) : null}
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[rgba(26,26,24,0.12)] bg-[#F7F7F5] px-4 py-8 text-center">
                  <Mail
                    className="h-[18px] w-[18px] text-[#7A7A74] stroke-[1.5]"
                    aria-hidden="true"
                  />
                  <p className="thai-safe text-sm font-medium text-[#1A1A18]">
                    {t.hub.noKudosTitle}
                  </p>
                  <p className="thai-safe text-xs text-[#575752]">
                    {t.hub.noKudosDesc}
                  </p>
                </div>
              )}

              <Link
                href="/inbox"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[rgba(26,26,24,0.1)] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1A1A18] transition-colors hover:bg-[#F1F1EE]"
              >
                <Mail className="h-4 w-4 text-[#1A73E8] stroke-[1.5]" aria-hidden="true" />
                <span>{t.hub.viewAllInbox}</span>
              </Link>
            </div>
          </M3eCard>
        </div>
      </section>

      <KudosDrawer
        clip={selectedBuzzTarget?.clip ?? null}
        watchDurationSec={selectedBuzzTarget?.watchDurationSec ?? MIN_WATCH_DURATION_SEC}
        source={selectedBuzzTarget?.source ?? "QUEUE"}
        isSimulation={Boolean(
          selectedBuzzTarget?.clip &&
            selectedBuzzTarget.clip.creator_uid === profile.uid,
        )}
        onClose={() => setSelectedBuzzTarget(null)}
        onConfirmed={(c, res) => void handleBuzzConfirmed(c, res)}
      />
    </div>
  );
}
