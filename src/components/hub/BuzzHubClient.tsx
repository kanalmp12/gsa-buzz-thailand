"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eAvatar } from "@m3e/react/avatar";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import { M3eFilterChip, M3eFilterChipSet } from "@m3e/react/chips";
import { M3eHeading } from "@m3e/react/heading";
import { M3eLoadingIndicator } from "@m3e/react/loading-indicator";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import type { M3eFilterChipSetElement } from "@m3e/web/chips";
import { QueueCardsSkullet } from "@/components/shared/SkulletSkeletons";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Flame,
  Lock,
  Mail,
  MessageSquareQuote,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import {
  activateSpotlightAction,
  fetchBuzzQueueAction,
  fetchWaveFeedAction,
} from "@/app/actions";
import { useLocale } from "@/components/i18n/LocaleContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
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
  platformLabel,
} from "@/lib/buzz";
import type {
  ClipItem,
  SpotlightClipItem,
  SupportKudosItem,
  SupportSource,
  WaveClipItem,
  WaveNumber,
} from "@/types/buzz";
import { ClipQueueCard } from "./ClipQueueCard";
import { KudosDrawer, type ConfirmBuzzSuccessPayload } from "./KudosDrawer";
import { TicketStatusBar } from "./TicketStatusBar";

export interface BuzzHubClientProps {
  initialQueue: ClipItem[];
  initialSpotlight: SpotlightClipItem | null;
  initialWaveFeed: WaveClipItem[];
  initialRecentKudos: SupportKudosItem[];
  weekId: string;
}

type WaveFilterValue = "ALL" | "1" | "2" | "3" | "4";

