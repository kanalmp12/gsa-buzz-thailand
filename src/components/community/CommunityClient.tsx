"use client";

import { useMemo, useState } from "react";
import { M3eAvatar } from "@m3e/react/avatar";
import { M3eCard } from "@m3e/react/card";
import { M3eFilterChip, M3eFilterChipSet } from "@m3e/react/chips";
import { M3eHeading } from "@m3e/react/heading";
import { M3eList, M3eListItem } from "@m3e/react/list";
import { M3eSearchBar } from "@m3e/react/search";
import { M3eTab, M3eTabPanel, M3eTabs } from "@m3e/react/tabs";
import type { M3eFilterChipSetElement } from "@m3e/web/chips";
import type { M3eTabsElement } from "@m3e/web/tabs";
import { Search, Trophy, Users, X, Zap } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { SocialLinkIconRow } from "@/components/icons/PlatformIcons";
import { getBangkokWeekCountdown, getInitials } from "@/lib/buzz";
import {
  formatUniversityCompact,
  formatUniversityDisplay,
  matchesUniversitySearch,
} from "@/lib/universities";
import type { DirectoryMember, LeaderboardEntry } from "@/types/buzz";

export interface CommunityClientProps {
  leaderboard: LeaderboardEntry[];
  directory: DirectoryMember[];
  weekId: string;
}

function getPodiumTheme(rank: number) {
  if (rank === 1) {
    return {
      cardClass: "border-[#FBBC04] bg-[#FEF7E0] text-[#291F00]",
      badgeClass: "bg-[#FBBC04] text-[#291F00]",
      avatarColor: "#FBBC04",
      avatarInk: "#291F00",
    };
  }
  if (rank === 2) {
    return {
      cardClass: "border-[rgba(26,26,24,0.14)] bg-[#FFFFFF] text-[#1A1A18]",
      badgeClass: "bg-[#F1F1EE] text-[#1A1A18]",
      avatarColor: "#E6E6E1",
      avatarInk: "#1A1A18",
    };
  }
  return {
    cardClass: "border-[rgba(26,26,24,0.1)] bg-[#FFFFFF] text-[#1A1A18]",
    badgeClass: "bg-[#F1F1EE] text-[#575752]",
    avatarColor: "#F1F1EE",
    avatarInk: "#575752",
  };
}

