"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "@yusufceng1z/ding-react";
import { M3eCard } from "@m3e/react/card";
import { M3eButton } from "@m3e/react/button";
import { M3eDialog } from "@m3e/react/dialog";
import { M3eFilterChip, M3eFilterChipSet } from "@m3e/react/chips";
import styles from "./CommunityClient.module.css";
import { M3eList, M3eListItem } from "@m3e/react/list";
import { M3eSearchBar } from "@m3e/react/search";
import { M3eTab, M3eTabPanel, M3eTabs } from "@m3e/react/tabs";
import { ActionLoadingIndicator } from "@/components/shared/ActionLoadingIndicator";
import type { M3eFilterChipSetElement } from "@m3e/web/chips";
import {
  Award,
  ArrowDown,
  ArrowUpRight,
  ArrowUp,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Crown,
  Flame,
  Gift,
  Heart,
  HeartHandshake,
  Lock,
  MapPin,
  Medal,
  Radar,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  TreePine,
  Users,
  Video,
  X,
} from "lucide-react";
import { fetchDirectoryClipsAction } from "@/app/actions";
import { ClipQueueCard } from "@/components/hub/ClipQueueCard";
import {
  KudosPage,
  type ConfirmBuzzSuccessPayload,
} from "@/components/hub/KudosPage";
import { useLocale } from "@/components/i18n/LocaleContext";
import {
  BuzzBoltIcon,
  HoneyIcon,
  SocialLinkIconRow,
} from "@/components/icons/PlatformIcons";
import { ThailandTerritoryMap } from "@/components/map/ThailandTerritoryMap";
import { AchievementSvgIcon } from "@/components/profile/AchievementsShowcase";
import { RivalAlertStrip } from "@/components/shared/RivalAlertStrip";
import { SquadReferralButton } from "@/components/shared/SquadReferralButton";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  computePublicShowcaseBadges,
  getAchievementById,
  type AchievementDefinition,
} from "@/lib/achievements";
import {
  getBangkokWeekCountdown,
} from "@/lib/buzz";
import { computeRivalAlert } from "@/lib/shadow-codec";
import { sanitizeAvatarFrameId, type AvatarFrameId } from "@/lib/avatar-frames";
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
}

type RankShiftSection = "uniWeekly" | "bossWeekly" | "uniSeason";

function RankShiftBadge({
  delta,
  visible,
  locale,
}: {
  delta: number | undefined;
  visible: boolean;
  locale: "th" | "en";
}) {
  if (!visible || !delta) return null;
  const movedUp = delta > 0;
  return (
    <span
      className={`tabular-nums inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
        movedUp
          ? "bg-secondary-container text-on-secondary-container"
          : "bg-error-container text-error"
      }`}
      aria-label={
        locale === "th"
          ? `อันดับ${movedUp ? "ขึ้น" : "ลง"} ${Math.abs(delta)} อันดับ`
          : `Moved ${movedUp ? "up" : "down"} ${Math.abs(delta)} rank${Math.abs(delta) === 1 ? "" : "s"}`
      }
    >
      {movedUp ? (
        <ArrowUp className="h-3 w-3" aria-hidden="true" />
      ) : (
        <ArrowDown className="h-3 w-3" aria-hidden="true" />
      )}
      {movedUp ? "+" : ""}{delta}
    </span>
  );
}