export function BuzzHubClient({
  initialQueue,
  initialSpotlight,
  initialWaveFeed,
  initialRecentKudos,
}: BuzzHubClientProps) {
  const { locale, t } = useLocale();
  const {
    profile,
    wallet,
    setWallet,
    ticketSummary,
    setWeeklySupportCount,
    setMyClips,
    openSubmitSheet,
    showToast,
    refreshAppData,
  } = useAppShell();

  const [queue, setQueue] = useState<ClipItem[]>(initialQueue);
  const [spotlight, setSpotlight] = useState<SpotlightClipItem | null>(
    initialSpotlight,
  );
  const [spotlightTimer, setSpotlightTimer] = useState(() =>
    formatSpotlightRemaining(initialSpotlight?.spotlight_expires_at),
  );
  const [waveFilter, setWaveFilter] = useState<WaveFilterValue>("ALL");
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

  const isDailyCapped = wallet.daily_buzz_count >= wallet.daily_buzz_limit;

  const loadQueue = async (excludeIds: string[]) => {
    setIsRefreshing(true);
    const res = await fetchBuzzQueueAction({ exclude_ids: excludeIds });
    setIsRefreshing(false);

    if (!res.ok) {
      showToast(res.error ?? t.hub.loadQueueError, "error");
      return [];
    }

    const nextClips = res.data ?? [];
    setQueue(nextClips);
    return nextClips;
  };

  const loadWaveFeed = async (nextFilter: WaveFilterValue) => {
    setIsWaveLoading(true);
    const waveArg: WaveNumber | null =
      nextFilter === "ALL"
        ? null
        : (Number.parseInt(nextFilter, 10) as WaveNumber);
    const res = await fetchWaveFeedAction({ wave: waveArg, limit: 12 });
    setIsWaveLoading(false);

    if (!res.ok) {
      showToast(res.error ?? t.hub.loadQueueError, "error");
      return;
    }
    setWaveClips(res.data ?? []);
  };

  const handleWaveFilterChange = (e: Event) => {
    const val = (e.currentTarget as M3eFilterChipSetElement).value;
    const next: WaveFilterValue =
      val === "1" || val === "2" || val === "3" || val === "4" ? val : "ALL";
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

    const prevUnlocked = ticketSummary.unlockedCount;
    setWeeklySupportCount(result.weekly_support_count);
    setWallet((prev) => ({
      ...prev,
      daily_buzz_count: result.daily_buzz_count,
      daily_buzz_limit: result.daily_buzz_limit,
      weekly_buzz_earned: result.weekly_support_count,
      weekly_buzz_more:
        result.weekly_buzz_more || prev.weekly_buzz_more + result.buzz_more_awarded,
      season_buzz_more:
        result.season_buzz_more || prev.season_buzz_more + result.buzz_more_awarded,
      backlog_unlocked: result.weekly_support_count >= 1,
    }));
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
  const hasActiveSpotlight = Boolean(spotlight && spotlightTimer.active);

  return (
    <div className="flex flex-col gap-6 pb-8">
      {/* Section 0: Active 15-Minute Spotlight Pinned Banner */}
      {hasActiveSpotlight && spotlight ? (
        <section aria-label={t.hub.spotlightTitle}>
          <div className="flex flex-col gap-3 rounded-2xl border-2 border-[#FBBC04] bg-[#FEF7E0] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FBBC04] px-2.5 py-1 text-xs font-bold text-[#291F00]">
                  <Sparkles className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                  <span className="thai-safe">{t.hub.spotlightTitle}</span>
                </span>
                {spotlight.is_own_clip ? (
                  <span className="thai-safe text-xs font-medium text-[#8A5300]">
                    {t.hub.spotlightOwnClip}
                  </span>
                ) : null}
              </div>

              <span className="tabular-nums rounded-lg bg-[#291F00] px-2.5 py-1 text-xs font-semibold text-[#FEF7E0]">
                {t.hub.spotlightEndsIn} {spotlightTimer.formatted}
              </span>
            </div>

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
        </section>
      ) : null}

      {/* Section 1: Top Status, Dual-Currency Wallet & Ticket Ledger */}
      <section aria-label={t.ticketBar.trackLabel}>
        <TicketStatusBar />
      </section>

      {/* Section 2: Smart 3-Card Buzz Queue (Wave 1 + Cross-Uni Priority) */}
      <section aria-label={t.hub.queueTitle} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <M3eHeading
                variant="headline"
                size="small"
                emphasized
                level={1}
                className="thai-safe text-[#1A1A18]"
              >
                {t.hub.queueTitle}
              </M3eHeading>
              <p className="thai-safe text-sm text-[#575752]">
                {t.hub.queueSubtitle}
              </p>
            </div>
            {isRefreshing ? (
              <M3eLoadingIndicator
                variant="contained"
                style={
                  {
                    "--m3e-loading-indicator-container-size": "32px",
                    "--m3e-loading-indicator-active-indicator-size": "20px",
                  } as React.CSSProperties
                }
              />
            ) : null}
          </div>

          <M3eButton
            variant="tonal"
            size="small"
            disabled={isRefreshing}
            onClick={() => void handleSkipAndRefresh()}
            className="min-h-[44px] shrink-0"
          >
            <RefreshCw slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            {t.hub.refreshSkip}
          </M3eButton>
        </div>

        {isRefreshing ? (
          <QueueCardsSkullet loading={true} />
        ) : queue.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {queue.map((clip) => (
              <ClipQueueCard
                key={clip.clip_id}
                clip={clip}
                source="QUEUE"
                currentCampaignWeek={wallet.current_campaign_week}
                myUniversity={profile.university}
                dailyCapReached={isDailyCapped}
                onConfirmClick={handleOpenConfirmDrawer}
                onWatchRequiredHint={() => showToast(t.hub.watchRequiredHint, "warning")}
                onDailyCapHint={() => showToast(t.hub.dailyCapHint, "warning")}
              />
            ))}
          </div>
        ) : (
          <M3eCard
            variant="outlined"
            className="w-full"
            style={
              {
                "--m3e-outlined-card-container-color": "#FFFFFF",
                "--m3e-outlined-card-outline-color": "rgba(26, 26, 24, 0.08)",
              } as React.CSSProperties
            }
          >
            <div
              slot="content"
              className="flex flex-col items-center justify-center gap-3 py-8 text-center"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6F4EA] text-[#188038]">
                <CheckCircle2 className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />
              </div>
              <div className="max-w-md space-y-1">
                <p className="thai-safe text-base font-semibold text-[#1A1A18]">
                  {skippedCount > 0
                    ? t.hub.emptySkippedTitle
                    : t.hub.emptyCaughtUpTitle}
                </p>
                <p className="thai-safe text-sm text-[#575752]">
                  {skippedCount > 0
                    ? t.hub.emptySkippedDesc
                    : t.hub.emptyCaughtUpDesc}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {skippedCount > 0 ? (
                  <M3eButton
                    variant="tonal"
                    onClick={() => void handleResetSkipped()}
                    className="min-h-[48px]"
                  >
                    <RefreshCw
                      slot="icon"
                      className="h-4 w-4 stroke-[1.5]"
                      aria-hidden="true"
                    />
                    {t.hub.resetSkipped} ({skippedCount})
                  </M3eButton>
                ) : null}
                <Link href="/community" className="inline-flex">
                  <M3eButton variant="outlined" className="min-h-[48px]">
                    <Users slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                    {t.hub.exploreCommunity}
                  </M3eButton>
                </Link>
              </div>
            </div>
          </M3eCard>
        )}
      </section>

      {/* Section 3: 4-Wave Feed Progression Explorer */}
      <section aria-label={t.hub.waveTitle} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <M3eHeading
              variant="title"
              size="large"
              emphasized
              level={2}
              className="thai-safe text-[#1A1A18]"
            >
              {t.hub.waveTitle}
            </M3eHeading>
            <p className="thai-safe text-xs text-[#575752]">
              {t.hub.waveSubtitle}
            </p>
          </div>
          {isWaveLoading ? (
            <M3eLoadingIndicator
              variant="contained"
              style={
                {
                  "--m3e-loading-indicator-container-size": "28px",
                  "--m3e-loading-indicator-active-indicator-size": "18px",
                } as React.CSSProperties
              }
            />
          ) : null}
        </div>

        <div className="overflow-x-auto pb-1">
          <M3eFilterChipSet
            aria-label={t.hub.waveTitle}
            multi={false}
            onChange={handleWaveFilterChange}
            className="flex-nowrap whitespace-nowrap"
          >
            <M3eFilterChip value="ALL" selected={waveFilter === "ALL"} variant="outlined">
              {t.hub.waveAll}
            </M3eFilterChip>
            <M3eFilterChip value="1" selected={waveFilter === "1"} variant="outlined">
              {t.hub.wave1}
            </M3eFilterChip>
            <M3eFilterChip value="2" selected={waveFilter === "2"} variant="outlined">
              {t.hub.wave2}
            </M3eFilterChip>
            <M3eFilterChip value="3" selected={waveFilter === "3"} variant="outlined">
              {t.hub.wave3}
            </M3eFilterChip>
            <M3eFilterChip value="4" selected={waveFilter === "4"} variant="outlined">
              {t.hub.wave4}
            </M3eFilterChip>
          </M3eFilterChipSet>
        </div>

        {isWaveLoading ? (
          <QueueCardsSkullet loading={true} />
        ) : waveClips.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {waveClips.map((clip) => (
              <ClipQueueCard
                key={`wave-${clip.clip_id}`}
                clip={clip}
                source="QUEUE"
                currentCampaignWeek={wallet.current_campaign_week}
                myUniversity={profile.university}
                dailyCapReached={isDailyCapped}
                alreadySupported={clip.is_supported_by_me}
                isOwnClip={clip.is_own_clip}
                onConfirmClick={handleOpenConfirmDrawer}
                onWatchRequiredHint={() => showToast(t.hub.watchRequiredHint, "warning")}
                onDailyCapHint={() => showToast(t.hub.dailyCapHint, "warning")}
              />
            ))}
          </div>
        ) : (
          <M3eCard
            variant="outlined"
            className="w-full"
            style={
              {
                "--m3e-outlined-card-container-color": "#FFFFFF",
                "--m3e-outlined-card-outline-color": "rgba(26, 26, 24, 0.08)",
              } as React.CSSProperties
            }
          >
            <div
              slot="content"
              className="flex flex-col items-center justify-center gap-2 py-8 text-center"
            >
              <Flame className="h-5 w-5 text-[#7A7A74] stroke-[1.5]" aria-hidden="true" />
              <p className="thai-safe text-sm font-semibold text-[#1A1A18]">
                {t.hub.waveEmptyTitle}
              </p>
              <p className="thai-safe max-w-md text-xs text-[#575752]">
                {t.hub.waveEmptyDesc}
              </p>
            </div>
          </M3eCard>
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
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FBBC04]/35 bg-[#FEF7E0]/60 px-3 py-2 text-xs text-[#291F00]">
                        <span className="tabular-nums font-medium">
                          🍯 👑 {bestRem}/1 (+3) · 💡 {tipRem}/2 (+1)
                        </span>

                        {isThisClipSpotlight ? (
                          <span className="tabular-nums rounded-md bg-[#FBBC04] px-2 py-0.5 font-semibold text-[#291F00]">
                            🔦 {spotlightTimer.formatted}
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
                    className="flex items-center justify-between gap-3 rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F1F1EE] p-4 text-[#575752]"
                  >
                    <div className="flex items-center gap-3">
                      <Lock
                        className="h-4 w-4 shrink-0 text-[#7A7A74] stroke-[1.5]"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="thai-safe text-sm font-medium text-[#1A1A18]">
                          {t.hub.missionLockedTitle}
                          {slot.missionNumber} {t.hub.missionLockedSuffix}
                        </p>
                        <p className="tabular-nums thai-safe text-xs text-[#575752]">
                          {t.hub.missionLockedDescPrefix} {slot.requiredSupports}{" "}
                          {t.hub.missionLockedDescSuffix}
                        </p>
                      </div>
                    </div>
                    <span className="tabular-nums rounded-md bg-[#FFFFFF] px-3 py-1 text-xs font-medium text-[#575752]">
                      {Math.min(ticketSummary.weeklySupportCount, slot.requiredSupports)}/
                      {slot.requiredSupports}
                    </span>
                  </div>
                );
              })}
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
            <div slot="header" className="flex items-center justify-between gap-2">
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
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2 text-sm font-medium text-[#1A73E8] hover:bg-[#E8F0FE]"
              >
                <span>{t.hub.viewAll}</span>
                <ArrowRight className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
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
        onClose={() => setSelectedBuzzTarget(null)}
        onConfirmed={(c, res) => void handleBuzzConfirmed(c, res)}
      />
    </div>
  );
}