export function CommunityClient({
  leaderboard,
  directory,
}: CommunityClientProps) {
  const { locale, t } = useLocale();
  const [activeTab, setActiveTab] = useState<"leaderboard" | "directory">(
    "leaderboard",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUniversity, setSelectedUniversity] = useState<string>("ALL");

  const countdown = useMemo(() => getBangkokWeekCountdown(), []);

  const topThree = useMemo(
    () => leaderboard.filter((item) => item.rank <= 3),
    [leaderboard],
  );
  const ranksFourToTen = useMemo(
    () => leaderboard.filter((item) => item.rank >= 4 && item.rank <= 10),
    [leaderboard],
  );
  const selfOutsideTopTen = useMemo(
    () => leaderboard.find((item) => item.is_self && item.rank > 10) ?? null,
    [leaderboard],
  );

  const universityCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const member of directory) {
      const uni = member.university.trim();
      if (!uni) continue;
      counts.set(uni, (counts.get(uni) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [directory]);

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directory.filter((member) => {
      if (
        selectedUniversity !== "ALL" &&
        member.university !== selectedUniversity
      ) {
        return false;
      }
      if (!q) return true;
      const matchesSocial =
        (member.social_handle?.toLowerCase().includes(q) ?? false) ||
        member.social_links.some(
          (link) =>
            link.handle.toLowerCase().includes(q) ||
            link.url.toLowerCase().includes(q) ||
            link.platform.toLowerCase().includes(q),
        );
      return (
        member.nickname.toLowerCase().includes(q) ||
        member.gsa_id.toLowerCase().includes(q) ||
        matchesUniversitySearch(member.university, searchQuery) ||
        matchesSocial
      );
    });
  }, [directory, searchQuery, selectedUniversity]);

  const handleTabsChange = (e: Event) => {
    const idx = (e.currentTarget as M3eTabsElement).selectedIndex;
    setActiveTab(idx === 1 ? "directory" : "leaderboard");
  };

  const handleUniversityFilterChange = (e: Event) => {
    const val = (e.currentTarget as M3eFilterChipSetElement).value;
    if (typeof val === "string" && val.length > 0) {
      setSelectedUniversity(val);
    } else {
      setSelectedUniversity("ALL");
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
  };

  return (
    <div className="flex flex-col gap-5 pb-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <M3eHeading
            variant="headline"
            size="small"
            emphasized
            level={1}
            className="thai-safe text-[#1A1A18]"
          >
            {t.community.title}
          </M3eHeading>
          <p className="thai-safe text-sm text-[#575752]">
            {t.community.subtitle}
          </p>
        </div>

        <span className="tabular-nums rounded-xl border border-[rgba(26,26,24,0.1)] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#1A1A18]">
          {t.ticketBar.weekPrefix} {countdown.weekNumber} · {directory.length}{" "}
          {t.community.ambassadorsCountSuffix}
        </span>
      </div>

      {/* Primary Tabs */}
      <M3eTabs variant="primary" stretch onChange={handleTabsChange}>
        <M3eTab
          selected={activeTab === "leaderboard"}
          htmlFor="panel-leaderboard"
        >
          <Trophy slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          {t.community.tabLeaderboard}
        </M3eTab>
        <M3eTab selected={activeTab === "directory"} htmlFor="panel-directory">
          <Users slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          {t.community.tabDirectory}
        </M3eTab>

        {/* Panel 1: Weekly Top Supporters */}
        <M3eTabPanel slot="panel" id="panel-leaderboard">
          <div className="flex flex-col gap-4 pt-4">
            {leaderboard.length === 0 ? (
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
                  className="flex flex-col items-center justify-center gap-2 py-10 text-center"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF7E0] text-[#8A5300]">
                    <Trophy
                      className="h-[18px] w-[18px] stroke-[1.5]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="thai-safe text-base font-semibold text-[#1A1A18]">
                    {t.community.emptyLeaderboardTitle}
                  </p>
                  <p className="thai-safe max-w-md text-sm text-[#575752]">
                    {t.community.emptyLeaderboardDesc}
                  </p>
                </div>
              </M3eCard>
            ) : (
              <>
                {/* Top 3 Podium Cards */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {topThree.map((entry) => {
                    const theme = getPodiumTheme(entry.rank);
                    const compactUni =
                      formatUniversityCompact(entry.university, locale) ||
                      entry.university;

                    return (
                      <div
                        key={entry.uid}
                        className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 ${theme.cardClass} ${
                          entry.is_self ? "ring-2 ring-[#1A73E8]" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`tabular-nums inline-flex items-center rounded-lg px-3 py-1 text-xs font-semibold ${theme.badgeClass}`}
                          >
                            {t.community.rankLabel}
                            {entry.rank}
                          </span>
                          {entry.is_self ? (
                            <span className="rounded-md bg-[#1A73E8] px-2 py-1 text-xs font-medium text-white">
                              {t.community.youBadge}
                            </span>
                          ) : null}
                        </div>

                        <div className="flex min-w-0 items-center gap-3">
                          <M3eAvatar
                            style={
                              {
                                "--m3e-avatar-color": theme.avatarColor,
                                "--m3e-avatar-label-color": theme.avatarInk,
                                "--m3e-avatar-size": "44px",
                              } as React.CSSProperties
                            }
                          >
                            {entry.avatar_url ? (
                              <img
                                src={entry.avatar_url}
                                alt={entry.nickname}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              getInitials(entry.nickname)
                            )}
                          </M3eAvatar>
                          <div className="min-w-0">
                            <p className="thai-safe truncate text-base font-semibold">
                              {entry.nickname}
                            </p>
                            <p className="tabular-nums truncate text-xs opacity-80">
                              {entry.gsa_id}
                              {compactUni ? (
                                <>
                                  {" · "}
                                  <span className="thai-safe">{compactUni}</span>
                                </>
                              ) : null}
                            </p>
                          </div>
                        </div>

                        <SocialLinkIconRow
                          links={entry.social_links}
                          legacyHandle={entry.social_handle}
                        />

                        <div className="flex items-center justify-between border-t border-[rgba(26,26,24,0.08)] pt-3">
                          <span className="inline-flex items-center gap-1 text-xs font-medium opacity-80">
                            <Zap className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                            <span>{t.community.supportsUnit}</span>
                          </span>
                          <span className="tabular-nums text-base font-semibold">
                            {entry.weekly_support_count}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Ranks #4 - #10 Segmented List */}
                {ranksFourToTen.length > 0 ? (
                  <div className="rounded-2xl border border-[rgba(26,26,24,0.08)] bg-[#FFFFFF] p-2">
                    <div className="px-3 py-2 text-xs font-medium text-[#7A7A74]">
                      {t.community.ranks4To10}
                    </div>
                    <M3eList variant="segmented">
                      {ranksFourToTen.map((entry) => {
                        const compactUni =
                          formatUniversityCompact(entry.university, locale) ||
                          entry.university;

                        return (
                          <M3eListItem
                            key={entry.uid}
                            style={
                              entry.is_self
                                ? ({
                                    "--m3e-segmented-list-item-container-color":
                                      "#E8F0FE",
                                  } as React.CSSProperties)
                                : ({
                                    "--m3e-segmented-list-item-container-color":
                                      "#FFFFFF",
                                  } as React.CSSProperties)
                            }
                          >
                            <div
                              slot="leading"
                              className="flex items-center gap-3"
                            >
                              <span className="tabular-nums w-6 text-center text-sm font-semibold text-[#575752]">
                                #{entry.rank}
                              </span>
                              <M3eAvatar
                                style={
                                  {
                                    "--m3e-avatar-color": entry.is_self
                                      ? "#1A73E8"
                                      : "#F1F1EE",
                                    "--m3e-avatar-label-color": entry.is_self
                                      ? "#FFFFFF"
                                      : "#1A1A18",
                                    "--m3e-avatar-size": "38px",
                                  } as React.CSSProperties
                                }
                              >
                                {entry.avatar_url ? (
                                  <img
                                    src={entry.avatar_url}
                                    alt={entry.nickname}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  getInitials(entry.nickname)
                                )}
                              </M3eAvatar>
                            </div>

                            <span className="thai-safe font-semibold text-[#1A1A18]">
                              {entry.nickname}
                              {entry.is_self ? ` (${t.community.youBadge})` : ""}
                            </span>

                            <span slot="supporting-text" className="tabular-nums">
                              {entry.gsa_id}
                              {compactUni ? (
                                <>
                                  {" · "}
                                  <span className="thai-safe">{compactUni}</span>
                                </>
                              ) : null}
                            </span>

                            <div
                              slot="trailing"
                              className="flex flex-wrap items-center justify-end gap-2"
                            >
                              <SocialLinkIconRow
                                links={entry.social_links}
                                legacyHandle={entry.social_handle}
                              />
                              <span className="tabular-nums rounded-lg bg-[#F1F1EE] px-3 py-1 text-xs font-medium text-[#1A1A18]">
                                {entry.weekly_support_count} {t.community.supportsUnit}
                              </span>
                            </div>
                          </M3eListItem>
                        );
                      })}
                    </M3eList>
                  </div>
                ) : null}

                {/* Highlighted User Row if outside Top 10 */}
                {selfOutsideTopTen ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1A73E8]/30 bg-[#E8F0FE] p-4 text-[#174EA6]">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="tabular-nums rounded-lg bg-[#FFFFFF] px-3 py-1 text-sm font-semibold text-[#174EA6]">
                        #{selfOutsideTopTen.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="thai-safe truncate text-sm font-semibold">
                          {selfOutsideTopTen.nickname} ({t.community.youBadge})
                        </p>
                        <p className="tabular-nums text-xs opacity-85">
                          {selfOutsideTopTen.gsa_id} ·{" "}
                          {formatUniversityCompact(
                            selfOutsideTopTen.university,
                            locale,
                          ) || selfOutsideTopTen.university}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <SocialLinkIconRow
                        links={selfOutsideTopTen.social_links}
                        legacyHandle={selfOutsideTopTen.social_handle}
                      />
                      <span className="tabular-nums shrink-0 rounded-lg bg-[#FFFFFF] px-3 py-1 text-xs font-semibold text-[#174EA6]">
                        {selfOutsideTopTen.weekly_support_count}{" "}
                        {t.community.supportsUnit}
                      </span>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </M3eTabPanel>

        {/* Panel 2: Ambassador Directory */}
        <M3eTabPanel slot="panel" id="panel-directory">
          <div className="flex flex-col gap-4 pt-4">
            {/* Semantic Search Landmark */}
            <search className="w-full">
              <M3eSearchBar
                clearable
                clearLabel={t.community.clearSearch}
                onClear={() => setSearchQuery("")}
                className="w-full"
              >
                <Search
                  slot="leading"
                  className="h-4 w-4 text-[#7A7A74] stroke-[1.5]"
                  aria-hidden="true"
                />
                <input
                  slot="input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={t.community.searchPlaceholder}
                  aria-label={t.community.searchLabel}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                  className="thai-safe"
                />
                <X
                  slot="clear-icon"
                  className="h-4 w-4 text-[#575752] stroke-[1.5]"
                  aria-hidden="true"
                />
              </M3eSearchBar>
            </search>

            {/* Horizontally Scrollable University Filter Chips */}
            <div className="overflow-x-auto pb-1 [scroll-snap-type:x_proximity]">
              <M3eFilterChipSet
                aria-label={t.community.searchLabel}
                multi={false}
                onChange={handleUniversityFilterChange}
                className="flex-nowrap whitespace-nowrap"
              >
                <M3eFilterChip
                  value="ALL"
                  selected={selectedUniversity === "ALL"}
                  variant="outlined"
                >
                  {t.community.allUniversities} ({directory.length})
                </M3eFilterChip>
                {universityCounts.map(([uni, count]) => (
                  <M3eFilterChip
                    key={uni}
                    value={uni}
                    selected={selectedUniversity === uni}
                    variant="outlined"
                  >
                    <span className="thai-safe">
                      {formatUniversityCompact(uni, locale) || uni} ({count})
                    </span>
                  </M3eFilterChip>
                ))}
              </M3eFilterChipSet>
            </div>

            {/* Directory Results Count & Reset */}
            <div className="flex items-center justify-between text-xs text-[#575752]">
              <span className="tabular-nums">
                {t.community.showingPrefix} {filteredDirectory.length}{" "}
                {t.community.showingMid} {directory.length}{" "}
                {t.community.showingSuffix}
              </span>
              {selectedUniversity !== "ALL" || searchQuery.trim() ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedUniversity("ALL");
                  }}
                  className="min-h-[36px] rounded-lg px-2 font-medium text-[#1A73E8] hover:bg-[#E8F0FE]"
                >
                  {t.community.clearSearch}
                </button>
              ) : null}
            </div>

            {filteredDirectory.length === 0 ? (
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
                  <Search
                    className="h-[18px] w-[18px] text-[#7A7A74] stroke-[1.5]"
                    aria-hidden="true"
                  />
                  <p className="thai-safe text-base font-semibold text-[#1A1A18]">
                    {t.community.emptyDirectoryTitle}
                  </p>
                  <p className="thai-safe text-sm text-[#575752]">
                    {t.community.emptyDirectoryDesc}
                  </p>
                </div>
              </M3eCard>
            ) : (
              <div
                className="grid grid-cols-1 gap-3 md:grid-cols-2"
                style={{
                  contentVisibility: "auto",
                  containIntrinsicSize: "auto 4.5rem",
                }}
              >
                {filteredDirectory.map((member) => {
                  const fullUni =
                    formatUniversityDisplay(member.university, locale) ||
                    member.university;

                  return (
                    <div
                      key={member.uid}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-[rgba(26,26,24,0.08)] bg-[#FFFFFF] p-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <M3eAvatar
                          style={
                            {
                              "--m3e-avatar-color": "#E8F0FE",
                              "--m3e-avatar-label-color": "#174EA6",
                              "--m3e-avatar-size": "44px",
                            } as React.CSSProperties
                          }
                        >
                          {member.avatar_url ? (
                            <img
                              src={member.avatar_url}
                              alt={member.nickname}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            getInitials(member.nickname)
                          )}
                        </M3eAvatar>

                        <div className="min-w-0">
                          <p className="thai-safe truncate text-base font-semibold text-[#1A1A18]">
                            {member.nickname}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#575752]">
                            <span className="tabular-nums font-medium">
                              {member.gsa_id}
                            </span>
                            {fullUni ? (
                              <span className="thai-safe rounded-md bg-[#F1F1EE] px-2 py-1 font-medium text-[#1A1A18]">
                                {fullUni}
                              </span>
                            ) : null}
                            <span className="tabular-nums text-[#7A7A74]">
                              {member.total_supports_all_time}{" "}
                              {t.community.allTimeSupportsSuffix}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <SocialLinkIconRow
                          links={member.social_links}
                          legacyHandle={member.social_handle}
                          showHandleOnSingle
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </M3eTabPanel>
      </M3eTabs>
    </div>
  );
}
