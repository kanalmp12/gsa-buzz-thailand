"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { M3eCard } from "@m3e/react/card";
import { M3eFilterChip, M3eFilterChipSet } from "@m3e/react/chips";
import { M3eHeading } from "@m3e/react/heading";
import { M3eList, M3eListItem } from "@m3e/react/list";
import { M3eSearchBar } from "@m3e/react/search";
import { M3eTab, M3eTabPanel, M3eTabs } from "@m3e/react/tabs";
import type { M3eFilterChipSetElement } from "@m3e/web/chips";
import type { M3eTabsElement } from "@m3e/web/tabs";
import {
  Award,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Flame,
  Gift,
  Heart,
  Lock,
  Medal,
  Pencil,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  TableProperties,
  Trophy,
  Users,
  Video,
  X,
} from "lucide-react";
import { fetchDirectoryClipsAction } from "@/app/actions";
import { OwnerLeaderboardModal } from "@/components/community/OwnerLeaderboardModal";
import { ClipQueueCard } from "@/components/hub/ClipQueueCard";
import {
  KudosDrawer,
  type ConfirmBuzzSuccessPayload,
} from "@/components/hub/KudosDrawer";
import { useLocale } from "@/components/i18n/LocaleContext";
import {
  BuzzBoltIcon,
  HoneyIcon,
  SocialLinkIconRow,
} from "@/components/icons/PlatformIcons";
import { AchievementSvgIcon } from "@/components/profile/AchievementsShowcase";
import { RivalAlertStrip } from "@/components/shared/RivalAlertStrip";
import { SquadReferralButton } from "@/components/shared/SquadReferralButton";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { getAvatarFrameDef, type AvatarFrameId } from "@/lib/avatar-frames";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  computePublicShowcaseBadges,
  getAchievementById,
  type AchievementDefinition,
} from "@/lib/achievements";
import {
  MIN_WATCH_DURATION_SEC,
  formatRelativeBangkok,
  getBangkokWeekCountdown,
} from "@/lib/buzz";
import {
  getPinnedBadgeIds,
  hasCheeredFriendToday,
  mergeUniversitiesWithLocalPoints,
  recordCheerFriend,
} from "@/lib/local-backup";
import { computeRivalAlert } from "@/lib/shadow-codec";
import {
  formatUniversityCompact,
  formatUniversityDisplay,
  matchesUniversitySearch,
} from "@/lib/universities";
import type {
  ClipItem,
  DirectoryClipItem,
  DirectoryMember,
  HallOfFameEntry,
  SupportSource,
  ThreeTierLeaderboards,
} from "@/types/buzz";

export interface CommunityClientProps {
  leaderboards: ThreeTierLeaderboards;
  directory: DirectoryMember[];
  weekId: string;
  isOwnerAdmin?: boolean;
}

function getPodiumTheme(rank: number) {
  if (rank === 1) {
    return {
      cardClass: "border-[#FBBC04] bg-[#FEF7E0] text-[#451A03]",
      badgeClass: "bg-[#FBBC04] text-[#451A03]",
      avatarColor: "#FBBC04",
      avatarInk: "#451A03",
    };
  }
  if (rank === 2) {
    return {
      cardClass: "border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A]",
      badgeClass: "bg-[#F1F5F9] text-[#0F172A]",
      avatarColor: "#E2E8F0",
      avatarInk: "#0F172A",
    };
  }
  return {
    cardClass: "border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A]",
    badgeClass: "bg-[#F1F5F9] text-[#475569]",
    avatarColor: "#F1F5F9",
    avatarInk: "#475569",
  };
}

