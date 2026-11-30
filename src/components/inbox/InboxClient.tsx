"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { M3eAvatar } from "@m3e/react/avatar";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import { M3eFilterChip, M3eFilterChipSet } from "@m3e/react/chips";
import { M3eHeading } from "@m3e/react/heading";
import type { M3eFilterChipSetElement } from "@m3e/web/chips";
import { ExternalLink, HeartHandshake, Inbox, Plus, Zap } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  formatRelativeBangkok,
  getInitials,
  platformLabel,
} from "@/lib/buzz";
import type { SupportKudosItem } from "@/types/buzz";

export interface InboxClientProps {
  kudosItems: SupportKudosItem[];
  currentWeekId: string;
}

type MissionFilter = "ALL" | "1" | "2" | "3";

export function InboxClient({ kudosItems, currentWeekId }: InboxClientProps) {
  const { locale, t } = useLocale();
  const { openSubmitSheet, ticketSummary } = useAppShell();
  const [missionFilter, setMissionFilter] = useState<MissionFilter>("ALL");

  const countsByMission = useMemo(() => {
    const counts = { 1: 0, 2: 0, 3: 0 };
    for (const item of kudosItems) {
      if (item.mission_number === 1) counts[1] += 1;
      if (item.mission_number === 2) counts[2] += 1;
      if (item.mission_number === 3) counts[3] += 1;
    }
    return counts;
  }, [kudosItems]);

  const filteredItems = useMemo(() => {
    if (missionFilter === "ALL") return kudosItems;
    const target = Number.parseInt(missionFilter, 10);
    return kudosItems.filter((item) => item.mission_number === target);
  }, [kudosItems, missionFilter]);

  const currentWeekItems = useMemo(
    () => filteredItems.filter((item) => item.week_id === currentWeekId),
    [filteredItems, currentWeekId],
  );
  const pastWeekItems = useMemo(
    () => filteredItems.filter((item) => item.week_id !== currentWeekId),
    [filteredItems, currentWeekId],
  );

  const handleFilterChange = (e: Event) => {
    const val = (e.currentTarget as M3eFilterChipSetElement).value;
    if (val === "1" || val === "2" || val === "3") {
      setMissionFilter(val);
    } else {
      setMissionFilter("ALL");
    }
  };

  const renderKudosCard = (item: SupportKudosItem) => (
    <div
      key={item.support_id}
      className="flex flex-col gap-3 rounded-2xl border border-[rgba(26,26,24,0.08)] bg-[#FFFFFF] p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <M3eAvatar
            style={
              {
                "--m3e-avatar-color": "#FEF7E0",
                "--m3e-avatar-label-color": "#291F00",
                "--m3e-avatar-size": "42px",
              } as React.CSSProperties
            }
          >
            {getInitials(item.supporter_name)}
          </M3eAvatar>
          <div className="min-w-0">
            <p className="thai-safe truncate text-base font-semibold text-[#1A1A18]">
              {item.supporter_name}
            </p>
            <p className="tabular-nums text-xs text-[#575752]">
              {item.supporter_gsa_id} ·{" "}
              {formatRelativeBangkok(item.created_at, locale)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {item.mission_number ? (
            <span className="rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] px-2 py-1 text-xs font-medium text-[#1A1A18]">
              {t.hub.missionLabel}
              {item.mission_number}
            </span>
          ) : null}
          {item.platform ? (
            <span className="inline-flex items-center gap-2 rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] px-2 py-1 text-xs font-medium text-[#1A1A18]">
              <PlatformIcon platform={item.platform} className="h-4 w-4 shrink-0" />
              <span>{platformLabel(item.platform)}</span>
            </span>
          ) : null}
          {item.week_id !== currentWeekId ? (
            <span className="tabular-nums rounded-lg bg-[#F1F1EE] px-2 py-1 text-xs font-medium text-[#575752]">
              {item.week_id}
            </span>
          ) : null}
        </div>
      </div>

      {/* Body Large 16px Thai-safe Kudos text */}
      <p className="thai-safe break-words text-base leading-relaxed text-[#1A1A18]">
        {item.kudos_message}
      </p>

      {item.video_url ? (
        <div className="flex items-center justify-end border-t border-[rgba(26,26,24,0.08)] pt-3">
          <a
            href={item.video_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-2 rounded-lg px-2 text-xs font-medium text-[#1A73E8] hover:bg-[#E8F0FE]"
          >
            <span>{t.inbox.watchClip}</span>
            <ExternalLink className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          </a>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="flex flex-col gap-5 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <M3eHeading
            variant="headline"
            size="small"
            emphasized
            level={1}
            className="thai-safe text-[#1A1A18]"
          >
            {t.inbox.title}
          </M3eHeading>
          <p className="thai-safe text-sm text-[#575752]">{t.inbox.subtitle}</p>
        </div>

        <span className="tabular-nums rounded-xl border border-[rgba(26,26,24,0.1)] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#1A1A18]">
          {kudosItems.length} {t.inbox.receivedCountSuffix}
        </span>
      </div>

      {/* Mission Filter Chips */}
      <div className="overflow-x-auto pb-1">
        <M3eFilterChipSet
          aria-label={t.inbox.title}
          multi={false}
          onChange={handleFilterChange}
          className="flex-nowrap whitespace-nowrap"
        >
          <M3eFilterChip
            value="ALL"
            selected={missionFilter === "ALL"}
            variant="outlined"
          >
            {t.inbox.filterAll} ({kudosItems.length})
          </M3eFilterChip>
          <M3eFilterChip
            value="1"
            selected={missionFilter === "1"}
            variant="outlined"
          >
            {t.hub.missionLabel}1 ({countsByMission[1]})
          </M3eFilterChip>
          <M3eFilterChip
            value="2"
            selected={missionFilter === "2"}
            variant="outlined"
          >
            {t.hub.missionLabel}2 ({countsByMission[2]})
          </M3eFilterChip>
          <M3eFilterChip
            value="3"
            selected={missionFilter === "3"}
            variant="outlined"
          >
            {t.hub.missionLabel}3 ({countsByMission[3]})
          </M3eFilterChip>
        </M3eFilterChipSet>
      </div>

      {kudosItems.length === 0 ? (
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
            className="flex flex-col items-center justify-center gap-3 py-10 text-center"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF7E0] text-[#8A5300]">
              <HeartHandshake
                className="h-[18px] w-[18px] stroke-[1.5]"
                aria-hidden="true"
              />
            </div>
            <div className="max-w-md space-y-1">
              <p className="thai-safe text-base font-semibold text-[#1A1A18]">
                {t.inbox.emptyAllTitle}
              </p>
              <p className="thai-safe text-sm text-[#575752]">
                {t.inbox.emptyAllDesc}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {ticketSummary.remainingUnlockedCount > 0 ? (
                <M3eButton
                  variant="filled"
                  className="buzz-btn-primary min-h-[48px]"
                  onClick={() => openSubmitSheet(1)}
                >
                  <Plus slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                  {t.hub.submitMissionBtn}1
                </M3eButton>
              ) : null}
              <Link href="/hub" className="inline-flex">
                <M3eButton variant="tonal" className="min-h-[48px]">
                  <Zap slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                  {t.inbox.goHub}
                </M3eButton>
              </Link>
            </div>
          </div>
        </M3eCard>
      ) : filteredItems.length === 0 ? (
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
            <Inbox
              className="h-[18px] w-[18px] text-[#7A7A74] stroke-[1.5]"
              aria-hidden="true"
            />
            <p className="thai-safe text-base font-semibold text-[#1A1A18]">
              {t.inbox.emptyFilterTitle}
            </p>
            <p className="thai-safe text-sm text-[#575752]">
              {t.inbox.emptyFilterDesc}
            </p>
            <M3eButton
              variant="text"
              onClick={() => setMissionFilter("ALL")}
              className="min-h-[44px]"
            >
              {t.inbox.filterAll}
            </M3eButton>
          </div>
        </M3eCard>
      ) : (
        <div className="flex flex-col gap-6">
          {currentWeekItems.length > 0 ? (
            <section aria-label={t.inbox.thisWeek} className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-[#575752]">
                {t.inbox.thisWeek} ({currentWeekItems.length})
              </h2>
              <div className="flex flex-col gap-3">
                {currentWeekItems.map(renderKudosCard)}
              </div>
            </section>
          ) : null}

          {pastWeekItems.length > 0 ? (
            <section aria-label={t.inbox.pastWeeks} className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-[#575752]">
                {t.inbox.pastWeeks} ({pastWeekItems.length})
              </h2>
              <div className="flex flex-col gap-3">
                {pastWeekItems.map(renderKudosCard)}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