export function CommunityClient({
  leaderboards,
  directory,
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

  const [searchQuery, setSearchQuery] = useState("");
  const [showFullStandings, setShowFullStandings] = useState(false);
  const [selectedUniversity, setSelectedUniversity] = useState<string>("ALL");

  // Local Hall of Fame state (supports immediate update after admin backfill)
  const [hallOfFame, setHallOfFame] = useState<HallOfFameEntry[]>(
    leaderboards.weeklyHallOfFame,
  );
  const [showBackfillForm, setShowBackfillForm] = useState(false);
  const [backfillWeek, setBackfillWeek] = useState("1");
  const [backfillBossGsa, setBackfillBossGsa] = useState("");
  const [backfillBossName, setBackfillBossName] = useState("");
  const [backfillBossUni, setBackfillBossUni] = useState("");
  const [backfillBossHoney, setBackfillBossHoney] = useState("20");
  const [backfillTopUni, setBackfillTopUni] = useState("");
  const [backfillTopUniPts, setBackfillTopUniPts] = useState("500");
  const [backfillSecret, setBackfillSecret] = useState("");
  const [isSavingHof, setIsSavingHof] = useState(false);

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
    watchSessionId: string;
    source: SupportSource;
  } | null>(null);
  const [myPinnedBadgeIds, setMyPinnedBadgeIds] = useState<string[]>([]);
  const [cheerVersion, setCheerVersion] = useState(0);
  const [cheeredTodayUids, setCheeredTodayUids] = useState<Set<string>>(
    () => new Set(),
  );
  const [cheerAllPending, setCheerAllPending] = useState(false);
  const [visibleRankSections, setVisibleRankSections] = useState<
    Partial<Record<RankShiftSection, boolean>>
  >({});
  const rankShiftTimers = useRef<Partial<Record<RankShiftSection, number>>>({});

  const rankDeltasBySection: Record<RankShiftSection, Record<string, number>> = {
    uniWeekly: leaderboards.liveWeeklyArena.recentUniDeltas ?? {},
    bossWeekly: leaderboards.liveWeeklyArena.recentBossDeltas ?? {},
    uniSeason: leaderboards.recentSeasonDeltas ?? {},
  };

  useEffect(
    () => () => {
      Object.values(rankShiftTimers.current).forEach((timer) => {
        if (timer) window.clearTimeout(timer);
      });
    },
    [],
  );

  const revealRankShifts = (section: RankShiftSection) => {
    const currentTimer = rankShiftTimers.current[section];
    if (currentTimer) window.clearTimeout(currentTimer);
    setVisibleRankSections((current) => ({ ...current, [section]: true }));
    rankShiftTimers.current[section] = window.setTimeout(() => {
      setVisibleRankSections((current) => ({ ...current, [section]: false }));
      delete rankShiftTimers.current[section];
    }, 5000);
  };

  const renderRankShiftPeek = (
    section: RankShiftSection,
    extraClassName = "",
  ) => {
    const hasShifts = Object.values(rankDeltasBySection[section]).some(Boolean);
    if (!hasShifts) {
      return (
        <span
          className={`thai-safe inline-flex h-11 items-center justify-center whitespace-nowrap rounded-full bg-surface-container px-3.5 text-xs font-medium text-on-surface-variant ${extraClassName}`}
        >
          {isTh ? "อันดับคงที่" : "No shifts"}
        </span>
      );
    }
    return (
      <button
        type="button"
        onClick={() => revealRankShifts(section)}
        aria-label={
          isTh
            ? "แตะเพื่อดูอันดับที่เปลี่ยนใน 5 วินาที"
            : "Reveal recent rank changes for 5 seconds"
        }
        className={`m3e-morph-pill thai-safe inline-flex h-11 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          visibleRankSections[section]
            ? "bg-secondary-container text-on-secondary-container"
            : "bg-surface-container text-on-surface hover:bg-surface-container-high"
        } ${extraClassName}`}
      >
        <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">
          {visibleRankSections[section] ? (
            isTh ? "กำลังแสดง" : "Showing"
          ) : isTh ? (
            <>
              อันดับขยับ<span className="hidden sm:inline"> · 5 วิ</span>
            </>
          ) : (
            <>
              Shifts<span className="hidden sm:inline"> · 5s</span>
            </>
          )}
        </span>
      </button>
    );
  };

  useEffect(() => {
    setMyPinnedBadgeIds(profile.pinned_badge_ids ?? []);
  }, [profile.uid, profile.pinned_badge_ids]);

  useEffect(() => {
    setCheeredTodayUids(new Set(profile.cheered_today_uids ?? []));
  }, [profile.uid, profile.cheered_today_uids]);

  const countdown = useMemo(() => getBangkokWeekCountdown(), []);
  const isDailyCapped = false;

  const { topBosses, topUniversities: serverTopUniversities } =
    leaderboards.liveWeeklyArena;
  const topUniversities = serverTopUniversities;
  const rivalAlert = useMemo(
    () => computeRivalAlert(topUniversities, profile.university),
    [topUniversities, profile.university],
  );
  const unclaimedShadowEntries = useMemo(
    () => shadowClips.filter((c) => !c.claimed_by_uid),
    [shadowClips],
  );
  const seasonGrandRanking = leaderboards.seasonGrandRanking;
  const campaignWeek = leaderboards.currentCampaignWeek;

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

  const directoryFrameByUid = useMemo(() => {
    const map = new Map<string, AvatarFrameId>();
    for (const m of directory) {
      if (m.uid && m.avatar_frame) {
        map.set(m.uid, sanitizeAvatarFrameId(m.avatar_frame));
      }
    }
    if (profile.uid) {
      map.set(profile.uid, equippedFrame);
    }
    return map;
  }, [directory, profile.uid, equippedFrame]);

  const resolveAvatarFrame = (
    uid: string | null | undefined,
    rawFrame?: string | null,
  ): AvatarFrameId => {
    if (uid && uid === profile.uid) {
      return equippedFrame;
    }
    const direct = sanitizeAvatarFrameId(rawFrame);
    if (direct !== "none") return direct;
    if (uid) return directoryFrameByUid.get(uid) ?? "none";
    return "none";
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

  const handleBackfillSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSavingHof) return;

    setIsSavingHof(true);
    const toastId = toast.loading(
      locale === "th" ? "กำลังบันทึกทำเนียบแชมป์..." : "Saving champion record...",
    );

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (backfillSecret.trim()) {
        headers["x-admin-secret"] = backfillSecret.trim();
      }

      const res = await fetch("/api/admin/hall-of-fame", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "upsert",
          week_number: Number(backfillWeek),
          boss_gsa_id: backfillBossGsa.trim(),
          boss_nickname: backfillBossName.trim(),
          boss_university: backfillBossUni.trim(),
          boss_honey_earned: Number(backfillBossHoney),
          top_university: backfillTopUni.trim(),
          top_university_buzz_more: Number(backfillTopUniPts),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: HallOfFameEntry;
        error?: string;
      };

      if (!res.ok || !json.ok || !json.data) {
        toast.update(toastId, {
          type: "error",
          title: json.error ?? "Failed to save Hall of Fame entry",
          duration: 5500,
        });
        setIsSavingHof(false);
        return;
      }

      const saved = json.data;
      setHallOfFame((prev) =>
        [...prev.filter((h) => h.week_number !== saved.week_number), saved].sort(
          (a, b) => a.week_number - b.week_number,
        ),
      );
      toast.update(toastId, {
        type: "success",
        title: `Week ${saved.week_number} Hall of Fame saved`,
        duration: 4000,
      });
      setBackfillBossGsa("");
      setBackfillBossName("");
      setBackfillBossUni("");
      setBackfillTopUni("");
      refreshAppData();
    } catch {
      toast.update(toastId, {
        type: "error",
        title: "Network error while saving Hall of Fame entry",
        duration: 5000,
      });
    } finally {
      setIsSavingHof(false);
    }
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

  const handleSendCheers = async (targetUids: string[], recipientLabel: string) => {
    if (cheerAllPending) return;
    setCheerAllPending(true);
    try {
      const response = await fetch("/api/cheer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUids }),
      });
      const result = (await response.json()) as {
        ok?: boolean;
        error?: string;
        newlyCheeredCount?: number;
        senderPointsAwarded?: number;
        cheeredTodayUids?: string[];
      };
      if (!response.ok || !result.ok) {
        showToast(result.error ?? (isTh ? "ส่งกำลังใจไม่สำเร็จ" : "Unable to send cheers"), "error");
        return;
      }
      setCheeredTodayUids(new Set(result.cheeredTodayUids ?? []));
      setCheerVersion((version) => version + 1);
      if ((result.senderPointsAwarded ?? 0) > 0) {
        setWallet((prev) => ({
          ...prev,
          weekly_buzz_more: prev.weekly_buzz_more + (result.senderPointsAwarded ?? 0),
          season_buzz_more: prev.season_buzz_more + (result.senderPointsAwarded ?? 0),
        }));
      }
      refreshHabitState();
      await refreshAppData();
      showToast(
        result.newlyCheeredCount
        ? (isTh
              ? `ส่งกำลังใจให้ ${recipientLabel} แล้ว${result.senderPointsAwarded ? ` · +${result.senderPointsAwarded} แต้ม` : ""}`
              : `Cheered ${recipientLabel}${result.senderPointsAwarded ? ` · +${result.senderPointsAwarded} pts` : ""}`)
          : (isTh ? "ส่งกำลังใจให้ทุกคนแล้ววันนี้" : "Everyone has already received your cheer today"),
        "success",
      );
    } catch {
      showToast(isTh ? "เชื่อมต่อไม่สำเร็จ ลองอีกครั้ง" : "Network error. Please try again.", "error");
    } finally {
      setCheerAllPending(false);
    }
  };

  const handleCheerMember = (member: DirectoryMember) => {
    if (member.uid === profile.uid) return;
    if (cheeredTodayUids.has(member.uid)) {
      showToast(
        isTh
          ? `คุณส่งกำลังใจให้ ${member.nickname} ไปแล้ววันนี้`
          : `You already cheered ${member.nickname} today`,
        "info",
      );
      return;
    }
    void handleSendCheers([member.uid], member.nickname);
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
      weekly_buzz_more: result.weekly_buzz_more,
      season_buzz_more: result.season_buzz_more,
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
      ? `+${result.buzz_more_awarded} Buzz More (1.5x Retro)`
      : `+${result.buzz_more_awarded} Buzz More`;
    showToast(`${t.hub.buzzToastDone} · ${bonusLabel}`, "success");
    refreshAppData();
  };

  return (
    <div className={styles.page}>
      <header className={styles.overview}>
        <div className={styles.intro}>
          <h1 className={styles.title}>{t.nav.community}</h1>
          <p className={styles.subtitle}>{t.community.subtitle}</p>
          <div className={styles.shortcuts}>
            <Link href="/map" className={styles.dexLink}>
              <MapPin size={20} aria-hidden="true" />
              <span>{isTh ? "แผนที่ 77 จังหวัด" : "77-Prov Map"}</span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/tree" className={styles.treeLink}>
              <TreePine size={20} aria-hidden="true" />
              <span>Buzz Tree</span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/dex" className={styles.dexLink}>
              <Radar size={20} aria-hidden="true" />
              <span>Mystery Dex</span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className={styles.snapshot}>
          <div className={styles.snapshotLabel}>
            <span>{isTh ? "สัปดาห์ที่" : "Week"} {campaignWeek}</span>
            <BuzzBoltIcon className={styles.snapshotIcon} />
          </div>
          <p className={styles.score}>{wallet.weekly_buzz_more.toLocaleString(locale)}</p>
          <p className={styles.scoreCaption}>{isTh ? "Buzz More ของคุณสัปดาห์นี้" : "Your Buzz More this week"}</p>
        </div>
      </header>

      {leaderboards.territoryMap ? (
        <div id="territory-map" className="scroll-mt-6">
          <ThailandTerritoryMap
            snapshot={leaderboards.territoryMap}
            locale={locale}
            myUniversity={profile.university}
            myEarnedPower={Math.max(
              wallet.weekly_buzz_more,
              wallet.season_buzz_more,
            )}
            initialMyPoured={profile.territory_power_poured ?? 0}
          />
        </div>
      ) : null}

      {/* 3-Tier Leaderboard + Ambassador Directory Tabs */}
      <M3eTabs className={styles.tabs} variant="secondary" stretch>
        <M3eTab selected htmlFor="panel-live">
          <Trophy slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          {locale === "th"
            ? `สัปดาห์ ${campaignWeek}`
            : `Week ${campaignWeek}`}
        </M3eTab>
        <M3eTab
          htmlFor="panel-hall-of-fame"
        >
          <Crown slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          {locale === "th"
            ? "แชมป์เก่า"
            : `Hall of Fame`}
        </M3eTab>
        <M3eTab htmlFor="panel-season">
          <Flame slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          {locale === "th" ? "รวมซีซัน" : "Season War"}
        </M3eTab>
        <M3eTab htmlFor="panel-directory">
          <Users slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          {isTh ? "สมาชิก" : "Members"}
        </M3eTab>

        {/* TIER 1: Week 7 Live Arena (Bosses + Live University Arena) */}
        <M3eTabPanel slot="panel" id="panel-live">
          <div className={styles.livePanel}>
            {/* Section 1B: Live Weekly University Arena — 3-Step Sports Podium | 2 | 1 | 3 | */}
            <section className="flex flex-col gap-4">
              <div className={styles.rivalAlert}>
                <RivalAlertStrip
                  alert={rivalAlert}
                  locale={locale}
                  actionHref="/hub"
                />
              </div>

              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="thai-safe inline-flex items-center gap-2 text-xl font-bold text-on-surface">
                    <Building2 className="h-4 w-4 text-primary stroke-[2]" aria-hidden="true" />
                    <span>
                      {locale === "th"
                        ? `โพเดียมชิงแชมป์มหาลัย · Week ${campaignWeek}`
                        : `Week ${campaignWeek} University Podium`}
                    </span>
                  </h2>
                  <p className="thai-safe text-xs text-muted">
                    {locale === "th"
                      ? "คะแนนมหาวิทยาลัยรวมจากการช่วยเพื่อน ส่งคลิป และแจก Honey"
                      : "Buzzing, submitting clips, and sending Honey earn points for your university."}
                  </p>
                </div>
                <div
                  className={`grid w-full shrink-0 gap-2 ${
                    topUniversities.length > 0
                      ? "grid-cols-3 lg:w-[456px]"
                      : "grid-cols-2 lg:w-[304px]"
                  }`}
                >
                  {renderRankShiftPeek("uniWeekly", "w-full px-2 sm:px-3.5")}
                  {topUniversities.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        const myUni =
                          topUniversities.find((u) => u.is_my_university) ??
                          topUniversities[0];
                        const shortUni =
                          formatUniversityCompact(myUni.university, locale) ||
                          myUni.university;
                        const top10Rows = topUniversities.slice(0, 10).map((u) => ({
                          rank: u.rank,
                          name:
                            formatUniversityCompact(u.university, locale) ||
                            u.university,
                          subtitle:
                            (u.supporter_count ?? 0) > 0
                              ? isTh
                                ? `GSA ${u.gsa_count ?? u.contributor_count} · กองเชียร์ ${u.supporter_count}`
                                : `${u.gsa_count ?? u.contributor_count} GSA · ${u.supporter_count} Fans`
                              : isTh
                                ? `ร่วมพลัง ${u.contributor_count} คน`
                                : `${u.contributor_count} contributors`,
                          score: u.weekly_buzz_more,
                          memberAvatars: (u.top_contributor_avatars ?? [])
                            .slice(0, 3)
                            .map((person) => ({
                              name: person.nickname,
                              avatarUrl: resolveAvatarUrl(
                                person.uid,
                                person.avatar_url,
                              ),
                            })),
                          memberCount: u.contributor_count,
                          isHighlight: u.is_my_university,
                        }));
                        if (myUni.rank > 10) {
                          top10Rows.push({
                            rank: myUni.rank,
                            name: shortUni,
                            subtitle: isTh
                              ? `ร่วมพลัง ${myUni.contributor_count} คน`
                              : `${myUni.contributor_count} contributors`,
                            score: myUni.weekly_buzz_more,
                            memberAvatars: (myUni.top_contributor_avatars ?? [])
                              .slice(0, 3)
                              .map((person) => ({
                                name: person.nickname,
                                avatarUrl: resolveAvatarUrl(
                                  person.uid,
                                  person.avatar_url,
                                ),
                              })),
                            memberCount: myUni.contributor_count,
                            isHighlight: true,
                          });
                        }
                        openStoryModal({
                          kind: "UNIVERSITY",
                          eyebrow: `WEEK ${campaignWeek} UNIVERSITY TOP 10`,
                          headline: isTh
                            ? `ศึกชิงบัลลังก์มหาลัย Top 10`
                            : `Week ${campaignWeek} Campus Top 10`,
                          subline: isTh
                            ? `อันดับ #${myUni.rank} ${shortUni} · ${myUni.weekly_buzz_more.toLocaleString()} PTS`
                            : `#${myUni.rank} ${shortUni} · ${myUni.weekly_buzz_more.toLocaleString()} PTS`,
                          name:
                            profile.nickname ||
                            profile.email.split("@")[0] ||
                            "GSA Ambassador",
                          university: myUni.university,
                          gsaId: profile.gsa_id,
                          avatarUrl: profile.avatar_url,
                          streakCount: habitState.streakCount,
                          leaderboardRows: top10Rows,
                          communityMembersCount: directory.length,
                          communityCampusesCount: topUniversities.length,
                          shareUrl: "gsa-buzz-thailand.vercel.app/map",
                        });
                      }}
                      className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex h-11 w-full min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-bold shadow-xs sm:px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <Share2 className="h-3.5 w-3.5 shrink-0 stroke-[2.1]" aria-hidden="true" />
                      <span className="truncate sm:hidden">{isTh ? "แชร์ Top 10" : "Top 10"}</span>
                      <span className="hidden truncate sm:inline">{isTh ? "แชร์ Top 10 Story" : "Share Top 10"}</span>
                    </button>
                  ) : null}
                  <SquadReferralButton
                    variant="compact"
                    shortLabel
                    className="h-11 w-full min-w-0 px-2 sm:px-3.5"
                  />
                </div>
              </div>

              {/* #1 University Priority Buff Banner */}
              <div className={`${styles.priorityNote} flex flex-wrap items-center justify-between gap-2 rounded-[24px] bg-secondary-container px-4 py-3 text-sm text-on-secondary-container`}>
                <span className="thai-safe inline-flex items-center gap-2 font-semibold">
                  <ShieldCheck className="h-4 w-4 shrink-0 stroke-[2]" aria-hidden="true" />
                  <span>
                    {locale === "th"
                      ? `บัฟพิเศษมหาลัยอันดับ 1 (+Priority): สมาชิกทุกคนของ${topUniversities[0] ? ` ${formatUniversityCompact(topUniversities[0].university, locale) || topUniversities[0].university}` : "มหาลัยอันดับ 1"} จะได้สิทธิ์ดันคลิปขึ้นคิวหน้าสุด`
                      : `#1 University Priority Buff (+Priority): All members of ${topUniversities[0] ? formatUniversityCompact(topUniversities[0].university, locale) || topUniversities[0].university : "the #1 university"} get boosted Focus Queue priority.`}
                  </span>
                </span>
              </div>

              {topUniversities.length === 0 ? (
                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-8 text-center">
                  <p className="thai-safe text-sm font-semibold text-on-surface">
                    {t.community.emptyUniTitle}
                  </p>
                  <p className="thai-safe mt-1 text-xs text-on-surface-variant">
                    {t.community.emptyUniDesc}
                  </p>
                </div>
              ) : (
                <>
                  <ol className={styles.podium} aria-label={isTh ? "มหาวิทยาลัยสามอันดับแรก" : "Top three universities"}>
                    {topUniversities.slice(0, 3).map((uni, index) => {
                      const RankIcon = [Trophy, Medal, Award][index];
                      return (
                        <li key={uni.university} className={styles.rankCard} data-place={index + 1}>
                          <div className={styles.rankHeader}>
                            <span className={styles.rankMarker}>
                              <RankIcon size={18} aria-hidden="true" /> #{uni.rank}
                            </span>
                            <RankShiftBadge
                              delta={rankDeltasBySection.uniWeekly[uni.university]}
                              visible={Boolean(visibleRankSections.uniWeekly)}
                              locale={locale}
                            />
                          </div>
                          <div className={styles.rankBody}>
                            <h3>{formatUniversityCompact(uni.university, locale) || uni.university}</h3>
                            {uni.is_my_university && <span className={styles.myUniversity}>{t.community.myUniBadge}</span>}
                            <strong className={styles.rankPoints}>{uni.weekly_buzz_more.toLocaleString(locale)}</strong>
                            <span>Buzz More</span>
                          </div>
                          <div className={styles.rankPeers}>
                            {uni.top_contributor_avatars?.slice(0, 3).map((person) => (
                              <UserAvatar
                                key={person.uid}
                                src={resolveAvatarUrl(person.uid, person.avatar_url)}
                                name={person.nickname}
                                size="xs"
                                frame={resolveAvatarFrame(person.uid, person.avatar_frame)}
                                seatNumber={person.founding_seat_number}
                              />
                            ))}
                            <span>
                              {(uni.supporter_count ?? 0) > 0
                                ? isTh
                                  ? `GSA ${uni.gsa_count ?? uni.contributor_count} · กองเชียร์ ${uni.supporter_count}`
                                  : `${uni.gsa_count ?? uni.contributor_count} GSA · ${uni.supporter_count} Fans`
                                : `${uni.contributor_count} ${isTh ? "คน" : "peers"}`}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ol>

                  {/* Full University Standings Table */}
                  <button
                    type="button"
                    className={styles.standingsToggle}
                    aria-expanded={showFullStandings}
                    aria-controls="community-weekly-standings"
                    onClick={() => setShowFullStandings((open) => !open)}
                  >
                    {showFullStandings
                      ? (isTh ? "ซ่อนอันดับทั้งหมด" : "Hide full standings")
                      : (isTh ? "ดูอันดับมหาวิทยาลัยทั้งหมด" : "View all university standings")}
                    <ArrowDown size={16} aria-hidden="true" />
                  </button>
                  <div
                    id="community-weekly-standings"
                    className={`${styles.standings} overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest`}
                    data-expanded={showFullStandings}
                  >
                    <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="border-b border-outline-variant bg-surface-container-low text-xs font-semibold text-on-surface-variant">
                        <tr>
                          <th className="px-4 py-3">#</th>
                          <th className="px-4 py-3">
                            {locale === "th" ? "มหาวิทยาลัย" : "University"}
                          </th>
                          <th className="px-4 py-3 text-right">
                            {locale === "th" ? "ผู้ร่วมดัน" : "Contributors"}
                          </th>
                          <th className="px-4 py-3 text-right">Honey</th>
                          <th className="px-4 py-3 text-right">Buzz More</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant">
                        {topUniversities.map((uni) => {
                          const displayName =
                            formatUniversityDisplay(uni.university, locale) ||
                            uni.university;
                          return (
                            <tr
                              key={uni.university}
                              className={
                                uni.is_my_university ? "bg-honey-subtle" : ""
                              }
                            >
                              <td className="tabular-nums px-4 py-3 font-semibold text-on-surface">
                                <span className="inline-flex items-center gap-1.5">
                                  #{uni.rank}
                                  <RankShiftBadge
                                    delta={rankDeltasBySection.uniWeekly[uni.university]}
                                    visible={Boolean(visibleRankSections.uniWeekly)}
                                    locale={locale}
                                  />
                                </span>
                              </td>
                              <td className="thai-safe px-4 py-3 font-semibold text-on-surface">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span>{displayName}</span>
                                  {uni.is_my_university ? (
                                    <span className="rounded-md bg-honey px-1.5 py-0.5 text-[11px] font-semibold text-on-honey-container">
                                      {t.community.myUniBadge}
                                    </span>
                                  ) : null}
                                  {(uni.supporter_count ?? 0) > 0 ? (
                                    <span className="rounded-full bg-secondary-container px-2 py-0.5 text-[10px] font-semibold text-on-secondary-container">
                                      {isTh
                                        ? `GSA ${uni.gsa_count ?? uni.contributor_count} · กองเชียร์ ${uni.supporter_count}`
                                        : `${uni.gsa_count ?? uni.contributor_count} GSA · ${uni.supporter_count} Fans`}
                                    </span>
                                  ) : null}
                                </div>
                              </td>
                              <td className="tabular-nums px-4 py-3 text-right text-on-surface-variant">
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
                                            frame={resolveAvatarFrame(c.uid, c.avatar_frame)}
                                            seatNumber={c.founding_seat_number}
                                            className="ring-2 ring-white"
                                          />
                                        ))}
                                    </span>
                                  ) : null}
                                  <span>{uni.contributor_count}</span>
                                </div>
                              </td>
                              <td className="tabular-nums px-4 py-3 text-right font-medium text-tertiary">
                                {uni.total_honey}
                              </td>
                              <td className="tabular-nums px-4 py-3 text-right font-semibold text-primary">
                                {uni.weekly_buzz_more.toLocaleString()}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    </div>
                  </div>
                </>
              )}
            </section>
            {/* Section 1A: Top 10 Live Weekly Bosses */}
            <section className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="thai-safe inline-flex items-center gap-2 text-xl font-bold text-on-surface">
                    <Crown className="h-4 w-4 text-tertiary stroke-[2]" aria-hidden="true" />
                    <span>Week {campaignWeek} Live Weekly Boss (Top 10)</span>
                  </h2>
                  <p className="thai-safe text-xs text-on-surface-variant">
                    {isTh ? "จัดอันดับตาม Honey ที่ได้รับในสัปดาห์นี้ ก่อนแลก Spotlight" : "Ranked by Honey earned this week, before Spotlight redemptions."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {renderRankShiftPeek("bossWeekly")}
                  {topBosses.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        const selfBoss =
                          topBosses.find((b) => b.is_self) ?? topBosses[0];
                        const top10BossRows = topBosses.slice(0, 10).map((b) => ({
                          rank: b.rank,
                          name: b.nickname,
                          subtitle:
                            formatUniversityCompact(b.university, locale) ||
                            b.university,
                          score: b.weekly_buzz_more,
                          avatarUrl: resolveAvatarUrl(b.uid, b.avatar_url),
                          isHighlight: b.is_self,
                        }));
                        if (selfBoss.rank > 10) {
                          top10BossRows.push({
                            rank: selfBoss.rank,
                            name: selfBoss.nickname,
                            subtitle:
                              formatUniversityCompact(
                                selfBoss.university,
                                locale,
                              ) || selfBoss.university,
                            score: selfBoss.weekly_buzz_more,
                            avatarUrl: resolveAvatarUrl(
                              selfBoss.uid,
                              selfBoss.avatar_url,
                            ),
                            isHighlight: true,
                          });
                        }
                        openStoryModal({
                          kind: "LEADERBOARD",
                          eyebrow: `WEEK ${campaignWeek} LIVE BOSS TOP 10`,
                          headline: isTh
                            ? `ทำเนียบตัวตึง Top 10 ประจำสัปดาห์`
                            : `Week ${campaignWeek} Live Boss Top 10`,
                          subline: isTh
                            ? `อันดับ #${selfBoss.rank} ${selfBoss.nickname} · ${selfBoss.weekly_buzz_more.toLocaleString()} PTS`
                            : `#${selfBoss.rank} ${selfBoss.nickname} · ${selfBoss.weekly_buzz_more.toLocaleString()} PTS`,
                          name:
                            profile.nickname ||
                            profile.email.split("@")[0] ||
                            "GSA Ambassador",
                          university: profile.university || "GSA Thailand",
                          gsaId: profile.gsa_id,
                          avatarUrl: profile.avatar_url,
                          streakCount: habitState.streakCount,
                          leaderboardRows: top10BossRows,
                          communityMembersCount: directory.length,
                          communityCampusesCount: topUniversities.length,
                          shareUrl: "gsa-buzz-thailand.vercel.app/map",
                        });
                      }}
                      className="m3e-morph-pill thai-safe inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-3 text-xs font-semibold text-on-surface hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <Share2 className="h-3.5 w-3.5 shrink-0 stroke-[2]" aria-hidden="true" />
                      <span>{isTh ? "แชร์ Top 10" : "Share Top 10"}</span>
                    </button>
                  ) : null}
                  <span className="tabular-nums rounded-lg bg-surface-container px-2.5 py-1 text-xs font-medium text-on-surface-variant">
                    {t.ticketBar.endsIn}{" "}
                    {locale === "th" ? countdown.formattedTh : countdown.formatted}
                  </span>
                </div>
              </div>

              {topBosses.length === 0 ? (
                <M3eCard
                  variant="outlined"
                  className="w-full"
                  style={
                    {
                      "--m3e-outlined-card-container-color":
                        "var(--md-sys-color-surface-container-lowest)",
                      "--m3e-outlined-card-outline-color":
                        "var(--md-sys-color-outline-variant)",
                    } as React.CSSProperties
                  }
                >
                  <div
                    slot="content"
                    className="flex flex-col items-center justify-center gap-2 py-8 text-center"
                  >
                    <Trophy className="h-5 w-5 text-tertiary" aria-hidden="true" />
                    <p className="thai-safe text-base font-semibold text-on-surface">
                      {t.community.emptyLeaderboardTitle}
                    </p>
                    <p className="thai-safe max-w-md text-sm text-on-surface-variant">
                      {t.community.emptyLeaderboardDesc}
                    </p>
                  </div>
                </M3eCard>
              ) : (
                <>
                  {/* Top 3 Boss Podium */}
                  <div className={styles.podium}>
                    {topThreeBosses.map((entry) => {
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

                      return (
                        <article
                          key={entry.uid}
                          className={`${styles.rankCard} ${styles.bossCard}`}
                          data-place={entry.rank}
                        >
                          <div className={styles.bossRank}>
                            <span
                              className={styles.rankMarker}
                            >
                              {entry.rank === 1 ? (
                                <Crown className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                              ) : null}
                              <span>
                                {t.community.rankLabel}
                                {entry.rank}
                              </span>
                            </span>
                            <RankShiftBadge
                              delta={rankDeltasBySection.bossWeekly[entry.uid]}
                              visible={Boolean(visibleRankSections.bossWeekly)}
                              locale={locale}
                            />
                            {entry.is_self ? (
                              <span className="rounded-md bg-primary px-2 py-1 text-xs font-medium text-white">
                                {t.community.youBadge}
                              </span>
                            ) : null}
                          </div>

                          <div className={styles.bossIdentity}>
                            <UserAvatar
                              src={resolveAvatarUrl(entry.uid, entry.avatar_url)}
                              name={entry.nickname}
                              size="lg"
                              frame={resolveAvatarFrame(entry.uid, entry.avatar_frame)}
                              seatNumber={entry.founding_seat_number}
                              highlight={entry.rank === 1 ? "gold" : entry.is_self ? "blue" : "none"}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                {matchedDirMember ? (
                                  <button
                                    type="button"
                                    className={styles.memberLink}
                                    onClick={() => void handleOpenMemberProfile(matchedDirMember)}
                                  >
                                    {entry.nickname}
                                  </button>
                                ) : (
                                  <p className="thai-safe text-base font-bold">{entry.nickname}</p>
                                )}
                                {(() => {
                                  const streak = entry.is_self
                                    ? habitState.streakCount
                                    : (entry.streak_count ?? 0);
                                  return streak > 0 ? (
                                    <span className="tabular-nums inline-flex shrink-0 items-center gap-0.5 rounded-md bg-error-container px-1.5 py-0.5 text-[10px] font-semibold text-error">
                                      <Flame className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                                      <span>{streak}</span>
                                    </span>
                                  ) : null;
                                })()}
                              </div>
                              <p className="tabular-nums truncate text-xs opacity-80">
                                {entry.gsa_id}
                                {compactUni ? ` · ${compactUni}` : ""}
                              </p>
                            </div>
                          </div>

                          {badges.length > 0 ? (
                            <div className={styles.bossBadges}>
                              {badges.map((b) => (
                                <span
                                  key={b.id}
                                  title={isTh ? b.titleTh : b.titleEn}
                                  className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-surface-container-lowest/80 px-2 py-0.5 text-[10px] font-semibold text-on-surface"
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

                          <div className={styles.bossSocial}>
                            <SocialLinkIconRow
                              links={entry.social_links}
                              legacyHandle={entry.social_handle}
                            />
                          </div>

                          <div className={styles.bossStats}>
                            <span className="tabular-nums inline-flex items-center gap-1.5 font-semibold">
                              <HoneyIcon className="h-3.5 w-3.5" />
                              <span>
                                {entry.weekly_honey_earned} {t.community.honeyUnit}
                              </span>
                            </span>
                            <span className="tabular-nums inline-flex items-center gap-1 font-semibold">
                              <BuzzBoltIcon className="h-3.5 w-3.5" />
                              <span>{entry.weekly_buzz_more} Buzz More</span>
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* Ranks #4 - #10 */}
                  {ranksFourToTenBosses.length > 0 ? (
                    <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-2">
                      <div className="px-3 py-2 text-xs font-medium text-muted">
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
                                        "var(--md-sys-color-primary-container)",
                                    } as React.CSSProperties)
                                  : ({
                                      "--m3e-segmented-list-item-container-color":
                                        "var(--md-sys-color-surface-container-lowest)",
                                    } as React.CSSProperties)
                              }
                            >
                              <div
                                slot="leading"
                                className="flex items-center gap-3"
                              >
                                <span className="tabular-nums w-8 shrink-0 whitespace-nowrap text-center text-sm font-semibold text-on-surface-variant">
                                  #{entry.rank}
                                </span>
                                <RankShiftBadge
                                  delta={rankDeltasBySection.bossWeekly[entry.uid]}
                                  visible={Boolean(visibleRankSections.bossWeekly)}
                                  locale={locale}
                                />
                                <UserAvatar
                                  src={resolveAvatarUrl(entry.uid, entry.avatar_url)}
                                  name={entry.nickname}
                                  size="md"
                                  frame={resolveAvatarFrame(entry.uid, entry.avatar_frame)}
                                  seatNumber={entry.founding_seat_number}
                                  highlight={entry.is_self ? "blue" : "none"}
                                />
                              </div>

                              <span className="thai-safe inline-flex flex-wrap items-center gap-1.5 font-semibold text-on-surface">
                                <span>
                                  {entry.nickname}
                                  {entry.is_self ? ` (${t.community.youBadge})` : ""}
                                </span>
                                {rowStreak > 0 ? (
                                  <span className="tabular-nums inline-flex items-center gap-0.5 rounded-md bg-error-container px-1.5 py-0.5 text-[10px] font-semibold text-error">
                                    <Flame className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                                    <span>{rowStreak}</span>
                                  </span>
                                ) : null}
                                {badges.slice(0, 2).map((b) => (
                                  <span
                                    key={b.id}
                                    title={isTh ? b.titleTh : b.titleEn}
                                    className="inline-flex items-center gap-0.5 rounded-full bg-surface-container px-1.5 py-0.5 text-[10px] font-medium text-on-surface-variant"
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
                                <span className="tabular-nums inline-flex items-center gap-1 rounded-lg bg-honey-container px-2.5 py-1 text-xs font-semibold text-tertiary">
                                  <HoneyIcon className="h-3 w-3" />
                                  <span>{entry.weekly_honey_earned}</span>
                                </span>
                                <span className="tabular-nums inline-flex items-center gap-1 rounded-lg bg-primary-container px-2.5 py-1 text-xs font-semibold text-primary">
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
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary-container p-4 text-on-primary-container">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="tabular-nums rounded-lg bg-surface-container-lowest px-3 py-1 text-sm font-semibold">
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
                        <span className="tabular-nums inline-flex items-center gap-1 rounded-lg bg-surface-container-lowest px-2.5 py-1">
                          <HoneyIcon className="h-3.5 w-3.5" />
                          <span>{selfOutsideTopTen.weekly_honey_earned}</span>
                        </span>
                        <span className="tabular-nums inline-flex items-center gap-1 rounded-lg bg-surface-container-lowest px-2.5 py-1">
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
          <div className="flex flex-col gap-5 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="thai-safe inline-flex items-center gap-2 text-base font-bold text-on-surface">
                  <Trophy className="h-4 w-4 text-tertiary stroke-[2]" aria-hidden="true" />
                  <span>
                    Weekly Hall of Fame (Weeks 1–{Math.max(6, campaignWeek - 1)})
                  </span>
                </h2>
                <p className="thai-safe text-xs text-on-surface-variant">
                  {locale === "th"
                    ? "ทำเนียบแชมป์รายสัปดาห์ที่ล็อกผลถาวรทุกวันอาทิตย์ 23:59 น. (UTC+7)"
                    : "Permanently locked weekly champions snapshotted every Sunday 23:59 UTC+7."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowBackfillForm((prev) => !prev)}
                className="thai-safe inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-outline bg-surface-container-lowest px-3 py-1.5 text-xs font-semibold text-on-surface hover:bg-surface-container-low"
              >
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  {showBackfillForm
                    ? locale === "th"
                      ? "ซ่อนฟอร์มแอดมิน"
                      : "Hide Admin Form"
                    : locale === "th"
                      ? "บันทึกแชมป์ย้อนหลัง (Admin)"
                      : "Backfill W1–W6 (Admin)"}
                </span>
              </button>
            </div>

            {showBackfillForm ? (
              <form
                onSubmit={(e) => void handleBackfillSubmit(e)}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-primary/30 bg-surface-container-low p-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                <div className="sm:col-span-2 lg:col-span-3">
                  <p className="thai-safe text-xs font-semibold text-primary">
                    {locale === "th"
                      ? "กรอกข้อมูลแชมป์เก่า (W1–W6) เข้าตาราง weekly_hall_of_fame (ต้องมี ADMIN_API_SECRET หรือรหัส GSA ที่อยู่ใน ADMIN_GSA_IDS)"
                      : "Upsert a past weekly champion into weekly_hall_of_fame (requires ADMIN_API_SECRET or ADMIN_GSA_IDS allowlist)."}
                  </p>
                </div>

                <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
                  <span>Week #</span>
                  <input
                    type="number"
                    min={1}
                    max={52}
                    required
                    value={backfillWeek}
                    onChange={(e) => setBackfillWeek(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-sm text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
                  <span>Boss Nickname *</span>
                  <input
                    type="text"
                    required
                    value={backfillBossName}
                    onChange={(e) => setBackfillBossName(e.target.value)}
                    placeholder="e.g. อาร์ม"
                    className="min-h-[42px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-sm text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
                  <span>Boss GSA ID (optional)</span>
                  <input
                    type="text"
                    value={backfillBossGsa}
                    onChange={(e) => setBackfillBossGsa(e.target.value)}
                    placeholder="GSATHB2134"
                    className="min-h-[42px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-sm text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
                  <span>Boss Honey Earned *</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={backfillBossHoney}
                    onChange={(e) => setBackfillBossHoney(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-sm text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
                  <span>Top University *</span>
                  <input
                    type="text"
                    required
                    value={backfillTopUni}
                    onChange={(e) => setBackfillTopUni(e.target.value)}
                    placeholder="Chulalongkorn University"
                    className="min-h-[42px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-sm text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
                  <span>Top University Buzz More *</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={backfillTopUniPts}
                    onChange={(e) => setBackfillTopUniPts(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-sm text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
                  <span>Boss University (optional)</span>
                  <input
                    type="text"
                    value={backfillBossUni}
                    onChange={(e) => setBackfillBossUni(e.target.value)}
                    placeholder="SUT"
                    className="min-h-[42px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-sm text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
                  <span>Admin Secret (if not allowlisted)</span>
                  <input
                    type="password"
                    value={backfillSecret}
                    onChange={(e) => setBackfillSecret(e.target.value)}
                    placeholder="x-admin-secret"
                    className="min-h-[42px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-sm text-on-surface"
                  />
                </label>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={isSavingHof}
                    className="min-h-[42px] w-full rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                  >
                    {isSavingHof
                      ? "Saving..."
                      : locale === "th"
                        ? "บันทึกแชมป์สัปดาห์นี้"
                        : "Save Champion"}
                  </button>
                </div>
              </form>
            ) : null}

            {hallOfFame.length === 0 ? (
              <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-10 text-center">
                <Award className="mx-auto h-6 w-6 text-tertiary" aria-hidden="true" />
                <p className="thai-safe mt-2 text-base font-semibold text-on-surface">
                  {locale === "th"
                    ? "ยังไม่มีข้อมูลแชมป์ย้อนหลัง (W1–W6)"
                    : "No Weekly Hall of Fame records yet"}
                </p>
                <p className="thai-safe mx-auto mt-1 max-w-md text-xs text-on-surface-variant">
                  {locale === "th"
                    ? "ใช้ปุ่ม 'บันทึกแชมป์ย้อนหลัง (Admin)' ด้านบน หรือรันสคริปต์ scripts/seed-hall-of-fame.mjs เพื่อเพิ่มรายชื่อแชมป์ W1–W6"
                    : "Use the Admin backfill form above or run scripts/seed-hall-of-fame.mjs to populate Weeks 1–6 champions."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-outline-variant bg-surface-container-lowest">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-outline-variant bg-surface-container-low text-xs font-semibold text-on-surface-variant">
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
                  <tbody className="divide-y divide-outline-variant">
                    {hallOfFame.map((row) => {
                      const uniDisplay =
                        formatUniversityDisplay(row.top_university, locale) ||
                        row.top_university;
                      return (
                        <tr key={row.week_number}>
                          <td className="tabular-nums px-4 py-3 font-semibold text-tertiary">
                            Week {row.week_number}
                          </td>
                          <td className="px-4 py-3">
                            <p className="thai-safe font-semibold text-on-surface">
                              {row.boss_nickname}
                            </p>
                            {row.boss_gsa_id || row.boss_university ? (
                              <p className="tabular-nums text-xs text-muted">
                                {[row.boss_gsa_id, row.boss_university]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            ) : null}
                          </td>
                          <td className="tabular-nums px-4 py-3 text-right font-semibold text-tertiary">
                            {row.boss_honey_earned.toLocaleString()}
                          </td>
                          <td className="thai-safe px-4 py-3 font-semibold text-on-surface">
                            {uniDisplay}
                          </td>
                          <td className="tabular-nums px-4 py-3 text-right font-semibold text-primary">
                            {row.top_university_buzz_more.toLocaleString()}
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
          <div className="flex flex-col gap-5 pt-6">
            <div className="flex items-center gap-2 rounded-xl border border-primary/25 bg-primary-container px-4 py-3 text-xs font-medium text-on-primary-container">
              <Flame className="h-4 w-4 shrink-0 stroke-[2]" aria-hidden="true" />
              <span>
                {locale === "th"
                  ? `Season Grand University War (สะสมตั้งแต่ Week 1 ถึง Week ${campaignWeek}) — รวมคะแนน season_buzz_more ของสมาชิกทุกสถาบัน`
                  : `Cumulative Season University War (Week 1 to Week ${campaignWeek}) — aggregated season_buzz_more points across all members.`}
              </span>
            </div>

            {seasonGrandRanking.length === 0 ? (
              <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-10 text-center">
                <Building2 className="mx-auto h-6 w-6 text-primary" aria-hidden="true" />
                <p className="thai-safe mt-2 text-base font-semibold text-on-surface">
                  {t.community.emptyUniTitle}
                </p>
                <p className="thai-safe mt-1 text-xs text-on-surface-variant">
                  {t.community.emptyUniDesc}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest">
                <div className="flex justify-end px-3 pt-3">
                  {renderRankShiftPeek("uniSeason")}
                </div>
                <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-outline-variant bg-surface-container-low text-xs font-semibold text-on-surface-variant">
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
                  <tbody className="divide-y divide-outline-variant">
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
                                ? "bg-honey-container/65 hover:bg-honey-container"
                                : "hover:bg-surface-container-low"
                            }`}
                          >
                            <td className="tabular-nums px-4 py-3.5 font-semibold text-on-surface">
                              <span
                                className={`inline-flex h-7 min-w-[28px] items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold ${
                                  row.rank === 1
                                    ? "bg-honey text-on-honey-container"
                                    : row.rank <= 3
                                      ? "bg-primary-container text-on-primary-container"
                                      : "bg-surface-container text-on-surface-variant"
                                }`}
                              >
                                {row.rank === 1 ? (
                                  <Crown className="h-3 w-3 stroke-[2.2]" aria-hidden="true" />
                                ) : null}
                                <span>#{row.rank}</span>
                              </span>
                              <RankShiftBadge
                                delta={rankDeltasBySection.uniSeason[row.university]}
                                visible={Boolean(visibleRankSections.uniSeason)}
                                locale={locale}
                              />
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex flex-col gap-1.5">
                                <span className="thai-safe font-semibold text-on-surface">
                                  {displayName}
                                  {row.is_my_university ? (
                                    <span className="ml-2 rounded-md bg-honey px-1.5 py-0.5 text-[11px] font-semibold text-on-honey-container">
                                      {t.community.myUniBadge}
                                    </span>
                                  ) : null}
                                </span>
                                <div className="h-1.5 w-full max-w-[220px] overflow-hidden rounded-full bg-surface-container">
                                  <div
                                    className={`h-full rounded-full ${
                                      row.rank === 1
                                        ? "bg-honey"
                                        : "bg-primary"
                                    }`}
                                    style={{ width: `${barPct}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                            <td className="tabular-nums px-4 py-3.5 text-right text-on-surface-variant">
                              {row.member_count}
                            </td>
                            <td className="tabular-nums px-4 py-3.5 text-right text-on-surface-variant">
                              {row.avg_points_per_member.toFixed(1)}
                            </td>
                            <td className="tabular-nums px-4 py-3.5 text-right font-semibold text-primary">
                              {row.total_points.toLocaleString()}
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
                </div>
              </div>
            )}
          </div>
        </M3eTabPanel>

        {/* Panel 4: Ambassador Directory (+ Directory Clip Encouragement, Non-Honey) */}
        <M3eTabPanel slot="panel" id="panel-directory">
          <div className="flex flex-col gap-5 pt-6">
            <div className="thai-safe rounded-xl border border-outline-variant bg-surface-container px-3.5 py-2 text-xs text-on-surface-variant">
              {t.community.directoryNotice}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary-container/45 p-4">
              <div className="flex min-w-0 items-start gap-3">
                <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="thai-safe text-sm font-semibold text-on-surface">
                    {isTh ? "ส่งกำลังใจให้ชุมชนในครั้งเดียว" : "Cheer the community in one tap"}
                  </p>
                  <p className="thai-safe mt-0.5 text-xs text-on-surface-variant">
                    {isTh
                      ? "ส่งได้วันละครั้งต่อคน · ได้สูงสุด +25 แต้มต่อวัน และเพื่อนที่ได้รับจะได้แต้มกำลังใจ"
                      : "Once per person each day · earn up to +25 points daily, while recipients earn cheer points."}
                  </p>
                </div>
              </div>
              <M3eButton
                variant="filled"
                className="min-h-[48px] shrink-0"
                disabled={cheerAllPending || directory.every((member) => member.uid === profile.uid || cheeredTodayUids.has(member.uid))}
                onClick={() => {
                  const targets = directory
                    .filter((member) => member.uid !== profile.uid && !cheeredTodayUids.has(member.uid))
                    .map((member) => member.uid);
                  void handleSendCheers(
                    targets,
                    isTh ? `${targets.length} คนในชุมชน` : `${targets.length} community members`,
                  );
                }}
              >
                <Heart slot="icon" className="h-4 w-4 fill-current" aria-hidden="true" />
                {cheerAllPending
                  ? (isTh ? "กำลังส่ง…" : "Sending…")
                  : directory.every((member) => member.uid === profile.uid || cheeredTodayUids.has(member.uid))
                    ? (isTh ? "ส่งครบแล้ววันนี้" : "All cheered today")
                    : (isTh ? "Cheer All" : "Cheer All")}
              </M3eButton>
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
                  className="h-4 w-4 text-muted stroke-[1.5]"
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
                  className="h-4 w-4 text-on-surface-variant stroke-[1.5]"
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

            <div className="flex items-center justify-between text-xs text-on-surface-variant">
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
                  className="min-h-[36px] rounded-lg px-2 font-medium text-primary hover:bg-primary-container"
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
                    "--m3e-outlined-card-container-color":
                      "var(--md-sys-color-surface-container-lowest)",
                    "--m3e-outlined-card-outline-color":
                      "var(--md-sys-color-outline-variant)",
                  } as React.CSSProperties
                }
              >
                <div
                  slot="content"
                  className="flex flex-col items-center justify-center gap-2 py-8 text-center"
                >
                  <Search
                    className="h-[18px] w-[18px] text-muted stroke-[1.5]"
                    aria-hidden="true"
                  />
                  <p className="thai-safe text-base font-semibold text-on-surface">
                    {t.community.emptyDirectoryTitle}
                  </p>
                  <p className="thai-safe text-sm text-on-surface-variant">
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
                      className="group flex h-full cursor-pointer flex-col justify-between gap-3 rounded-[24px] bg-surface-container-lowest p-4 text-left transition-colors hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
                            frame={resolveAvatarFrame(member.uid, member.avatar_frame)}
                            seatNumber={member.founding_seat_number}
                            highlight={isSelfMember ? "blue" : "none"}
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="thai-safe truncate text-sm font-semibold text-on-surface">
                                {member.nickname}
                              </p>
                              {isSelfMember ? (
                                <span className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-on-primary">
                                  {t.community.youBadge}
                                </span>
                              ) : null}
                            </div>
                            <p className="tabular-nums truncate text-xs text-muted">
                              {member.gsa_id} · {member.total_supports_all_time}{" "}
                              {t.community.allTimeSupportsSuffix}
                            </p>
                          </div>
                        </div>

                        {compactUni ? (
                          <p
                            title={fullUni}
                            className="thai-safe line-clamp-1 w-fit max-w-full truncate rounded-md bg-surface-container px-2 py-1 text-xs font-medium text-on-surface-variant"
                          >
                            {compactUni}
                          </p>
                        ) : null}

                        {badges.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1">
                            {badges.slice(0, 3).map((b) => (
                              <span
                                key={b.id}
                                title={isTh ? b.titleTh : b.titleEn}
                                className="inline-flex items-center gap-1 rounded-full border border-outline-variant bg-surface-container-low px-2 py-0.5 text-[10px] font-semibold text-on-surface-variant"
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

                      <div className="flex items-center justify-between gap-2 border-t border-outline-variant pt-2.5">
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="min-w-0"
                        >
                          <SocialLinkIconRow
                            links={member.social_links}
                            legacyHandle={member.social_handle}
                          />
                        </div>

                        <span className="thai-safe inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary-container px-2.5 py-1.5 text-xs font-semibold text-on-primary-container transition-colors group-hover:bg-primary-container">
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
      <M3eDialog
        open={Boolean(selectedMember)}
        aria-label={selectedMember?.nickname ?? (isTh ? "โปรไฟล์แอมบาสเดอร์" : "Ambassador profile")}
        className="community-member-dialog"
        onClosed={() => {
          if (selectedMember) setSelectedMember(null);
        }}
      >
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
          cheeredTodayUids.has(modalMember.uid);
        const modalBadges = resolveMemberBadges(modalMember.uid, {
          totalSupports: modalMember.total_supports_all_time,
        });

        return (
          <>
              {/* Modal Header */}
              <div slot="header" className="flex min-w-0 items-start justify-between gap-3 border-b border-outline-variant bg-surface-container-lowest p-5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <UserAvatar
                    src={
                      modalIsSelf
                        ? profile.avatar_url || modalMember.avatar_url
                        : modalMember.avatar_url
                    }
                    name={modalMember.nickname}
                    size="xl"
                    frame={resolveAvatarFrame(modalMember.uid, modalMember.avatar_frame)}
                    seatNumber={modalMember.founding_seat_number}
                    highlight={modalIsSelf ? "blue" : "gold"}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="thai-safe truncate text-lg font-semibold text-on-surface">
                        {modalMember.nickname}
                      </h2>
                      <span className="tabular-nums rounded-md bg-primary-container px-2 py-0.5 text-xs font-semibold text-on-primary-container">
                        {modalMember.gsa_id}
                      </span>
                    </div>
                    {modalFullUni ? (
                      <p className="thai-safe mt-0.5 text-xs font-medium text-on-surface-variant">
                        {modalFullUni}
                      </p>
                    ) : null}
                    <p className="tabular-nums mt-0.5 text-xs text-muted">
                      {modalMember.total_supports_all_time}{" "}
                      {t.community.allTimeSupportsSuffix}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedMember(null)}
                  aria-label={isTh ? "ปิดหน้าต่าง" : "Close modal"}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                >
                  <X className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                </button>
              </div>

              {/* Modal Body (Scrollable) */}
              <div className="flex max-h-[min(74dvh,780px)] flex-col gap-4 overflow-y-auto p-5">
                {/* Social links and peer cheer action */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-3.5">
                  <SocialLinkIconRow
                    links={modalMember.social_links}
                    legacyHandle={modalMember.social_handle}
                    showHandleOnSingle
                  />

                  {!modalIsSelf ? (
                    <button
                      type="button"
                      disabled={modalCheered || cheerAllPending}
                      onClick={() => handleCheerMember(modalMember)}
                      className={`taste-btn thai-safe inline-flex min-h-[48px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
                        modalCheered
                          ? "border border-secondary/35 bg-secondary-container text-on-secondary-container"
                          : "bg-honey text-on-honey-container hover:bg-honey-hover"
                      }`}
                    >
                      {modalCheered ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                          <span>
                            {isTh
                              ? "ส่งกำลังใจแล้ววันนี้"
                              : "Cheered today"}
                          </span>
                        </>
                      ) : (
                        <>
                          <Heart className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                          <span>
                            {isTh
                              ? "ส่งกำลังใจ / เชียร์เพื่อน"
                              : "Cheer Ambassador"}
                          </span>
                        </>
                      )}
                    </button>
                  ) : null}
                </div>

                {/* Pinned / Showcase Badges */}
                {modalBadges.length > 0 ? (
                  <div className="flex flex-col gap-2 rounded-2xl border border-outline-variant bg-surface-container-lowest p-4">
                    <span className="thai-safe inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface">
                      <Sparkles className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                      <span>
                        {isTh ? "เหรียญเกียรติยศที่โชว์" : "Showcase Badges"}
                      </span>
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {modalBadges.map((b) => (
                        <span
                          key={b.id}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-on-surface"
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
                    <h3 className="thai-safe inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface">
                      <Video className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>
                        {isTh
                          ? `คลิปที่ส่งเข้าระบบ (${modalClips.length})`
                          : `Submitted Clips (${modalClips.length})`}
                      </span>
                    </h3>
                  </div>

                  {modalLoading ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex items-center justify-center gap-2 rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 text-center text-xs text-muted"
                    >
                      <ActionLoadingIndicator />
                      {t.community.loadingClips}
                    </div>
                  ) : modalClips.length === 0 ? (
                    <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 text-center text-xs text-muted">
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
                          onConfirmClick={(c, watchSessionId, src) =>
                            setSelectedDirectoryBuzz({
                              clip: c,
                              watchSessionId,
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
          </>
        );
      })() : null}
      </M3eDialog>

      <KudosPage
        clip={selectedDirectoryBuzz?.clip ?? null}
        watchSessionId={selectedDirectoryBuzz?.watchSessionId ?? ""}
        source={selectedDirectoryBuzz?.source ?? "DIRECTORY"}
        onClose={() => setSelectedDirectoryBuzz(null)}
        onConfirmed={handleDirectoryBuzzConfirmed}
      />
    </div>
  );
}