export function CommunityClient({
  leaderboards,
  directory,
  isOwnerAdmin = false,
}: CommunityClientProps) {
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const {
    profile,
    equippedFrame,
    myClips,
    wallet,
    setWallet,
    habitState,
    refreshHabitState,
    shadowClips,
    openStoryModal,
    setWeeklySupportCount,
    showToast,
    refreshAppData,
  } = useAppShell();

  const [activeTab, setActiveTab] = useState<
    "live" | "hall-of-fame" | "season" | "directory"
  >("live");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUniversity, setSelectedUniversity] = useState<string>("ALL");
  const [showAllUniversities, setShowAllUniversities] = useState(false);

  // Live leaderboards & Hall of Fame state (supports immediate update after Owner edits)
  const [liveLeaderboards, setLiveLeaderboards] =
    useState<ThreeTierLeaderboards>(leaderboards);
  const [hallOfFame, setHallOfFame] = useState<HallOfFameEntry[]>(
    leaderboards.weeklyHallOfFame,
  );
  const [ownerModalOpen, setOwnerModalOpen] = useState(false);
  const [ownerModalTab, setOwnerModalTab] = useState<
    "universities" | "users" | "week-hof" | "overrides"
  >("universities");
  const [ownerEditHof, setOwnerEditHof] = useState<HallOfFameEntry | null>(
    null,
  );

  useEffect(() => {
    setLiveLeaderboards(leaderboards);
    setHallOfFame(leaderboards.weeklyHallOfFame);
  }, [leaderboards]);

  // Full Ambassador Profile Modal + Directory clips lookup
  const [selectedMember, setSelectedMember] = useState<DirectoryMember | null>(
    null,
  );
  const [clipsByMember, setClipsByMember] = useState<
    Record<string, DirectoryClipItem[]>
  >({});
  const [loadingClipsUid, setLoadingClipsUid] = useState<string | null>(null);
  const [selectedDirectoryBuzz, setSelectedDirectoryBuzz] = useState<{
    clip: ClipItem;
    watchDurationSec: number;
    source: SupportSource;
  } | null>(null);
  const [myPinnedBadgeIds, setMyPinnedBadgeIds] = useState<string[]>([]);
  const [cheerVersion, setCheerVersion] = useState(0);

  useEffect(() => {
    setMyPinnedBadgeIds(getPinnedBadgeIds(profile.uid));
  }, [profile.uid]);

  const countdown = useMemo(() => getBangkokWeekCountdown(), []);
  const isDailyCapped = false;

  const { topBosses, topUniversities: serverTopUniversities } =
    liveLeaderboards.liveWeeklyArena;
  const topUniversities = useMemo(
    () =>
      mergeUniversitiesWithLocalPoints(
        profile.uid,
        profile.university,
        serverTopUniversities,
      ),
    [profile.uid, profile.university, serverTopUniversities],
  );
  const rivalAlert = useMemo(
    () => computeRivalAlert(topUniversities, profile.university),
    [topUniversities, profile.university],
  );
  const unclaimedShadowEntries = useMemo(
    () => shadowClips.filter((c) => !c.claimed_by_uid),
    [shadowClips],
  );
  const seasonGrandRanking = liveLeaderboards.seasonGrandRanking;
  const campaignWeek = liveLeaderboards.currentCampaignWeek;

  const directoryAvatarByUid = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const m of directory) {
      if (m.uid && m.avatar_url) {
        map.set(m.uid, m.avatar_url);
      }
    }
    if (profile.uid && profile.avatar_url) {
      map.set(profile.uid, profile.avatar_url);
    }
    return map;
  }, [directory, profile.uid, profile.avatar_url]);

  const frameByUid = useMemo(() => {
    const map = new Map<string, AvatarFrameId>();
    for (const m of directory) {
      if (m.uid && m.avatar_frame && m.avatar_frame !== "none") {
        map.set(m.uid, m.avatar_frame as AvatarFrameId);
      }
    }
    for (const b of topBosses) {
      if (b.uid && b.avatar_frame && b.avatar_frame !== "none") {
        map.set(b.uid, b.avatar_frame as AvatarFrameId);
      }
    }
    if (profile.uid) {
      map.set(profile.uid, equippedFrame);
    }
    return map;
  }, [directory, topBosses, profile.uid, equippedFrame]);

  const resolveFrame = (
    uid: string | null | undefined,
    direct?: string | null,
  ): AvatarFrameId => {
    if (uid && uid === profile.uid) return equippedFrame;
    if (direct && direct !== "none") return direct as AvatarFrameId;
    return (uid ? frameByUid.get(uid) : undefined) ?? "none";
  };

  const resolveAvatarUrl = (
    uid: string | null | undefined,
    fallbackUrl?: string | null,
  ): string | null => {
    if (uid && uid === profile.uid && profile.avatar_url) {
      return profile.avatar_url;
    }
    if (fallbackUrl && fallbackUrl.trim().length > 0) return fallbackUrl;
    if (uid) return directoryAvatarByUid.get(uid) ?? null;
    return null;
  };

  const resolveMemberBadges = (
    uid: string,
    stats: { totalSupports: number; weeklyPoints?: number; weeklyHoney?: number },
  ): AchievementDefinition[] => {
    if (uid === profile.uid && myPinnedBadgeIds.length > 0) {
      const pinned = myPinnedBadgeIds
        .map((id) => getAchievementById(id))
        .filter((b): b is AchievementDefinition => Boolean(b));
      if (pinned.length > 0) return pinned.slice(0, 3);
    }
    return computePublicShowcaseBadges(stats);
  };

  const topThreeBosses = useMemo(
    () => topBosses.filter((item) => item.rank <= 3),
    [topBosses],
  );
  const ranksFourToTenBosses = useMemo(
    () => topBosses.filter((item) => item.rank >= 4 && item.rank <= 10),
    [topBosses],
  );
  const selfOutsideTopTen = useMemo(
    () => topBosses.find((item) => item.is_self && item.rank > 10) ?? null,
    [topBosses],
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
    if (idx === 1) setActiveTab("hall-of-fame");
    else if (idx === 2) setActiveTab("season");
    else if (idx === 3) setActiveTab("directory");
    else setActiveTab("live");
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

  const openOwnerManager = (
    tab: "universities" | "users" | "week-hof" | "overrides" = "universities",
    editHof: HallOfFameEntry | null = null,
  ) => {
    setOwnerModalTab(tab);
    setOwnerEditHof(editHof);
    setOwnerModalOpen(true);
  };

  const handleOpenMemberProfile = async (member: DirectoryMember) => {
    setSelectedMember(member);
    if (clipsByMember[member.uid]) return;

    setLoadingClipsUid(member.uid);
    const res = await fetchDirectoryClipsAction({ creator_uid: member.uid });
    setLoadingClipsUid(null);

    const serverClips = res.ok && res.data ? res.data : [];
    const mergedClips: DirectoryClipItem[] =
      member.uid === profile.uid
        ? (() => {
            const byId = new Map<string, DirectoryClipItem>();
            for (const c of serverClips) byId.set(c.clip_id, c);
            for (const own of myClips) {
              if (!byId.has(own.clip_id)) {
                byId.set(own.clip_id, { ...own, is_supported_by_me: false });
              }
            }
            return Array.from(byId.values());
          })()
        : serverClips;

    setClipsByMember((prev) => ({
      ...prev,
      [member.uid]: mergedClips,
    }));
  };

  const handleCheerMember = (member: DirectoryMember) => {
    if (member.uid === profile.uid) return;
    const ok = recordCheerFriend(profile.uid, member.uid, profile.university);
    if (!ok) {
      showToast(
        isTh
          ? `คุณส่งกำลังใจให้ ${member.nickname} ไปแล้ววันนี้`
          : `You already cheered ${member.nickname} today`,
        "info",
      );
      return;
    }
    setCheerVersion((v) => v + 1);
    setWallet((prev) => ({
      ...prev,
      weekly_buzz_more: prev.weekly_buzz_more + 5,
      season_buzz_more: prev.season_buzz_more + 5,
    }));
    refreshHabitState();
    showToast(
      isTh
        ? `ส่งกำลังใจให้ ${member.nickname} สำเร็จ! +5 แต้มเข้ามหาลัยของคุณ`
        : `Cheered ${member.nickname}! +5 University Pts credited`,
      "success",
    );
  };

  const handleDirectoryBuzzConfirmed = (
    confirmedClip: ClipItem,
    result: ConfirmBuzzSuccessPayload,
  ) => {
    setSelectedDirectoryBuzz(null);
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

    setClipsByMember((prev) => {
      const list = prev[confirmedClip.creator_uid];
      if (!list) return prev;
      return {
        ...prev,
        [confirmedClip.creator_uid]: list.map((c) =>
          c.clip_id === confirmedClip.clip_id
            ? { ...c, buzz_count: result.buzz_count, is_supported_by_me: true }
            : c,
        ),
      };
    });

    const bonusLabel = result.is_retro_bonus
      ? `+${result.buzz_more_awarded} Buzz More (1.5x Retro!)`
      : `+${result.buzz_more_awarded} Buzz More`;
    showToast(`${t.hub.buzzToastDone} · ${bonusLabel}`, "success");
    refreshAppData();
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
            className="thai-safe text-[#0F172A]"
          >
            {t.community.title}
          </M3eHeading>
          <p className="thai-safe text-sm text-[#475569]">
            {t.community.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOwnerAdmin ? (
            <button
              type="button"
              onClick={() => openOwnerManager("universities")}
              className="thai-safe inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#1A73E8] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1557B0]"
            >
              <TableProperties className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>
                {isTh ? "อัปเดตตารางคะแนน (Owner)" : "Update Scoreboard"}
              </span>
            </button>
          ) : null}
          {liveLeaderboards.lastUpdatedAt ? (
            <span className="thai-safe inline-flex items-center gap-1 rounded-xl border border-[#34A853]/30 bg-[#E6F4EA] px-2.5 py-2 text-xs font-medium text-[#188038]">
              <Clock className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>
                {isTh ? "อัปเดตล่าสุด " : "Updated "}
                {formatRelativeBangkok(liveLeaderboards.lastUpdatedAt, locale)}
              </span>
            </span>
          ) : null}
          <span className="tabular-nums rounded-xl border border-[#FBBC04]/45 bg-[#FEF7E0] px-3 py-2 text-xs font-semibold text-[#B45309]">
            Week {campaignWeek} Live · {wallet.weekly_buzz_more} Buzz More
          </span>
          <span className="tabular-nums rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#0F172A]">
            {directory.length} {t.community.ambassadorsCountSuffix}
          </span>
        </div>
      </div>

      {/* 3-Tier Leaderboard + Ambassador Directory Tabs */}
      <M3eTabs variant="primary" stretch onChange={handleTabsChange}>
        <M3eTab selected={activeTab === "live"} htmlFor="panel-live">
          <Trophy slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          {locale === "th"
            ? `Week ${campaignWeek} สด`
            : `Week ${campaignWeek} Live`}
        </M3eTab>
        <M3eTab
          selected={activeTab === "hall-of-fame"}
          htmlFor="panel-hall-of-fame"
        >
          <Crown slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          {locale === "th"
            ? `แชมป์ W1–W${Math.max(1, campaignWeek - 1)}`
            : `Hall of Fame`}
        </M3eTab>
        <M3eTab selected={activeTab === "season"} htmlFor="panel-season">
          <Flame slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          {locale === "th" ? "รวมซีซัน" : "Season War"}
        </M3eTab>
        <M3eTab selected={activeTab === "directory"} htmlFor="panel-directory">
          <Users slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          {t.community.tabDirectory}
        </M3eTab>

        {/* TIER 1: Week 7 Live Arena (University Podium First -> Individual Top 10 Bosses) */}
        <M3eTabPanel slot="panel" id="panel-live">
          <div className="flex flex-col gap-8 pt-4">
            {/* Section 1A: Championship University Throne Stage + Collapsible Top 10 League */}
            <section className="flex flex-col gap-5">
              <RivalAlertStrip
                alert={rivalAlert}
                locale={locale}
                actionHref="/hub"
              />

              {topUniversities.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-8 text-center">
                  <p className="thai-safe text-sm font-semibold text-[#0F172A]">
                    {t.community.emptyUniTitle}
                  </p>
                  <p className="thai-safe mt-1 text-xs text-[#475569]">
                    {t.community.emptyUniDesc}
                  </p>
                </div>
              ) : (
                <>
                  {/* Screenshot-Ready Obsidian & Gold Championship Throne Stage */}
                  {(() => {
                    const first = topUniversities[0] ?? null;
                    const second = topUniversities[1] ?? null;
                    const third = topUniversities[2] ?? null;
                    const leaderPts = first?.weekly_buzz_more ?? 0;

                    const podiumSlots = [
                      {
                        place: 2 as const,
                        entry: second,
                        stepHeight: "min-h-[138px] sm:min-h-[164px]",
                        pedestalClass:
                          "border-white/15 bg-gradient-to-b from-slate-800/90 to-slate-900/95",
                        rankClass: "text-slate-200",
                        badgeClass:
                          "bg-slate-200 text-slate-900",
                        labelTh: "รองแชมป์",
                        labelEn: "Runner-up",
                      },
                      {
                        place: 1 as const,
                        entry: first,
                        stepHeight: "min-h-[182px] sm:min-h-[214px]",
                        pedestalClass:
                          "border-[#F59E0B]/70 bg-gradient-to-b from-[#2A1F0A] via-[#1B170F] to-[#0F172A] shadow-[0_12px_36px_-10px_rgba(245,158,11,0.45)]",
                        rankClass: "text-[#FDE68A]",
                        badgeClass:
                          "bg-[#FBBC04] text-[#451A03] shadow-[0_0_16px_rgba(251,188,4,0.5)]",
                        labelTh: "ครองบัลลังก์ #1",
                        labelEn: "Reigning #1",
                      },
                      {
                        place: 3 as const,
                        entry: third,
                        stepHeight: "min-h-[118px] sm:min-h-[140px]",
                        pedestalClass:
                          "border-[#D97706]/35 bg-gradient-to-b from-[#251A13] to-slate-900/95",
                        rankClass: "text-[#FDBA74]",
                        badgeClass:
                          "bg-[#FDBA74] text-[#431407]",
                        labelTh: "อันดับ 3",
                        labelEn: "3rd Place",
                      },
                    ];

                    return (
                      <div
                        aria-label={
                          isTh
                            ? "บัลลังก์ชิงแชมป์มหาวิทยาลัยอันดับ 1 ถึง 3"
                            : "Championship University Throne Stage"
                        }
                        className="relative overflow-hidden rounded-3xl border border-[#1E293B] bg-[#0B1220] px-4 pb-0 pt-5 text-white shadow-[0_20px_50px_-20px_rgba(15,23,42,0.55)] sm:px-6 sm:pt-6"
                      >
                        {/* Subtle ambient gold spotlight behind #1 */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -top-24 left-1/2 h-56 w-80 -translate-x-1/2 rounded-full bg-[#FBBC04]/15 blur-3xl"
                        />

                        {/* Throne Header + Share CTA */}
                        <div className="relative z-10 flex flex-wrap items-start justify-between gap-3 pb-5">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#FBBC04]/40 bg-[#FBBC04]/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#FDE68A]">
                                <Crown className="h-3 w-3 stroke-[2.2]" aria-hidden="true" />
                                <span>WEEK {campaignWeek} THRONE</span>
                              </span>
                              <span className="tabular-nums text-[11px] font-medium text-slate-400">
                                {topUniversities.length} {isTh ? "สถาบันร่วมชิงชัย" : "campuses competing"}
                              </span>
                            </div>
                            <h2 className="thai-safe mt-1.5 text-lg font-bold tracking-tight text-white sm:text-xl">
                              {isTh
                                ? "บัลลังก์รางวัลมหาวิทยาลัย GSA Thailand"
                                : "GSA Thailand University Throne"}
                            </h2>
                            <p className="thai-safe mt-0.5 text-xs text-slate-400">
                              {isTh
                                ? "อันดับ 1 รับบัฟ +Priority ดันคลิปทั้งมหาลัยขึ้นคิวหน้า และปลดล็อกกรอบราชันย์บัลลังก์"
                                : "#1 campus unlocks +Priority Focus Queue and the Throne Sovereign frame for all members."}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const myUni =
                                  topUniversities.find((u) => u.is_my_university) ??
                                  topUniversities[0];
                                const shortUni =
                                  formatUniversityCompact(myUni.university, locale) ||
                                  myUni.university;
                                openStoryModal({
                                  kind: "UNIVERSITY",
                                  eyebrow: `WEEK ${campaignWeek} UNIVERSITY THRONE`,
                                  headline: `#${myUni.rank} ${shortUni} · ${myUni.weekly_buzz_more.toLocaleString()} PTS`,
                                  subline: isTh
                                    ? `รวมพลังเพื่อน ${myUni.contributor_count} คน ช่วยดันบัลลังก์มหาลัย`
                                    : `${myUni.contributor_count} campus ambassadors carrying the throne`,
                                  name:
                                    profile.nickname ||
                                    profile.email.split("@")[0] ||
                                    "GSA Ambassador",
                                  university: myUni.university,
                                  gsaId: profile.gsa_id,
                                  avatarUrl: profile.avatar_url,
                                  streakCount: habitState.streakCount,
                                });
                              }}
                              className="taste-btn thai-safe inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full bg-[#FBBC04] px-3.5 text-xs font-bold text-[#451A03] transition-colors hover:bg-[#F59E0B]"
                            >
                              <Share2 className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                              <span>{isTh ? "แชร์บัลลังก์ลงสตอรี่" : "Share Throne"}</span>
                            </button>
                            <SquadReferralButton variant="compact" tone="dark" />
                          </div>
                        </div>

                        {/* 3-Step Championship Podium | 2 | 1 | 3 | */}
                        <div className="relative z-10 grid grid-cols-3 items-end gap-2 sm:gap-4">
                          {podiumSlots.map((slot) => {
                            const uni = slot.entry;
                            const shortName = uni
                              ? formatUniversityCompact(uni.university, locale) ||
                                uni.university
                              : "—";
                            const gapToFirst =
                              uni && slot.place > 1
                                ? Math.max(0, leaderPts - uni.weekly_buzz_more)
                                : 0;

                            return (
                              <div
                                key={slot.place}
                                className="flex flex-col items-center gap-2.5"
                              >
                                {/* Floating Crest + University Name */}
                                <div className="flex flex-col items-center text-center">
                                  <span
                                    className={`inline-flex h-9 w-9 items-center justify-center rounded-full ${slot.badgeClass}`}
                                  >
                                    {slot.place === 1 ? (
                                      <Trophy className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                                    ) : slot.place === 2 ? (
                                      <Medal className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                                    ) : (
                                      <Award className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                                    )}
                                  </span>
                                  <p className="thai-safe mt-1.5 line-clamp-2 max-w-[14ch] text-xs font-bold text-white sm:text-sm">
                                    {shortName}
                                  </p>
                                  {uni?.is_my_university ? (
                                    <span className="mt-1 rounded-full bg-[#1A73E8] px-2 py-0.5 text-[10px] font-semibold text-white">
                                      {t.community.myUniBadge}
                                    </span>
                                  ) : (
                                    <span className="thai-safe mt-0.5 text-[10px] font-medium text-slate-400">
                                      {isTh ? slot.labelTh : slot.labelEn}
                                    </span>
                                  )}
                                </div>

                                {/* Pedestal Block */}
                                <div
                                  className={`flex w-full flex-col items-center justify-between rounded-t-2xl border border-b-0 px-2 py-3.5 text-center sm:px-4 sm:py-4 ${slot.stepHeight} ${slot.pedestalClass} ${
                                    uni?.is_my_university
                                      ? "ring-2 ring-[#3B82F6]/70"
                                      : ""
                                  }`}
                                >
                                  <div className="flex flex-col items-center gap-1">
                                    <span
                                      className={`tabular-nums text-2xl font-extrabold tracking-tight sm:text-3xl ${slot.rankClass}`}
                                    >
                                      #{slot.place}
                                    </span>
                                    {slot.place === 1 && uni ? (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FBBC04]/20 px-2 py-0.5 text-[10px] font-semibold text-[#FDE68A]">
                                        <ShieldCheck className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                                        <span>+Priority</span>
                                      </span>
                                    ) : null}
                                  </div>

                                  <div className="flex flex-col items-center gap-1">
                                    <span className="tabular-nums text-base font-extrabold text-white sm:text-lg">
                                      {uni
                                        ? uni.weekly_buzz_more.toLocaleString()
                                        : "0"}
                                    </span>
                                    <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                                      PTS
                                    </span>

                                    {gapToFirst > 0 ? (
                                      <span className="tabular-nums text-[10px] font-medium text-slate-400">
                                        {isTh
                                          ? `ตาม #1 · ${gapToFirst.toLocaleString()}`
                                          : `-${gapToFirst.toLocaleString()} to #1`}
                                      </span>
                                    ) : null}

                                    {uni ? (
                                      <div className="mt-1 flex flex-col items-center gap-1">
                                        {uni.top_contributor_avatars &&
                                        uni.top_contributor_avatars.length > 0 ? (
                                          <div className="flex items-center -space-x-1.5">
                                            {uni.top_contributor_avatars
                                              .slice(0, 3)
                                              .map((c) => (
                                                <UserAvatar
                                                  key={c.uid}
                                                  src={resolveAvatarUrl(
                                                    c.uid,
                                                    c.avatar_url,
                                                  )}
                                                  name={c.nickname}
                                                  size="xs"
                                                  frame={resolveFrame(
                                                    c.uid,
                                                    c.avatar_frame,
                                                  )}
                                                  className="ring-2 ring-[#0B1220]"
                                                />
                                              ))}
                                          </div>
                                        ) : null}
                                        <span className="tabular-nums text-[10px] text-slate-400">
                                          {uni.contributor_count}{" "}
                                          {isTh ? "คน" : "peers"}
                                        </span>
                                      </div>
                                    ) : null}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Collapsible Top 10 University League Table (#11+ tucked behind toggle) */}
                  {(() => {
                    const TOP_LIMIT = 10;
                    const visibleUniversities = showAllUniversities
                      ? topUniversities
                      : topUniversities.slice(0, TOP_LIMIT);
                    const hiddenCount = Math.max(
                      0,
                      topUniversities.length - TOP_LIMIT,
                    );
                    const myUniOutsideTop10 =
                      !showAllUniversities
                        ? topUniversities.find(
                            (u) => u.is_my_university && u.rank > TOP_LIMIT,
                          ) ?? null
                        : null;
                    const tenthUniScore =
                      topUniversities[TOP_LIMIT - 1]?.weekly_buzz_more ?? 0;

                    return (
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Building2
                              className="h-4 w-4 text-[#1A73E8] stroke-[2]"
                              aria-hidden="true"
                            />
                            <h3 className="thai-safe text-sm font-bold text-[#0F172A]">
                              {isTh
                                ? `ตารางลีคมหาวิทยาลัย · Top ${Math.min(TOP_LIMIT, topUniversities.length)}`
                                : `University League · Top ${Math.min(TOP_LIMIT, topUniversities.length)}`}
                            </h3>
                          </div>
                          <span className="thai-safe text-xs text-[#64748B]">
                            {isTh
                              ? "คะแนนเดียวเป็นกลางทุกสถาบัน"
                              : "One unified campus score"}
                          </span>
                        </div>

                        <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                          <table className="w-full border-collapse text-left text-sm">
                            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                              <tr>
                                <th className="px-4 py-3">#</th>
                                <th className="px-4 py-3">
                                  {isTh ? "มหาวิทยาลัย" : "University"}
                                </th>
                                <th className="px-4 py-3 text-right">
                                  {isTh ? "ผู้ร่วมดัน" : "Members"}
                                </th>
                                <th className="px-4 py-3 text-right">Honey</th>
                                <th className="px-4 py-3 text-right">
                                  {isTh ? "คะแนนมหาลัย" : "Score"}
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F5F9]">
                              {visibleUniversities.map((uni) => {
                                const displayName =
                                  formatUniversityDisplay(uni.university, locale) ||
                                  uni.university;
                                return (
                                  <tr
                                    key={uni.university}
                                    className={
                                      uni.is_my_university
                                        ? "bg-[#FFFBEB]"
                                        : uni.rank <= 3
                                          ? "bg-[#FAFCFF]"
                                          : ""
                                    }
                                  >
                                    <td className="tabular-nums px-4 py-3 font-bold text-[#0F172A]">
                                      <span
                                        className={`inline-flex h-6 min-w-[26px] items-center justify-center rounded-md px-1.5 text-xs font-bold ${
                                          uni.rank === 1
                                            ? "bg-[#0F172A] text-[#FDE68A]"
                                            : uni.rank === 2
                                              ? "bg-[#E2E8F0] text-[#1E293B]"
                                              : uni.rank === 3
                                                ? "bg-[#FFEDD5] text-[#9A3412]"
                                                : "text-[#475569]"
                                        }`}
                                      >
                                        #{uni.rank}
                                      </span>
                                    </td>
                                    <td className="thai-safe px-4 py-3 font-semibold text-[#0F172A]">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span>{displayName}</span>
                                        {uni.is_my_university ? (
                                          <span className="rounded-md bg-[#FBBC04] px-1.5 py-0.5 text-[11px] font-bold text-[#451A03]">
                                            {t.community.myUniBadge}
                                          </span>
                                        ) : null}
                                        {uni.contributor_count === 1 ? (
                                          <span className="rounded-md bg-[#E8F0FE] px-1.5 py-0.5 text-[10px] font-semibold text-[#174EA6]">
                                            Solo Hero
                                          </span>
                                        ) : null}
                                      </div>
                                    </td>
                                    <td className="tabular-nums px-4 py-3 text-right text-[#475569]">
                                      <div className="inline-flex items-center justify-end gap-2">
                                        {uni.top_contributor_avatars &&
                                        uni.top_contributor_avatars.length > 0 ? (
                                          <span className="hidden items-center -space-x-1.5 sm:inline-flex">
                                            {uni.top_contributor_avatars
                                              .slice(0, 3)
                                              .map((c) => (
                                                <UserAvatar
                                                  key={c.uid}
                                                  src={resolveAvatarUrl(
                                                    c.uid,
                                                    c.avatar_url,
                                                  )}
                                                  name={c.nickname}
                                                  size="xs"
                                                  frame={resolveFrame(
                                                    c.uid,
                                                    c.avatar_frame,
                                                  )}
                                                  className="ring-2 ring-white"
                                                />
                                              ))}
                                          </span>
                                        ) : null}
                                        <span>{uni.contributor_count}</span>
                                      </div>
                                    </td>
                                    <td className="tabular-nums px-4 py-3 text-right font-medium text-[#B45309]">
                                      {uni.total_honey}
                                    </td>
                                    <td className="tabular-nums px-4 py-3 text-right font-bold text-[#1A73E8]">
                                      {uni.weekly_buzz_more.toLocaleString()}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>

                          {/* Pinned Own-University Strip if Ranked #11+ while Collapsed */}
                          {myUniOutsideTop10 ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#FBBC04]/50 bg-[#FFFBEB] px-4 py-3 text-xs">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="tabular-nums rounded-md bg-[#0F172A] px-2 py-0.5 font-bold text-[#FDE68A]">
                                  #{myUniOutsideTop10.rank}
                                </span>
                                <span className="thai-safe font-bold text-[#0F172A]">
                                  {formatUniversityDisplay(
                                    myUniOutsideTop10.university,
                                    locale,
                                  ) || myUniOutsideTop10.university}
                                </span>
                                <span className="thai-safe text-[#9A4A00]">
                                  {isTh
                                    ? `อีก ${Math.max(1, tenthUniScore - myUniOutsideTop10.weekly_buzz_more + 1).toLocaleString()} แต้มติด Top 10`
                                    : `${Math.max(1, tenthUniScore - myUniOutsideTop10.weekly_buzz_more + 1).toLocaleString()} pts to Top 10`}
                                </span>
                              </div>
                              <span className="tabular-nums font-bold text-[#1A73E8]">
                                {myUniOutsideTop10.weekly_buzz_more.toLocaleString()} pts
                              </span>
                            </div>
                          ) : null}

                          {/* Expand / Collapse All Universities Button */}
                          {hiddenCount > 0 ? (
                            <div className="border-t border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2.5 text-center">
                              <button
                                type="button"
                                aria-expanded={showAllUniversities}
                                onClick={() =>
                                  setShowAllUniversities((prev) => !prev)
                                }
                                className="taste-btn thai-safe inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
                              >
                                {showAllUniversities ? (
                                  <>
                                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>
                                      {isTh ? "พับเหลือ Top 10" : "Collapse to Top 10"}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>
                                      {isTh
                                        ? `ดูอันดับมหาลัยทั้งหมด (+${hiddenCount} มหาลัย)`
                                        : `Show all universities (+${hiddenCount} more)`}
                                    </span>
                                  </>
                                )}
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}
            </section>

            {/* Section 1B: Top 10 League Aces (Individual Champions Spotlight) */}
            <section className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="thai-safe inline-flex items-center gap-2 text-base font-bold text-[#0F172A]">
                    <Crown className="h-4 w-4 text-[#B45309] stroke-[2]" aria-hidden="true" />
                    <span>
                      {isTh
                        ? `ทำเนียบคนเก่งของลีค · Week ${campaignWeek} (Top 10)`
                        : `Week ${campaignWeek} League Aces (Top 10)`}
                    </span>
                  </h2>
                  <p className="thai-safe text-xs text-[#64748B]">
                    {isTh
                      ? "Top 3 รายบุคคลปลดล็อกกรอบราชันย์บัลลังก์ (Throne Sovereign) ตลอดสัปดาห์"
                      : "Top 3 weekly individual leaders unlock the dynamic Throne Sovereign frame."}
                  </p>
                </div>
                <span className="tabular-nums rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-medium text-[#475569]">
                  {t.ticketBar.endsIn}{" "}
                  {isTh ? countdown.formattedTh : countdown.formatted}
                </span>
              </div>

              {topBosses.length === 0 ? (
                <M3eCard
                  variant="outlined"
                  className="w-full"
                  style={
                    {
                      "--m3e-outlined-card-container-color": "var(--surface-card)",
                      "--m3e-outlined-card-outline-color": "var(--border-hairline)",
                    } as React.CSSProperties
                  }
                >
                  <div
                    slot="content"
                    className="flex flex-col items-center justify-center gap-2 py-8 text-center"
                  >
                    <Trophy className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
                    <p className="thai-safe text-base font-semibold text-[#0F172A]">
                      {t.community.emptyLeaderboardTitle}
                    </p>
                    <p className="thai-safe max-w-md text-sm text-[#475569]">
                      {t.community.emptyLeaderboardDesc}
                    </p>
                  </div>
                </M3eCard>
              ) : (
                <>
                  {/* Top 3 Championship Individual Spotlight Cards */}
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                    {topThreeBosses.map((entry) => {
                      const isChampion = entry.rank === 1;
                      const isSecond = entry.rank === 2;
                      const cardSurface = isChampion
                        ? "border-[#F59E0B]/70 bg-gradient-to-br from-[#0F172A] via-[#131C31] to-[#1F1A0E] text-white shadow-[0_14px_34px_-14px_rgba(15,23,42,0.55)]"
                        : isSecond
                          ? "border-[#CBD5E1] bg-gradient-to-b from-[#F8FAFC] to-white text-[#0F172A]"
                          : "border-[#FDBA74]/80 bg-gradient-to-b from-[#FFF7ED] to-white text-[#0F172A]";
                      const rankPill = isChampion
                        ? "bg-[#FBBC04] text-[#451A03]"
                        : isSecond
                          ? "bg-[#E2E8F0] text-[#0F172A]"
                          : "bg-[#FED7AA] text-[#9A3412]";
                      const compactUni =
                        formatUniversityCompact(entry.university, locale) ||
                        entry.university;
                      const badges = resolveMemberBadges(entry.uid, {
                        totalSupports: entry.weekly_support_count,
                        weeklyPoints: entry.weekly_buzz_more,
                        weeklyHoney: entry.weekly_honey_earned,
                      });
                      const matchedDirMember = directory.find(
                        (m) => m.uid === entry.uid,
                      );
                      const resolvedFrameId = resolveFrame(
                        entry.uid,
                        entry.avatar_frame,
                      );
                      const frameDef =
                        resolvedFrameId !== "none"
                          ? getAvatarFrameDef(resolvedFrameId)
                          : null;

                      return (
                        <div
                          key={entry.uid}
                          onClick={() => {
                            if (matchedDirMember) {
                              void handleOpenMemberProfile(matchedDirMember);
                            }
                          }}
                          className={`taste-card-interactive gsa-card-rise flex flex-col justify-between gap-3.5 rounded-2xl border p-4 transition-all ${cardSurface} ${
                            matchedDirMember ? "cursor-pointer" : ""
                          } ${entry.is_self ? "ring-2 ring-[#1A73E8]" : ""}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`tabular-nums inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${rankPill}`}
                            >
                              {isChampion ? (
                                <Crown className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                              ) : isSecond ? (
                                <Medal className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                              ) : (
                                <Award className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                              )}
                              <span>
                                {isChampion
                                  ? isTh
                                    ? "แชมป์อันดับ #1"
                                    : "Champion #1"
                                  : `${t.community.rankLabel}${entry.rank}`}
                              </span>
                            </span>

                            <div
                              className="flex items-center gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {entry.is_self ? (
                                <span className="rounded-full bg-[#1A73E8] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                  {t.community.youBadge}
                                </span>
                              ) : null}
                              <button
                                type="button"
                                aria-label={isTh ? "แชร์ลง IG Story" : "Share to IG Story"}
                                title={isTh ? "แชร์ลง IG Story" : "Share to IG Story"}
                                onClick={() =>
                                  openStoryModal({
                                    kind: "LEADERBOARD",
                                    eyebrow: `WEEK ${campaignWeek} LEAGUE ACE #${entry.rank}`,
                                    headline: `#${entry.rank} · ${entry.weekly_buzz_more.toLocaleString()} PTS`,
                                    subline: `${entry.weekly_honey_earned} Honey · ${entry.weekly_support_count} Buzzes`,
                                    name: entry.nickname,
                                    university: entry.university || "GSA Thailand",
                                    gsaId: entry.gsa_id,
                                    avatarUrl: resolveAvatarUrl(entry.uid, entry.avatar_url),
                                    streakCount: entry.is_self
                                      ? habitState.streakCount
                                      : entry.streak_count,
                                    badges: badges.map((b) => (isTh ? b.titleTh : b.titleEn)),
                                    shareUrl: entry.gsa_id
                                      ? `gsa-buzz-thailand.vercel.app/u/${entry.gsa_id}`
                                      : "gsa-buzz-thailand.vercel.app",
                                  })
                                }
                                className={`taste-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                                  isChampion
                                    ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
                                    : "border-black/10 bg-white/90 text-[#0F172A] hover:bg-white"
                                }`}
                              >
                                <Share2 className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          <div className="flex min-w-0 items-center gap-3.5">
                            <UserAvatar
                              src={resolveAvatarUrl(entry.uid, entry.avatar_url)}
                              name={entry.nickname}
                              size="lg"
                              frame={resolvedFrameId}
                              highlight={isChampion ? "gold" : entry.is_self ? "blue" : "none"}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="thai-safe truncate text-base font-bold">
                                  {entry.nickname}
                                </p>
                                {(() => {
                                  const streak = entry.is_self
                                    ? habitState.streakCount
                                    : (entry.streak_count ?? 0);
                                  return streak > 0 ? (
                                    <span className="tabular-nums inline-flex shrink-0 items-center gap-0.5 rounded-md bg-[#FCE8E6] px-1.5 py-0.5 text-[10px] font-semibold text-[#C5221F]">
                                      <Flame className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                                      <span>{streak}</span>
                                    </span>
                                  ) : null;
                                })()}
                              </div>
                              <p
                                className={`tabular-nums truncate text-xs ${
                                  isChampion ? "text-slate-300" : "text-[#64748B]"
                                }`}
                              >
                                {entry.gsa_id}
                                {compactUni ? ` · ${compactUni}` : ""}
                              </p>
                              {frameDef ? (
                                <span
                                  className={`thai-safe mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    isChampion
                                      ? "bg-[#FBBC04]/20 text-[#FDE68A]"
                                      : "bg-[#F1F5F9] text-[#475569]"
                                  }`}
                                >
                                  {isTh ? frameDef.nameTh : frameDef.nameEn}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          {badges.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-1">
                              {badges.map((b) => (
                                <span
                                  key={b.id}
                                  title={isTh ? b.titleTh : b.titleEn}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                    isChampion
                                      ? "border-white/15 bg-white/10 text-slate-100"
                                      : "border-black/10 bg-white/85 text-[#0F172A]"
                                  }`}
                                >
                                  <AchievementSvgIcon
                                    iconKey={b.iconKey}
                                    unlocked={true}
                                    sizeClass="h-3 w-3"
                                  />
                                  <span className="thai-safe max-w-[11ch] truncate">
                                    {isTh ? b.titleTh : b.titleEn}
                                  </span>
                                </span>
                              ))}
                            </div>
                          ) : null}

                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="w-fit"
                          >
                            <SocialLinkIconRow
                              links={entry.social_links}
                              legacyHandle={entry.social_handle}
                            />
                          </div>

                          <div
                            className={`flex items-center justify-between border-t pt-3 text-xs ${
                              isChampion ? "border-white/15" : "border-black/10"
                            }`}
                          >
                            <span className="tabular-nums inline-flex items-center gap-1.5 font-bold">
                              <HoneyIcon className="h-3.5 w-3.5" />
                              <span>
                                {entry.weekly_honey_earned} {t.community.honeyUnit}
                              </span>
                            </span>
                            <span
                              className={`tabular-nums inline-flex items-center gap-1 font-bold ${
                                isChampion ? "text-[#FDE68A]" : "text-[#1A73E8]"
                              }`}
                            >
                              <BuzzBoltIcon className="h-3.5 w-3.5" />
                              <span>{entry.weekly_buzz_more.toLocaleString()} pts</span>
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Ranks #4 - #10 */}
                  {ranksFourToTenBosses.length > 0 ? (
                    <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-2">
                      <div className="px-3 py-2 text-xs font-medium text-[#64748B]">
                        {t.community.ranks4To10}
                      </div>
                      <M3eList variant="segmented">
                        {ranksFourToTenBosses.map((entry) => {
                          const compactUni =
                            formatUniversityCompact(entry.university, locale) ||
                            entry.university;
                          const badges = resolveMemberBadges(entry.uid, {
                            totalSupports: entry.weekly_support_count,
                            weeklyPoints: entry.weekly_buzz_more,
                            weeklyHoney: entry.weekly_honey_earned,
                          });
                          const rowStreak = entry.is_self
                            ? habitState.streakCount
                            : (entry.streak_count ?? 0);

                          return (
                            <M3eListItem
                              key={entry.uid}
                              style={
                                entry.is_self
                                  ? ({
                                      "--m3e-segmented-list-item-container-color":
                                        "var(--accent-blue-soft)",
                                    } as React.CSSProperties)
                                  : ({
                                      "--m3e-segmented-list-item-container-color":
                                        "var(--surface-card)",
                                    } as React.CSSProperties)
                              }
                            >
                              <div
                                slot="leading"
                                className="flex items-center gap-3"
                              >
                                <span className="tabular-nums w-6 text-center text-sm font-semibold text-[#475569]">
                                  #{entry.rank}
                                </span>
                                <UserAvatar
                                  src={resolveAvatarUrl(entry.uid, entry.avatar_url)}
                                  name={entry.nickname}
                                  size="md"
                                  frame={resolveFrame(entry.uid, entry.avatar_frame)}
                                  highlight={entry.is_self ? "blue" : "none"}
                                />
                              </div>

                              <span className="thai-safe inline-flex flex-wrap items-center gap-1.5 font-semibold text-[#0F172A]">
                                <span>
                                  {entry.nickname}
                                  {entry.is_self ? ` (${t.community.youBadge})` : ""}
                                </span>
                                {rowStreak > 0 ? (
                                  <span className="tabular-nums inline-flex items-center gap-0.5 rounded-md bg-[#FCE8E6] px-1.5 py-0.5 text-[10px] font-semibold text-[#C5221F]">
                                    <Flame className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                                    <span>{rowStreak}</span>
                                  </span>
                                ) : null}
                                {badges.slice(0, 2).map((b) => (
                                  <span
                                    key={b.id}
                                    title={isTh ? b.titleTh : b.titleEn}
                                    className="inline-flex items-center gap-0.5 rounded-full bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-medium text-[#475569]"
                                  >
                                    <AchievementSvgIcon
                                      iconKey={b.iconKey}
                                      unlocked={true}
                                      sizeClass="h-2.5 w-2.5"
                                    />
                                  </span>
                                ))}
                              </span>

                              <span slot="supporting-text" className="tabular-nums">
                                {entry.gsa_id}
                                {compactUni ? ` · ${compactUni}` : ""}
                              </span>

                              <div
                                slot="trailing"
                                className="flex flex-wrap items-center justify-end gap-2"
                              >
                                <span className="tabular-nums inline-flex items-center gap-1 rounded-lg bg-[#FEF7E0] px-2.5 py-1 text-xs font-semibold text-[#B45309]">
                                  <HoneyIcon className="h-3 w-3" />
                                  <span>{entry.weekly_honey_earned}</span>
                                </span>
                                <span className="tabular-nums inline-flex items-center gap-1 rounded-lg bg-[#E8F0FE] px-2.5 py-1 text-xs font-semibold text-[#1A73E8]">
                                  <BuzzBoltIcon className="h-3 w-3" />
                                  <span>{entry.weekly_buzz_more}</span>
                                </span>
                              </div>
                            </M3eListItem>
                          );
                        })}
                      </M3eList>
                    </div>
                  ) : null}

                  {selfOutsideTopTen ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1A73E8]/30 bg-[#E8F0FE] p-4 text-[#174EA6]">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="tabular-nums rounded-lg bg-white px-3 py-1 text-sm font-semibold">
                          #{selfOutsideTopTen.rank}
                        </span>
                        <div className="min-w-0">
                          <p className="thai-safe truncate text-sm font-semibold">
                            {selfOutsideTopTen.nickname} ({t.community.youBadge})
                          </p>
                          <p className="tabular-nums text-xs opacity-85">
                            {selfOutsideTopTen.gsa_id}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <span className="tabular-nums inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1">
                          <HoneyIcon className="h-3.5 w-3.5" />
                          <span>{selfOutsideTopTen.weekly_honey_earned}</span>
                        </span>
                        <span className="tabular-nums inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1">
                          <BuzzBoltIcon className="h-3.5 w-3.5" />
                          <span>{selfOutsideTopTen.weekly_buzz_more} Buzz More</span>
                        </span>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </section>

          </div>
        </M3eTabPanel>

        {/* TIER 2: Weekly Hall of Fame (Locked Past Champions W1-W6+) */}
        <M3eTabPanel slot="panel" id="panel-hall-of-fame">
          <div className="flex flex-col gap-4 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="thai-safe inline-flex items-center gap-2 text-base font-bold text-[#0F172A]">
                  <Trophy className="h-4 w-4 text-[#B45309] stroke-[2]" aria-hidden="true" />
                  <span>
                    Weekly Hall of Fame (Weeks 1–{Math.max(6, campaignWeek - 1)})
                  </span>
                </h2>
                <p className="thai-safe text-xs text-[#475569]">
                  {locale === "th"
                    ? "ทำเนียบแชมป์รายสัปดาห์ที่ล็อกผลถาวรทุกวันอาทิตย์ 23:59 น. (UTC+7)"
                    : "Permanently locked weekly champions snapshotted every Sunday 23:59 UTC+7."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => openOwnerManager("week-hof")}
                className="thai-safe inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <ShieldCheck className="h-4 w-4 text-[#1A73E8]" aria-hidden="true" />
                <span>
                  {locale === "th"
                    ? "จัดการตารางและทำเนียบแชมป์ (Owner)"
                    : "Manage Scoreboard & Hall of Fame (Owner)"}
                </span>
              </button>
            </div>

            {hallOfFame.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-10 text-center">
                <Award className="mx-auto h-6 w-6 text-[#B45309]" aria-hidden="true" />
                <p className="thai-safe mt-2 text-base font-semibold text-[#0F172A]">
                  {locale === "th"
                    ? "ยังไม่มีข้อมูลแชมป์ย้อนหลัง (W1–W6)"
                    : "No Weekly Hall of Fame records yet"}
                </p>
                <p className="thai-safe mx-auto mt-1 max-w-md text-xs text-[#475569]">
                  {locale === "th"
                    ? "ใช้ปุ่ม 'บันทึกแชมป์ย้อนหลัง (Admin)' ด้านบน หรือรันสคริปต์ scripts/seed-hall-of-fame.mjs เพื่อเพิ่มรายชื่อแชมป์ W1–W6"
                    : "Use the Admin backfill form above or run scripts/seed-hall-of-fame.mjs to populate Weeks 1–6 champions."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                    <tr>
                      <th className="px-4 py-3">Week</th>
                      <th className="px-4 py-3">
                        {locale === "th" ? "Weekly Boss" : "Weekly Boss"}
                      </th>
                      <th className="px-4 py-3 text-right">Honey</th>
                      <th className="px-4 py-3">
                        {locale === "th" ? "แชมป์มหาวิทยาลัย" : "Top University"}
                      </th>
                      <th className="px-4 py-3 text-right">Buzz More</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {hallOfFame.map((row) => {
                      const uniDisplay =
                        formatUniversityDisplay(row.top_university, locale) ||
                        row.top_university;
                      return (
                        <tr key={row.week_number}>
                          <td className="tabular-nums px-4 py-3 font-bold text-[#B45309]">
                            Week {row.week_number}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <UserAvatar
                                src={resolveAvatarUrl(
                                  row.boss_user_id,
                                  row.boss_avatar_url,
                                )}
                                name={row.boss_nickname}
                                size="sm"
                                highlight="gold"
                              />
                              <div className="min-w-0">
                                <p className="thai-safe truncate font-semibold text-[#0F172A]">
                                  {row.boss_nickname}
                                </p>
                                {row.boss_gsa_id || row.boss_university ? (
                                  <p className="tabular-nums truncate text-xs text-[#64748B]">
                                    {[row.boss_gsa_id, row.boss_university]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="tabular-nums px-4 py-3 text-right font-bold text-[#B45309]">
                            {row.boss_honey_earned.toLocaleString()}
                          </td>
                          <td className="thai-safe px-4 py-3 font-semibold text-[#0F172A]">
                            {uniDisplay}
                          </td>
                          <td className="tabular-nums px-4 py-3 text-right font-bold text-[#1A73E8]">
                            <div className="inline-flex items-center justify-end gap-2">
                              <span>{row.top_university_buzz_more.toLocaleString()}</span>
                              {isOwnerAdmin ? (
                                <button
                                  type="button"
                                  aria-label={`Edit Week ${row.week_number}`}
                                  onClick={() => openOwnerManager("week-hof", row)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#1A73E8] hover:text-[#1A73E8]"
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </M3eTabPanel>

        {/* TIER 3: Season Grand University Ranking (Cumulative W1 - Present) */}
        <M3eTabPanel slot="panel" id="panel-season">
          <div className="flex flex-col gap-4 pt-4">
            <div className="flex items-center gap-2 rounded-xl border border-[#1A73E8]/25 bg-[#E8F0FE] px-4 py-3 text-xs font-medium text-[#174EA6]">
              <Flame className="h-4 w-4 shrink-0 stroke-[2]" aria-hidden="true" />
              <span>
                {locale === "th"
                  ? `Season Grand University War (สะสมตั้งแต่ Week 1 ถึง Week ${campaignWeek}) — รวมคะแนน season_buzz_more ของสมาชิกทุกสถาบัน`
                  : `Cumulative Season University War (Week 1 to Week ${campaignWeek}) — aggregated season_buzz_more points across all members.`}
              </span>
            </div>

            {seasonGrandRanking.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-10 text-center">
                <Building2 className="mx-auto h-6 w-6 text-[#1A73E8]" aria-hidden="true" />
                <p className="thai-safe mt-2 text-base font-semibold text-[#0F172A]">
                  {t.community.emptyUniTitle}
                </p>
                <p className="thai-safe mt-1 text-xs text-[#475569]">
                  {t.community.emptyUniDesc}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                    <tr>
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">
                        {locale === "th" ? "มหาวิทยาลัย" : "University"}
                      </th>
                      <th className="px-4 py-3 text-right">
                        {locale === "th" ? "สมาชิก" : "Members"}
                      </th>
                      <th className="px-4 py-3 text-right">
                        {locale === "th" ? "เฉลี่ย/คน" : "Avg / Member"}
                      </th>
                      <th className="px-4 py-3 text-right">
                        {locale === "th" ? "คะแนนรวมซีซัน" : "Total Season Pts"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {(() => {
                      const leaderPoints = Math.max(
                        1,
                        seasonGrandRanking[0]?.total_points ?? 1,
                      );
                      return seasonGrandRanking.map((row) => {
                        const displayName =
                          formatUniversityDisplay(row.university, locale) ||
                          row.university;
                        const barPct = Math.max(
                          6,
                          Math.round((row.total_points / leaderPoints) * 100),
                        );

                        return (
                          <tr
                            key={row.university}
                            className={`transition-colors ${
                              row.is_my_university
                                ? "bg-[#FEF7E0]/65 hover:bg-[#FEF7E0]"
                                : "hover:bg-[#F8FAFC]"
                            }`}
                          >
                            <td className="tabular-nums px-4 py-3.5 font-bold text-[#0F172A]">
                              <span
                                className={`inline-flex h-7 min-w-[28px] items-center justify-center gap-1 rounded-lg px-2 text-xs font-bold ${
                                  row.rank === 1
                                    ? "bg-[#FBBC04] text-[#451A03]"
                                    : row.rank <= 3
                                      ? "bg-[#E8F0FE] text-[#174EA6]"
                                      : "bg-[#F1F5F9] text-[#475569]"
                                }`}
                              >
                                {row.rank === 1 ? (
                                  <Crown className="h-3 w-3 stroke-[2.2]" aria-hidden="true" />
                                ) : null}
                                <span>#{row.rank}</span>
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex flex-col gap-1.5">
                                <span className="thai-safe font-semibold text-[#0F172A]">
                                  {displayName}
                                  {row.is_my_university ? (
                                    <span className="ml-2 rounded-md bg-[#FBBC04] px-1.5 py-0.5 text-[11px] font-bold text-[#451A03]">
                                      {t.community.myUniBadge}
                                    </span>
                                  ) : null}
                                </span>
                                <div className="h-1.5 w-full max-w-[220px] overflow-hidden rounded-full bg-[#F1F5F9]">
                                  <div
                                    className={`h-full rounded-full ${
                                      row.rank === 1
                                        ? "bg-[#FBBC04]"
                                        : "bg-[#1A73E8]"
                                    }`}
                                    style={{ width: `${barPct}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                            <td className="tabular-nums px-4 py-3.5 text-right text-[#475569]">
                              {row.member_count}
                            </td>
                            <td className="tabular-nums px-4 py-3.5 text-right text-[#475569]">
                              {row.avg_points_per_member.toLocaleString()}
                            </td>
                            <td className="tabular-nums px-4 py-3.5 text-right font-bold text-[#1A73E8]">
                              {row.total_points.toLocaleString()}
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </M3eTabPanel>

        {/* Panel 4: Ambassador Directory (+ Directory Clip Encouragement, Non-Honey) */}
        <M3eTabPanel slot="panel" id="panel-directory">
          <div className="flex flex-col gap-4 pt-4">
            <div className="thai-safe rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] px-3.5 py-2 text-xs text-[#475569]">
              {t.community.directoryNotice}
            </div>

            <search className="w-full">
              <M3eSearchBar
                clearable
                clearLabel={t.community.clearSearch}
                onClear={() => setSearchQuery("")}
                className="w-full"
              >
                <Search
                  slot="leading"
                  className="h-4 w-4 text-[#64748B] stroke-[1.5]"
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
                  className="h-4 w-4 text-[#475569] stroke-[1.5]"
                  aria-hidden="true"
                />
              </M3eSearchBar>
            </search>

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

            {/* Unclaimed Shadow Boost Profiles (Waiting for Friend to Claim) */}
            {unclaimedShadowEntries.length > 0 ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-black/[0.06] bg-[#FAF9F6] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="thai-safe inline-flex items-center gap-2 text-xs font-bold text-[#111315]">
                    <Gift className="h-4 w-4 text-[#B45309] stroke-[2]" aria-hidden="true" />
                    <span>
                      {isTh
                        ? `เพื่อนที่ถูกแอบช่วยดัน รอเข้ามากดรับสิทธิ์ (${unclaimedShadowEntries.length})`
                        : `Unclaimed Friend-Boosted Clips (${unclaimedShadowEntries.length})`}
                    </span>
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {unclaimedShadowEntries.map((sc) => (
                    <Link
                      key={sc.clip_id}
                      href={`/claim/${encodeURIComponent(sc.claim_slug)}`}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-black/[0.06] bg-white p-4 transition-colors hover:border-black/15"
                    >
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          src={null}
                          name={sc.friend_name}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="thai-safe truncate text-sm font-semibold text-[#111315]">
                            {sc.friend_name}
                          </p>
                          <p className="thai-safe truncate text-xs text-[#64748B]">
                            {formatUniversityCompact(sc.friend_university, locale) ||
                              sc.friend_university}
                            {sc.friend_handle ? ` · @${sc.friend_handle}` : ""}
                          </p>
                        </div>
                      </div>
                      <span className="thai-safe inline-flex w-fit items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-[11px] font-semibold text-[#92400E]">
                        <Lock className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                        <span>
                          {isTh
                            ? `มีคนช่วยดันแล้ว ${Math.max(1, sc.buzz_count)} Buzz — รอเจ้าตัวมากดรับสิทธิ์`
                            : `${Math.max(1, sc.buzz_count)} Buzzes waiting — Pending claim`}
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-between text-xs text-[#475569]">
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
                    "--m3e-outlined-card-container-color": "var(--surface-card)",
                    "--m3e-outlined-card-outline-color": "var(--border-hairline)",
                  } as React.CSSProperties
                }
              >
                <div
                  slot="content"
                  className="flex flex-col items-center justify-center gap-2 py-8 text-center"
                >
                  <Search
                    className="h-[18px] w-[18px] text-[#64748B] stroke-[1.5]"
                    aria-hidden="true"
                  />
                  <p className="thai-safe text-base font-semibold text-[#0F172A]">
                    {t.community.emptyDirectoryTitle}
                  </p>
                  <p className="thai-safe text-sm text-[#475569]">
                    {t.community.emptyDirectoryDesc}
                  </p>
                </div>
              </M3eCard>
            ) : (
              <div
                className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3"
                style={{
                  contentVisibility: "auto",
                  containIntrinsicSize: "auto 12rem",
                }}
              >
                {filteredDirectory.map((member) => {
                  const fullUni =
                    formatUniversityDisplay(member.university, locale) ||
                    member.university;
                  const compactUni =
                    formatUniversityCompact(member.university, locale) ||
                    fullUni;
                  const isSelfMember = member.uid === profile.uid;
                  const badges = resolveMemberBadges(member.uid, {
                    totalSupports: member.total_supports_all_time,
                  });

                  return (
                    <div
                      key={member.uid}
                      role="button"
                      tabIndex={0}
                      onClick={() => void handleOpenMemberProfile(member)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          void handleOpenMemberProfile(member);
                        }
                      }}
                      className="group flex h-full cursor-pointer flex-col justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 text-left transition-all hover:border-[#1A73E8]/55 hover:shadow-[0_6px_18px_-10px_rgba(26,115,232,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
                    >
                      <div className="flex flex-col gap-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <UserAvatar
                            src={
                              isSelfMember
                                ? profile.avatar_url || member.avatar_url
                                : member.avatar_url
                            }
                            name={member.nickname}
                            size="lg"
                            highlight={isSelfMember ? "blue" : "none"}
                            frame={resolveFrame(member.uid, member.avatar_frame)}
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="thai-safe truncate text-sm font-bold text-[#0F172A]">
                                {member.nickname}
                              </p>
                              {isSelfMember ? (
                                <span className="shrink-0 rounded-full bg-[#1A73E8] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  {t.community.youBadge}
                                </span>
                              ) : null}
                            </div>
                            <p className="tabular-nums truncate text-xs text-[#64748B]">
                              {member.gsa_id} · {member.total_supports_all_time}{" "}
                              {t.community.allTimeSupportsSuffix}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {compactUni ? (
                            <p
                              title={fullUni}
                              className="thai-safe line-clamp-1 w-fit max-w-full truncate rounded-md bg-[#F1F5F9] px-2 py-1 text-xs font-medium text-[#334155]"
                            >
                              {compactUni}
                            </p>
                          ) : null}
                          {(() => {
                            const fId = resolveFrame(member.uid, member.avatar_frame);
                            if (fId === "none") return null;
                            const fDef = getAvatarFrameDef(fId);
                            return (
                              <span className="thai-safe inline-flex items-center gap-1 rounded-md bg-[#FEF7E0] px-2 py-1 text-[10px] font-semibold text-[#9A4A00]">
                                <Sparkles className="h-2.5 w-2.5 stroke-[2]" aria-hidden="true" />
                                <span>{isTh ? fDef.nameTh : fDef.nameEn}</span>
                              </span>
                            );
                          })()}
                        </div>

                        {badges.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1">
                            {badges.slice(0, 3).map((b) => (
                              <span
                                key={b.id}
                                title={isTh ? b.titleTh : b.titleEn}
                                className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-semibold text-[#334155]"
                              >
                                <AchievementSvgIcon
                                  iconKey={b.iconKey}
                                  unlocked={true}
                                  sizeClass="h-3 w-3"
                                />
                                <span className="thai-safe max-w-[10ch] truncate">
                                  {isTh ? b.titleTh : b.titleEn}
                                </span>
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2.5">
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="min-w-0"
                        >
                          <SocialLinkIconRow
                            links={member.social_links}
                            legacyHandle={member.social_handle}
                          />
                        </div>

                        <span className="thai-safe inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#F0F7FF] px-2.5 py-1.5 text-xs font-semibold text-[#174EA6] transition-colors group-hover:bg-[#E8F0FE]">
                          <Video className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                          <span>
                            {isTh ? "โปรไฟล์ & คลิป" : "Profile & Clips"}
                          </span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </M3eTabPanel>
      </M3eTabs>

      {/* Full Ambassador Profile Modal */}
      {selectedMember ? (() => {
        const modalMember = selectedMember;
        const modalIsSelf = modalMember.uid === profile.uid;
        const modalFullUni =
          formatUniversityDisplay(modalMember.university, locale) ||
          modalMember.university;
        const modalClips = clipsByMember[modalMember.uid] ?? [];
        const modalLoading = loadingClipsUid === modalMember.uid;
        const modalCheered =
          !modalIsSelf &&
          cheerVersion >= 0 &&
          hasCheeredFriendToday(profile.uid, modalMember.uid);
        const modalBadges = resolveMemberBadges(modalMember.uid, {
          totalSupports: modalMember.total_supports_all_time,
        });

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={modalMember.nickname}
            onClick={() => setSelectedMember(null)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#E2E8F0] bg-[#F8FAFC] shadow-2xl sm:rounded-3xl"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] bg-white p-5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <UserAvatar
                    src={
                      modalIsSelf
                        ? profile.avatar_url || modalMember.avatar_url
                        : modalMember.avatar_url
                    }
                    name={modalMember.nickname}
                    size="xl"
                    highlight={modalIsSelf ? "blue" : "gold"}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="thai-safe truncate text-lg font-bold text-[#0F172A]">
                        {modalMember.nickname}
                      </h2>
                      <span className="tabular-nums rounded-md bg-[#E8F0FE] px-2 py-0.5 text-xs font-semibold text-[#174EA6]">
                        {modalMember.gsa_id}
                      </span>
                    </div>
                    {modalFullUni ? (
                      <p className="thai-safe mt-0.5 text-xs font-medium text-[#475569]">
                        {modalFullUni}
                      </p>
                    ) : null}
                    <p className="tabular-nums mt-0.5 text-xs text-[#64748B]">
                      {modalMember.total_supports_all_time}{" "}
                      {t.community.allTimeSupportsSuffix}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    href={`/u/${encodeURIComponent(modalMember.gsa_id || modalMember.uid)}`}
                    className="thai-safe inline-flex min-h-[36px] items-center rounded-full border border-black/10 bg-[#FAF9F6] px-3 text-xs font-semibold text-[#111315] hover:bg-[#F1F5F9]"
                  >
                    {isTh ? "หน้า Portfolio" : "Portfolio"}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSelectedMember(null)}
                    aria-label={isTh ? "ปิดหน้าต่าง" : "Close modal"}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                  >
                    <X className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Modal Body (Scrollable) */}
              <div className="flex flex-col gap-4 overflow-y-auto p-5">
                {/* Social Links + Cheer (+5 Uni Pts) Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
                  <SocialLinkIconRow
                    links={modalMember.social_links}
                    legacyHandle={modalMember.social_handle}
                    showHandleOnSingle
                  />

                  {!modalIsSelf ? (
                    <button
                      type="button"
                      disabled={modalCheered}
                      onClick={() => handleCheerMember(modalMember)}
                      className={`taste-btn thai-safe inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold transition-colors ${
                        modalCheered
                          ? "border border-[#34A853]/35 bg-[#E6F4EA] text-[#137333]"
                          : "bg-[#FBBC04] text-[#451A03] hover:bg-[#F5B400]"
                      }`}
                    >
                      {modalCheered ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                          <span>
                            {isTh
                              ? "ส่งกำลังใจแล้ววันนี้ (+5 แต้ม)"
                              : "Cheered today (+5 Pts)"}
                          </span>
                        </>
                      ) : (
                        <>
                          <Heart className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                          <span>
                            {isTh
                              ? "ส่งกำลังใจ / เชียร์เพื่อน (+5 แต้มมหาลัย)"
                              : "Cheer Ambassador (+5 Uni Pts)"}
                          </span>
                        </>
                      )}
                    </button>
                  ) : null}
                </div>

                {/* Pinned / Showcase Badges */}
                {modalBadges.length > 0 ? (
                  <div className="flex flex-col gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-4">
                    <span className="thai-safe inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                      <Sparkles className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                      <span>
                        {isTh ? "เหรียญเกียรติยศที่โชว์" : "Showcase Badges"}
                      </span>
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {modalBadges.map((b) => (
                        <span
                          key={b.id}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
                        >
                          <AchievementSvgIcon
                            iconKey={b.iconKey}
                            unlocked={true}
                            sizeClass="h-3.5 w-3.5"
                          />
                          <span className="thai-safe">
                            {isTh ? b.titleTh : b.titleEn}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Submitted Clips Section */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h3 className="thai-safe inline-flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
                      <Video className="h-4 w-4 text-[#1A73E8]" aria-hidden="true" />
                      <span>
                        {isTh
                          ? `คลิปที่ส่งเข้าระบบ (${modalClips.length})`
                          : `Submitted Clips (${modalClips.length})`}
                      </span>
                    </h3>
                  </div>

                  {modalLoading ? (
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center text-xs text-[#64748B]">
                      {t.community.loadingClips}
                    </div>
                  ) : modalClips.length === 0 ? (
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center text-xs text-[#64748B]">
                      {t.community.noActiveClips}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                      {modalClips.map((clip) => (
                        <ClipQueueCard
                          key={`modal-${clip.clip_id}`}
                          clip={{
                            ...clip,
                            creator_avatar_url:
                              clip.creator_avatar_url ||
                              (modalIsSelf
                                ? profile.avatar_url || modalMember.avatar_url
                                : modalMember.avatar_url),
                          }}
                          source="DIRECTORY"
                          currentCampaignWeek={campaignWeek}
                          myUniversity={profile.university}
                          dailyCapReached={isDailyCapped}
                          alreadySupported={clip.is_supported_by_me}
                          isOwnClip={modalIsSelf}
                          defaultShowPlayer={true}
                          onConfirmClick={(c, watchSec, src) =>
                            setSelectedDirectoryBuzz({
                              clip: c,
                              watchDurationSec: watchSec,
                              source: src,
                            })
                          }
                          onWatchRequiredHint={() =>
                            showToast(t.hub.watchRequiredHint, "warning")
                          }
                          onDailyCapHint={() =>
                            showToast(t.hub.dailyCapHint, "warning")
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })() : null}

      <KudosDrawer
        clip={selectedDirectoryBuzz?.clip ?? null}
        watchDurationSec={
          selectedDirectoryBuzz?.watchDurationSec ?? MIN_WATCH_DURATION_SEC
        }
        source={selectedDirectoryBuzz?.source ?? "DIRECTORY"}
        onClose={() => setSelectedDirectoryBuzz(null)}
        onConfirmed={handleDirectoryBuzzConfirmed}
      />

      <OwnerLeaderboardModal
        open={ownerModalOpen}
        onClose={() => setOwnerModalOpen(false)}
        isOwnerAdmin={isOwnerAdmin}
        leaderboards={liveLeaderboards}
        directory={directory}
        hallOfFame={hallOfFame}
        initialTab={ownerModalTab}
        initialEditHof={ownerEditHof}
        onLeaderboardsUpdated={(next) => {
          setLiveLeaderboards(next);
          setHallOfFame(next.weeklyHallOfFame);
        }}
        onHallOfFameUpdated={setHallOfFame}
        onRefreshAppData={refreshAppData}
      />
    </div>
  );
}
