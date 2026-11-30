"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { M3eAvatar } from "@m3e/react/avatar";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import { M3eHeading } from "@m3e/react/heading";
import { M3eLoadingIndicator } from "@m3e/react/loading-indicator";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { QueueCardsSkullet } from "@/components/shared/SkulletSkeletons";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  Users,
  Zap,
} from "lucide-react";
import { fetchBuzzQueueAction } from "@/app/actions";
import { useLocale } from "@/components/i18n/LocaleContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  SOFT_CAP_BUZZ,
  formatRelativeBangkok,
  getClipVideoLinks,
  getInitials,
  platformLabel,
} from "@/lib/buzz";
import type { ClipItem, SupportKudosItem } from "@/types/buzz";
import { ClipQueueCard } from "./ClipQueueCard";
import { KudosDrawer, type ConfirmBuzzSuccessPayload } from "./KudosDrawer";
import { TicketStatusBar } from "./TicketStatusBar";

export interface BuzzHubClientProps {
  initialQueue: ClipItem[];
  initialRecentKudos: SupportKudosItem[];
  weekId: string;
}

export function BuzzHubClient({
  initialQueue,
  initialRecentKudos,
}: BuzzHubClientProps) {
  const { locale, t } = useLocale();
  const {
    ticketSummary,
    setWeeklySupportCount,
    openSubmitSheet,
    showToast,
    refreshAppData,
  } = useAppShell();

  const [queue, setQueue] = useState<ClipItem[]>(initialQueue);
  const [recentKudos] = useState<SupportKudosItem[]>(initialRecentKudos);
  const [selectedClip, setSelectedClip] = useState<ClipItem | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const skippedIdsRef = useRef<Set<string>>(new Set());
  const supportedIdsRef = useRef<Set<string>>(new Set());
  const [skippedCount, setSkippedCount] = useState(0);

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

  const handleBuzzConfirmed = async (
    confirmedClip: ClipItem,
    result: ConfirmBuzzSuccessPayload,
  ) => {
    supportedIdsRef.current.add(confirmedClip.clip_id);
    skippedIdsRef.current.delete(confirmedClip.clip_id);
    setSkippedCount(skippedIdsRef.current.size);

    const prevUnlocked = ticketSummary.unlockedCount;
    setWeeklySupportCount(result.weekly_support_count);
    setSelectedClip(null);

    const remaining = queue.filter((c) => c.clip_id !== confirmedClip.clip_id);
    setQueue(remaining);

    if (result.unlocked_tickets > prevUnlocked) {
      const unlockedMission = Math.min(3, Math.max(1, result.unlocked_tickets)) as 1 | 2 | 3;
      showToast(
        `${t.hub.buzzToastUnlockedPrefix}${result.unlocked_tickets}`,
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
          ? `${t.hub.buzzToastProgressPrefix}${nextTarget}`
          : t.hub.buzzToastDone,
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

  const activeSlots = useMemo(() => ticketSummary.slots, [ticketSummary.slots]);

  return (
    <div className="flex flex-col gap-6 pb-8">
      {/* Section 1: Top Status & Ticket Ledger */}
      <section aria-label={t.ticketBar.trackLabel}>
        <TicketStatusBar />
      </section>

      {/* Section 2: 3-Card Buzz Queue */}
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
                onConfirmClick={(c) => setSelectedClip(c)}
                onWatchRequiredHint={() => showToast(t.hub.watchRequiredHint, "warning")}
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

      {/* Section 3: My Active Clips & Recent Kudos Preview */}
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
                  const isBoosted = slot.clip.buzz_count >= SOFT_CAP_BUZZ;
                  const mirrorLinks = getClipVideoLinks(slot.clip);

                  return (
                    <div
                      key={slot.missionNumber}
                      className="flex flex-col gap-3 rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#FFFFFF] px-2 py-1 text-xs font-medium text-[#1A1A18]">
                          {t.hub.missionLabel}
                          {slot.missionNumber}
                        </span>

                        <div className="flex items-center gap-2">
                          <Zap
                            className={`h-4 w-4 stroke-[1.5] ${
                              isBoosted ? "text-[#188038]" : "text-[#8A5300]"
                            }`}
                            aria-hidden="true"
                          />
                          <span className="tabular-nums text-sm font-semibold text-[#1A1A18]">
                            {slot.clip.buzz_count}/{SOFT_CAP_BUZZ} {t.queueCard.buzzUnit}
                          </span>
                          {isBoosted ? (
                            <span className="rounded-md bg-[#E6F4EA] px-2 py-1 text-xs font-medium text-[#188038]">
                              {t.hub.boostedBadge}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <M3eLinearProgressIndicator
                        variant="wavy"
                        mode="determinate"
                        value={Math.min(slot.clip.buzz_count, SOFT_CAP_BUZZ)}
                        max={SOFT_CAP_BUZZ}
                        className={isBoosted ? "buzz-meter-boosted" : "buzz-meter-active"}
                        aria-label={`${t.hub.missionLabel}${slot.missionNumber} ${slot.clip.buzz_count}/${SOFT_CAP_BUZZ}`}
                      />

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
        clip={selectedClip}
        onClose={() => setSelectedClip(null)}
        onConfirmed={(c, res) => void handleBuzzConfirmed(c, res)}
      />
    </div>
  );
}
