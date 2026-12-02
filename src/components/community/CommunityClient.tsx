"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { M3eCard } from "@m3e/react/card";
import { M3eFilterChip, M3eFilterChipSet } from "@m3e/react/chips";
import { M3eHeading } from "@m3e/react/heading";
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
  MapPin,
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
import { ThailandTerritoryMap } from "@/components/map/ThailandTerritoryMap";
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
import { AchievementShowcasePill } from "@/components/profile/AchievementBadgeFrame";
import { RivalAlertStrip } from "@/components/shared/RivalAlertStrip";
import { SquadReferralButton } from "@/components/shared/SquadReferralButton";
import { FrameFlairBadge, UserAvatar } from "@/components/shared/UserAvatar";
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
  StoryLeaderboardRow,
  SupportSource,
  ThreeTierLeaderboards,
} from "@/types/buzz";

export interface CommunityClientProps {
  leaderboards: ThreeTierLeaderboards;
  directory: DirectoryMember[];
  weekId: string;
  isOwnerAdmin?: boolean;
}

interface RankSnapshot {
  uniRanks: Record<string, number>;
  bossRanks: Record<string, number>;
  seasonRanks?: Record<string, number>;
  lastUniDeltas?: Record<string, number>;
  lastBossDeltas?: Record<string, number>;
  lastSeasonDeltas?: Record<string, number>;
}

type ArrowSectionKey = "uniThrone" | "uniTable" | "bossWeekly" | "uniSeason";

function readRankSnapshot(uid: string): RankSnapshot | null {
  if (typeof window === "undefined" || !uid) return null;
  const key = `gsa_buzz_rank_snap_v1:${uid}`;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RankSnapshot>;
      if (parsed && typeof parsed === "object") {
        return {
          uniRanks: parsed.uniRanks ?? {},
          bossRanks: parsed.bossRanks ?? {},
          seasonRanks: parsed.seasonRanks ?? {},
          lastUniDeltas: parsed.lastUniDeltas ?? {},
          lastBossDeltas: parsed.lastBossDeltas ?? {},
          lastSeasonDeltas: parsed.lastSeasonDeltas ?? {},
        };
      }
    }
  } catch {
    // fallback to cookie
  }
  try {
    const cookieKey = `gsa_rs_${uid.slice(0, 8)}=`;
    const match = document.cookie
      .split("; ")
      .find((row) => row.startsWith(cookieKey));
    if (match) {
      const parsed = JSON.parse(
        decodeURIComponent(match.slice(cookieKey.length)),
      ) as Partial<RankSnapshot>;
      if (parsed && typeof parsed === "object") {
        return {
          uniRanks: parsed.uniRanks ?? {},
          bossRanks: parsed.bossRanks ?? {},
          seasonRanks: parsed.seasonRanks ?? {},
          lastUniDeltas: parsed.lastUniDeltas ?? {},
          lastBossDeltas: parsed.lastBossDeltas ?? {},
          lastSeasonDeltas: parsed.lastSeasonDeltas ?? {},
        };
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function writeRankSnapshot(uid: string, snap: RankSnapshot): void {
  if (typeof window === "undefined" || !uid) return;
  const key = `gsa_buzz_rank_snap_v1:${uid}`;
  try {
    window.localStorage.setItem(key, JSON.stringify(snap));
  } catch {
    // ignore
  }
  try {
    const compact: RankSnapshot = {
      uniRanks: Object.fromEntries(Object.entries(snap.uniRanks).slice(0, 15)),
      bossRanks: Object.fromEntries(Object.entries(snap.bossRanks).slice(0, 15)),
      seasonRanks: snap.seasonRanks
        ? Object.fromEntries(Object.entries(snap.seasonRanks).slice(0, 15))
        : {},
      lastUniDeltas: snap.lastUniDeltas
        ? Object.fromEntries(Object.entries(snap.lastUniDeltas).slice(0, 10))
        : {},
      lastBossDeltas: snap.lastBossDeltas
        ? Object.fromEntries(Object.entries(snap.lastBossDeltas).slice(0, 10))
        : {},
      lastSeasonDeltas: snap.lastSeasonDeltas
        ? Object.fromEntries(Object.entries(snap.lastSeasonDeltas).slice(0, 10))
        : {},
    };
    const encoded = encodeURIComponent(JSON.stringify(compact));
    if (encoded.length < 3400) {
      document.cookie = `gsa_rs_${uid.slice(0, 8)}=${encoded}; path=/; max-age=2592000; SameSite=Lax`;
    }
  } catch {
    // ignore
  }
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
    prestige,
    equippedFrame,
    pinnedBadgeIds,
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

  // Change-only Rank-Shift FLIP Animation state (never replays on refresh when ranks are unchanged)
  const [uniRankDeltas, setUniRankDeltas] = useState<Record<string, number>>({});
  const [bossRankDeltas, setBossRankDeltas] = useState<Record<string, number>>({});
  const [seasonRankDeltas, setSeasonRankDeltas] = useState<Record<string, number>>(
    {},
  );
  const [flipPhase, setFlipPhase] = useState<"idle" | "offset" | "settling">("idle");
  const [rankUpNotice, setRankUpNotice] = useState<{
    kind: "UNIVERSITY" | "LEADERBOARD";
    label: string;
    fromRank: number;
    toRank: number;
  } | null>(null);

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
  const [cheerVersion, setCheerVersion] = useState(0);

  const countdown = useMemo(() => getBangkokWeekCountdown(), []);
  const isDailyCapped = false;

  const { topBosses, topUniversities: serverTopUniversities } =
    liveLeaderboards.liveWeeklyArena;
  const seasonGrandRanking = liveLeaderboards.seasonGrandRanking;
  const topUniversities = useMemo(
    () =>
      mergeUniversitiesWithLocalPoints(
        profile.uid,
        profile.university,
        serverTopUniversities,
      ),
    [profile.uid, profile.university, serverTopUniversities],
  );

  // Independent per-section 5-second inline green/red rank-shift arrows (▲+X / ▼-X):
  // Tapping any leaderboard table reveals arrows ONLY for that specific table — never all at once!
  const [visibleArrowSections, setVisibleArrowSections] = useState<
    Record<ArrowSectionKey, boolean>
  >({
    uniThrone: false,
    uniTable: false,
    bossWeekly: false,
    uniSeason: false,
  });
  const [quietCheckSections, setQuietCheckSections] = useState<
    Record<ArrowSectionKey, boolean>
  >({
    uniThrone: false,
    uniTable: false,
    bossWeekly: false,
    uniSeason: false,
  });
  const arrowTimersRef = useRef<Partial<Record<ArrowSectionKey, number>>>({});
  const quietTimersRef = useRef<Partial<Record<ArrowSectionKey, number>>>({});

  const revealSectionArrows = useCallback(
    (section: ArrowSectionKey, hasDeltas: boolean, showQuietHint = true) => {
      const existingArrowTimer = arrowTimersRef.current[section];
      if (existingArrowTimer !== undefined) {
        window.clearTimeout(existingArrowTimer);
        delete arrowTimersRef.current[section];
      }
      const existingQuietTimer = quietTimersRef.current[section];
      if (existingQuietTimer !== undefined) {
        window.clearTimeout(existingQuietTimer);
        delete quietTimersRef.current[section];
      }

      if (hasDeltas) {
        setQuietCheckSections((prev) =>
          prev[section] ? { ...prev, [section]: false } : prev,
        );
        setVisibleArrowSections((prev) => ({ ...prev, [section]: true }));
        arrowTimersRef.current[section] = window.setTimeout(() => {
          setVisibleArrowSections((prev) => ({ ...prev, [section]: false }));
          delete arrowTimersRef.current[section];
        }, 5000);
      } else if (showQuietHint) {
        setVisibleArrowSections((prev) =>
          prev[section] ? { ...prev, [section]: false } : prev,
        );
        setQuietCheckSections((prev) => ({ ...prev, [section]: true }));
        quietTimersRef.current[section] = window.setTimeout(() => {
          setQuietCheckSections((prev) => ({ ...prev, [section]: false }));
          delete quietTimersRef.current[section];
        }, 2500);
      }
    },
    [],
  );

  useEffect(() => {
    const arrowTimers = arrowTimersRef.current;
    const quietTimers = quietTimersRef.current;
    return () => {
      for (const id of Object.values(arrowTimers)) {
        if (typeof id === "number") window.clearTimeout(id);
      }
      for (const id of Object.values(quietTimers)) {
        if (typeof id === "number") window.clearTimeout(id);
      }
    };
  }, []);

  // Auto-peek Season arrows for 5s when opening the Season tab if Season shifts exist
  useEffect(() => {
    if (activeTab === "season" && Object.keys(seasonRankDeltas).length > 0) {
      revealSectionArrows("uniSeason", true, false);
    }
  }, [activeTab, seasonRankDeltas, revealSectionArrows]);

  // Detect real rank changes since user's last visit (cookie + localStorage) independently per table.
  // Plays FLIP slide animation ONLY when ranks genuinely shifted; never replays on refresh.
  useEffect(() => {
    if (
      !profile.uid ||
      (topUniversities.length === 0 &&
        topBosses.length === 0 &&
        seasonGrandRanking.length === 0)
    ) {
      return;
    }
    const prevSnap = readRankSnapshot(profile.uid);
    const currentSnapBase: RankSnapshot = {
      uniRanks: Object.fromEntries(
        topUniversities.map((u) => [u.university, u.rank]),
      ),
      bossRanks: Object.fromEntries(topBosses.map((b) => [b.uid, b.rank])),
      seasonRanks: Object.fromEntries(
        seasonGrandRanking.map((s) => [s.university, s.rank]),
      ),
    };

    const serverUniDeltas =
      liveLeaderboards.liveWeeklyArena.recentUniDeltas ?? {};
    const serverBossDeltas =
      liveLeaderboards.liveWeeklyArena.recentBossDeltas ?? {};
    const serverSeasonDeltas = liveLeaderboards.recentSeasonDeltas ?? {};

    if (!prevSnap) {
      writeRankSnapshot(profile.uid, {
        ...currentSnapBase,
        lastUniDeltas: serverUniDeltas,
        lastBossDeltas: serverBossDeltas,
        lastSeasonDeltas: serverSeasonDeltas,
      });
      setUniRankDeltas(serverUniDeltas);
      setBossRankDeltas(serverBossDeltas);
      setSeasonRankDeltas(serverSeasonDeltas);
      if (Object.keys(serverUniDeltas).length > 0) {
        revealSectionArrows("uniThrone", true, false);
        revealSectionArrows("uniTable", true, false);
      }
      if (Object.keys(serverBossDeltas).length > 0) {
        revealSectionArrows("bossWeekly", true, false);
      }
      if (Object.keys(serverSeasonDeltas).length > 0) {
        revealSectionArrows("uniSeason", true, false);
      }
      return;
    }

    const nextUniDeltas: Record<string, number> = {};
    const nextBossDeltas: Record<string, number> = {};
    const nextSeasonDeltas: Record<string, number> = {};
    let uniChanged = false;
    let bossChanged = false;
    let seasonChanged = false;

    for (const u of topUniversities) {
      const prevRank = prevSnap.uniRanks[u.university];
      if (typeof prevRank === "number" && prevRank !== u.rank) {
        nextUniDeltas[u.university] = prevRank - u.rank;
        uniChanged = true;
      }
    }
    for (const b of topBosses) {
      const prevRank = prevSnap.bossRanks[b.uid];
      if (typeof prevRank === "number" && prevRank !== b.rank) {
        nextBossDeltas[b.uid] = prevRank - b.rank;
        bossChanged = true;
      }
    }
    for (const s of seasonGrandRanking) {
      const prevRank = prevSnap.seasonRanks?.[s.university];
      if (typeof prevRank === "number" && prevRank !== s.rank) {
        nextSeasonDeltas[s.university] = prevRank - s.rank;
        seasonChanged = true;
      }
    }

    const savedUniDeltas = uniChanged
      ? nextUniDeltas
      : Object.keys(prevSnap.lastUniDeltas ?? {}).length > 0
        ? (prevSnap.lastUniDeltas ?? {})
        : serverUniDeltas;
    const savedBossDeltas = bossChanged
      ? nextBossDeltas
      : Object.keys(prevSnap.lastBossDeltas ?? {}).length > 0
        ? (prevSnap.lastBossDeltas ?? {})
        : serverBossDeltas;
    const savedSeasonDeltas = seasonChanged
      ? nextSeasonDeltas
      : Object.keys(prevSnap.lastSeasonDeltas ?? {}).length > 0
        ? (prevSnap.lastSeasonDeltas ?? {})
        : serverSeasonDeltas;

    // Persist latest snapshot + independent per-table deltas immediately
    writeRankSnapshot(profile.uid, {
      ...currentSnapBase,
      lastUniDeltas: savedUniDeltas,
      lastBossDeltas: savedBossDeltas,
      lastSeasonDeltas: savedSeasonDeltas,
    });

    setUniRankDeltas(savedUniDeltas);
    setBossRankDeltas(savedBossDeltas);
    setSeasonRankDeltas(savedSeasonDeltas);

    // Auto-show for 5s on entry ONLY for sections that have recorded shifts
    if (Object.keys(savedUniDeltas).length > 0) {
      revealSectionArrows("uniThrone", true, false);
      revealSectionArrows("uniTable", true, false);
    }
    if (Object.keys(savedBossDeltas).length > 0) {
      revealSectionArrows("bossWeekly", true, false);
    }
    if (Object.keys(savedSeasonDeltas).length > 0) {
      revealSectionArrows("uniSeason", true, false);
    }

    const changed = uniChanged || bossChanged;
    if (!changed) return;

    // Check if user's own university or personal rank climbed
    const myUni = topUniversities.find((u) => u.is_my_university);
    const myBoss = topBosses.find((b) => b.is_self);
    if (myUni && (nextUniDeltas[myUni.university] ?? 0) > 0) {
      const delta = nextUniDeltas[myUni.university];
      setRankUpNotice({
        kind: "UNIVERSITY",
        label:
          formatUniversityCompact(myUni.university, locale) || myUni.university,
        fromRank: myUni.rank + delta,
        toRank: myUni.rank,
      });
    } else if (myBoss && (nextBossDeltas[myBoss.uid] ?? 0) > 0) {
      const delta = nextBossDeltas[myBoss.uid];
      setRankUpNotice({
        kind: "LEADERBOARD",
        label: myBoss.nickname,
        fromRank: myBoss.rank + delta,
        toRank: myBoss.rank,
      });
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    setFlipPhase("offset");
    const raf1 = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setFlipPhase("settling");
      });
    });
    const doneTimer = window.setTimeout(() => {
      setFlipPhase("idle");
    }, 1100);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(doneTimer);
    };
    // Run once per session load / profile change against stored snapshot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.uid]);
  const rivalAlert = useMemo(
    () => computeRivalAlert(topUniversities, profile.university),
    [topUniversities, profile.university],
  );
  const unclaimedShadowEntries = useMemo(
    () => shadowClips.filter((c) => !c.claimed_by_uid),
    [shadowClips],
  );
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

  const seatByUid = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of directory) {
      if (m.uid && typeof m.founding_seat_number === "number") {
        map.set(m.uid, m.founding_seat_number);
      }
    }
    for (const b of topBosses) {
      if (b.uid && typeof b.founding_seat_number === "number") {
        map.set(b.uid, b.founding_seat_number);
      }
    }
    if (profile.uid && typeof prestige.foundingSeatNumber === "number") {
      map.set(profile.uid, prestige.foundingSeatNumber);
    }
    return map;
  }, [directory, topBosses, profile.uid, prestige.foundingSeatNumber]);

  const resolveFrame = (
    uid: string | null | undefined,
    direct?: string | null,
  ): AvatarFrameId => {
    if (uid && uid === profile.uid) return equippedFrame;
    if (direct && direct !== "none") return direct as AvatarFrameId;
    return (uid ? frameByUid.get(uid) : undefined) ?? "none";
  };

  const resolveSeatNumber = (
    uid: string | null | undefined,
    direct?: number | null,
  ): number | null => {
    if (typeof direct === "number" && direct >= 1 && direct <= 100) return direct;
    if (uid && uid === profile.uid && typeof prestige.foundingSeatNumber === "number") {
      return prestige.foundingSeatNumber;
    }
    return (uid ? seatByUid.get(uid) : null) ?? null;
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

  const pinnedBadgesByUid = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const m of directory) {
      if (m.uid && Array.isArray(m.pinned_badge_ids) && m.pinned_badge_ids.length > 0) {
        map.set(m.uid, m.pinned_badge_ids);
      }
    }
    for (const b of topBosses) {
      if (b.uid && Array.isArray(b.pinned_badge_ids) && b.pinned_badge_ids.length > 0) {
        map.set(b.uid, b.pinned_badge_ids);
      }
    }
    if (profile.uid) {
      if (pinnedBadgeIds.length > 0) {
        map.set(profile.uid, pinnedBadgeIds);
      } else {
        map.delete(profile.uid);
      }
    }
    return map;
  }, [directory, topBosses, profile.uid, pinnedBadgeIds]);

  // Only show badges the member explicitly pinned — never force badges onto users who prefer a clean look!
  const resolveMemberBadges = (
    uid: string,
    stats?: { totalSupports: number; weeklyPoints?: number; weeklyHoney?: number },
  ): AchievementDefinition[] => {
    void stats;
    const serverPinned = pinnedBadgesByUid.get(uid);
    if (!serverPinned || serverPinned.length === 0) return [];
    return serverPinned
      .map((id) => getAchievementById(id))
      .filter((b): b is AchievementDefinition => Boolean(b))
      .slice(0, 3);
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

  const [cheeringAll, setCheeringAll] = useState(false);
  const [cheeringUid, setCheeringUid] = useState<string | null>(null);

  const handleCheerMember = async (member: DirectoryMember) => {
    if (member.uid === profile.uid || cheeringUid) return;
    const alreadyLocal = hasCheeredFriendToday(profile.uid, member.uid);
    if (alreadyLocal) {
      showToast(
        isTh
          ? `คุณส่งกำลังใจให้ ${member.nickname} ไปแล้ววันนี้`
          : `You already cheered ${member.nickname} today`,
        "info",
      );
      return;
    }

    setCheeringUid(member.uid);
    try {
      const res = await fetch("/api/cheer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUids: [member.uid] }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        newlyCheeredCount?: number;
        senderPointsAwarded?: number;
      };
      recordCheerFriend(profile.uid, member.uid, profile.university);
      setCheerVersion((v) => v + 1);

      const awarded = Number(json.senderPointsAwarded ?? 0);
      if (awarded > 0) {
        setWallet((prev) => ({
          ...prev,
          weekly_buzz_more: prev.weekly_buzz_more + awarded,
          season_buzz_more: prev.season_buzz_more + awarded,
        }));
      }
      refreshHabitState();
      refreshAppData();
      showToast(
        isTh
          ? awarded > 0
            ? `ส่งกำลังใจให้ ${member.nickname} แล้ว! คุณได้ +${awarded} แต้ม · เพื่อนได้ +3 แต้ม & ปุ๋ยต้นไม้ในกล่องจดหมาย!`
            : `ส่งกำลังใจให้ ${member.nickname} แล้ว! เพื่อนได้ +3 แต้ม & ปุ๋ยต้นไม้ในกล่องจดหมาย!`
          : awarded > 0
            ? `Cheered ${member.nickname}! +${awarded} pts for you · +3 pts & Tree fertilizer sent to their Inbox!`
            : `Cheered ${member.nickname}! +3 pts & Tree fertilizer sent to their Inbox!`,
        "success",
      );
    } catch {
      showToast(
        isTh ? "ส่งกำลังใจไม่สำเร็จ ลองใหม่อีกครั้ง" : "Could not send cheer right now",
        "error",
      );
    } finally {
      setCheeringUid(null);
    }
  };

  const handleCheerAll = async () => {
    if (cheeringAll) return;
    const candidates = directory.filter(
      (m) =>
        m.uid &&
        m.uid !== profile.uid &&
        !hasCheeredFriendToday(profile.uid, m.uid),
    );
    if (candidates.length === 0) {
      showToast(
        isTh
          ? "คุณส่งกำลังใจให้เพื่อนทุกคนครบแล้ววันนี้ 💛 พรุ่งนี้มาส่งใหม่นะ!"
          : "You already cheered everyone today 💛 Come back tomorrow!",
        "info",
      );
      return;
    }

    setCheeringAll(true);
    try {
      const targetUids = candidates.map((m) => m.uid);
      const res = await fetch("/api/cheer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUids }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        newlyCheeredCount?: number;
        senderPointsAwarded?: number;
      };

      if (!json.ok) {
        showToast(
          isTh ? "ส่งกำลังใจไม่สำเร็จ ลองใหม่อีกครั้ง" : "Unable to send cheers right now",
          "error",
        );
        return;
      }

      for (const uid of targetUids) {
        recordCheerFriend(profile.uid, uid, profile.university);
      }
      setCheerVersion((v) => v + 1);

      const count = Number(json.newlyCheeredCount ?? targetUids.length);
      const awarded = Number(json.senderPointsAwarded ?? 0);
      if (awarded > 0) {
        setWallet((prev) => ({
          ...prev,
          weekly_buzz_more: prev.weekly_buzz_more + awarded,
          season_buzz_more: prev.season_buzz_more + awarded,
        }));
      }
      refreshHabitState();
      refreshAppData();

      showToast(
        isTh
          ? `ส่งกำลังใจให้เพื่อนทั้งรุ่น ${count} คนสำเร็จ! ${
              awarded > 0 ? `คุณได้ +${awarded} แต้มทันที · ` : ""
            }ทุกคนได้รับ +3 แต้ม & ปุ๋ยรดน้ำต้นไม้ในกล่องจดหมาย 💛🌳`
          : `Cheered all ${count} peers! ${
              awarded > 0 ? `+${awarded} pts for you · ` : ""
            }Everyone received +3 pts & Tree fertilizer in their Inbox 💛🌳`,
        "success",
      );
    } catch {
      showToast(
        isTh ? "ส่งกำลังใจไม่สำเร็จ ลองใหม่อีกครั้ง" : "Unable to send cheers right now",
        "error",
      );
    } finally {
      setCheeringAll(false);
    }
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
    <div className="flex flex-col gap-6 pb-8">
      {/* Clean Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <M3eHeading
            variant="headline"
            size="small"
            emphasized
            level={1}
            className="thai-safe text-[#0F172A]"
          >
            {isTh ? "แผนที่กู้จังหวัด & ลีคมหาวิทยาลัย" : "Territory Map & Campus League"}
          </M3eHeading>
          <p className="thai-safe text-sm text-[#475569]">
            {isTh
              ? `Week ${campaignWeek} สด · ยึดพื้นที่ 77 จังหวัดไทยและ 6 ฐานทัพต่างประเทศ พร้อมอันดับลีคเรียลไทม์`
              : `Week ${campaignWeek} Live · 77 Thai Provinces + 6 Global Outposts & Real-time Campus League`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOwnerAdmin ? (
            <button
              type="button"
              onClick={() => openOwnerManager("universities")}
              className="thai-safe inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#1A73E8] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1557B0]"
            >
              <TableProperties className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>
                {isTh ? "จัดการคะแนน (Owner)" : "Scoreboard Admin"}
              </span>
            </button>
          ) : null}
          {liveLeaderboards.lastUpdatedAt ? (
            <span className="thai-safe inline-flex items-center gap-1 rounded-xl border border-[#34A853]/30 bg-[#E6F4EA] px-2.5 py-2 text-xs font-medium text-[#188038]">
              <Clock className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>
                {isTh ? "อัปเดต " : "Updated "}
                {formatRelativeBangkok(liveLeaderboards.lastUpdatedAt, locale)}
              </span>
            </span>
          ) : null}
          <Link
            href="/map"
            className="taste-btn thai-safe inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
          >
            <MapPin className="h-3.5 w-3.5 text-[#1A73E8] stroke-[2]" aria-hidden="true" />
            <span>{isTh ? "หน้าแผนที่สาธารณะ (/map)" : "Public Map (/map)"}</span>
          </Link>
        </div>
      </div>

      {/* HERO: Interactive Live 77-Province Thailand Hex-Tile + 6 Global Outpost Territory Map */}
      {liveLeaderboards.territoryMap ? (
        <section id="territory-map" aria-label={isTh ? "แผนที่ศึกกู้จังหวัด 77 จังหวัด" : "Live 77-Province Territory Map"}>
          <ThailandTerritoryMap
            snapshot={liveLeaderboards.territoryMap}
            myUniversity={profile.university}
            locale={locale}
            isPublicVisitor={false}
          />
        </section>
      ) : null}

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
            {/* Section 1A: White Light-Mode Championship University Throne + Collapsible Top 10 League */}
            <section className="flex flex-col gap-5">
              {/* Live Rank-Up Celebration Banner (Only shown when user's rank genuinely climbed since last visit) */}
              {rankUpNotice ? (
                <div className="gsa-card-rise flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#34A853]/40 bg-[#E6F4EA] px-4 py-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#188038] text-white">
                      <Trophy className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="thai-safe font-bold text-[#0F172A]">
                        {rankUpNotice.kind === "UNIVERSITY"
                          ? isTh
                            ? `${rankUpNotice.label} ขยับขึ้นอันดับ #${rankUpNotice.fromRank} → #${rankUpNotice.toRank} (+${rankUpNotice.fromRank - rankUpNotice.toRank} อันดับ)`
                            : `${rankUpNotice.label} climbed #${rankUpNotice.fromRank} → #${rankUpNotice.toRank}`
                          : isTh
                            ? `อันดับของคุณขยับขึ้น #${rankUpNotice.fromRank} → #${rankUpNotice.toRank} (+${rankUpNotice.fromRank - rankUpNotice.toRank} อันดับ)`
                            : `You climbed #${rankUpNotice.fromRank} → #${rankUpNotice.toRank}`}
                      </p>
                      <p className="thai-safe text-[11px] text-[#137333]">
                        {isTh
                          ? "โมเมนต์แซงอันดับมาแล้ว แชร์ตาราง Top 10 ลง IG Story ให้เพื่อนเห็นเลย!"
                          : "Fresh overtake — share the live Top 10 standings to IG Story!"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const myUni =
                          topUniversities.find((u) => u.is_my_university) ??
                          topUniversities[0];
                        const shortUni = myUni
                          ? formatUniversityCompact(myUni.university, locale) ||
                            myUni.university
                          : "GSA Thailand";
                        const storyRows: StoryLeaderboardRow[] = topUniversities
                          .slice(0, 10)
                          .map((u) => {
                            const seen = new Set<string>();
                            const avatars: Array<{ name: string; avatarUrl?: string | null }> = [];
                            for (const c of u.top_contributor_avatars ?? []) {
                              if (seen.has(c.uid) || avatars.length >= 3) continue;
                              seen.add(c.uid);
                              avatars.push({
                                name: c.nickname,
                                avatarUrl: resolveAvatarUrl(c.uid, c.avatar_url),
                              });
                            }
                            if (avatars.length < 3) {
                              for (const m of directory) {
                                if (avatars.length >= 3) break;
                                if (m.university !== u.university || seen.has(m.uid)) continue;
                                seen.add(m.uid);
                                avatars.push({
                                  name: m.nickname,
                                  avatarUrl: resolveAvatarUrl(m.uid, m.avatar_url),
                                });
                              }
                            }
                            const memberCount = Math.max(u.contributor_count, avatars.length);
                            const extra = Math.max(0, memberCount - 3);
                            return {
                              rank: u.rank,
                              name:
                                formatUniversityCompact(u.university, locale) ||
                                u.university,
                              subtitle:
                                extra > 0
                                  ? isTh
                                    ? `และอีก ${extra} คน · ${u.total_honey} Honey`
                                    : `+${extra} more · ${u.total_honey} Honey`
                                  : `${memberCount} ${isTh ? "คนร่วมดัน" : "members"}`,
                              score: u.weekly_buzz_more,
                              avatarUrl: avatars[0]?.avatarUrl ?? null,
                              memberAvatars: avatars,
                              memberCount,
                              isHighlight: u.is_my_university,
                            };
                          });
                        openStoryModal({
                          kind: "UNIVERSITY",
                          eyebrow: `WEEK ${campaignWeek} UNIVERSITY TOP 10`,
                          headline: myUni
                            ? `#${myUni.rank} ${shortUni}`
                            : "GSA University Top 10",
                          subline: isTh
                            ? `อัปเดตล่าสุด · แซงขึ้นจาก #${rankUpNotice.fromRank} สู่ #${rankUpNotice.toRank}`
                            : `Climbed from #${rankUpNotice.fromRank} to #${rankUpNotice.toRank}`,
                          name:
                            profile.nickname ||
                            profile.email.split("@")[0] ||
                            "GSA Ambassador",
                          university: myUni?.university || "GSA Thailand",
                          gsaId: profile.gsa_id,
                          avatarUrl: profile.avatar_url,
                          streakCount: habitState.streakCount,
                          leaderboardRows: storyRows,
                          communityMembersCount: Math.max(
                            prestige.totalMemberCount,
                            directory.length,
                          ),
                          communityCampusesCount: topUniversities.length,
                        });
                      }}
                      className="taste-btn thai-safe inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full bg-[#188038] px-3.5 text-xs font-bold text-white hover:bg-[#137333]"
                    >
                      <Share2 className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                      <span>{isTh ? "แชร์ตาราง Top 10" : "Share Top 10"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRankUpNotice(null)}
                      aria-label={isTh ? "ปิดแถบแจ้งเตือน" : "Dismiss"}
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#137333] hover:bg-black/5"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : null}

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
                  {/* Clean White Editorial Championship Throne Stage (Auto-Obsidian in Dark Mode) */}
                  {(() => {
                    const first = topUniversities[0] ?? null;
                    const second = topUniversities[1] ?? null;
                    const third = topUniversities[2] ?? null;
                    const leaderPts = first?.weekly_buzz_more ?? 0;

                    const openUniversityTop10Story = () => {
                      const myUni =
                        topUniversities.find((u) => u.is_my_university) ??
                        topUniversities[0];
                      const shortUni =
                        formatUniversityCompact(myUni.university, locale) ||
                        myUni.university;
                      const storyRows: StoryLeaderboardRow[] = topUniversities
                        .slice(0, 10)
                        .map((u) => {
                          const seen = new Set<string>();
                          const avatars: Array<{ name: string; avatarUrl?: string | null }> = [];
                          for (const c of u.top_contributor_avatars ?? []) {
                            if (seen.has(c.uid) || avatars.length >= 3) continue;
                            seen.add(c.uid);
                            avatars.push({
                              name: c.nickname,
                              avatarUrl: resolveAvatarUrl(c.uid, c.avatar_url),
                            });
                          }
                          if (avatars.length < 3) {
                            for (const m of directory) {
                              if (avatars.length >= 3) break;
                              if (m.university !== u.university || seen.has(m.uid)) continue;
                              seen.add(m.uid);
                              avatars.push({
                                name: m.nickname,
                                avatarUrl: resolveAvatarUrl(m.uid, m.avatar_url),
                              });
                            }
                          }
                          const memberCount = Math.max(u.contributor_count, avatars.length);
                          const extra = Math.max(0, memberCount - 3);
                          return {
                            rank: u.rank,
                            name:
                              formatUniversityCompact(u.university, locale) ||
                              u.university,
                            subtitle:
                              extra > 0
                                ? isTh
                                  ? `และอีก ${extra} คน · ${u.total_honey} Honey`
                                  : `+${extra} more · ${u.total_honey} Honey`
                                : `${memberCount} ${isTh ? "คนร่วมดัน" : "members"} · ${u.total_honey} Honey`,
                            score: u.weekly_buzz_more,
                            avatarUrl: avatars[0]?.avatarUrl ?? null,
                            memberAvatars: avatars,
                            memberCount,
                            isHighlight: u.is_my_university,
                          };
                        });
                      openStoryModal({
                        kind: "UNIVERSITY",
                        eyebrow: `WEEK ${campaignWeek} UNIVERSITY TOP 10`,
                        headline: isTh
                          ? `อันดับ #${myUni.rank} ${shortUni} · บัลลังก์ Top 10`
                          : `#${myUni.rank} ${shortUni} · Top 10 Throne`,
                        subline: isTh
                          ? `${myUni.weekly_buzz_more.toLocaleString()} PTS · รวมพลังเพื่อน ${myUni.contributor_count} คน`
                          : `${myUni.weekly_buzz_more.toLocaleString()} PTS · ${myUni.contributor_count} campus ambassadors`,
                        name:
                          profile.nickname ||
                          profile.email.split("@")[0] ||
                          "GSA Ambassador",
                        university: myUni.university,
                        gsaId: profile.gsa_id,
                        avatarUrl: profile.avatar_url,
                        streakCount: habitState.streakCount,
                        leaderboardRows: storyRows,
                        communityMembersCount: Math.max(
                          prestige.totalMemberCount,
                          directory.length,
                        ),
                        communityCampusesCount: topUniversities.length,
                      });
                    };

                    const podiumSlots = [
                      {
                        place: 2 as const,
                        entry: second,
                        stepHeight: "min-h-[138px] sm:min-h-[164px]",
                        pedestalClass: "gsa-throne-pedestal-2",
                        rankClass: "text-[#334155]",
                        badgeClass: "bg-[#E2E8F0] text-[#0F172A]",
                        labelTh: "รองแชมป์",
                        labelEn: "Runner-up",
                      },
                      {
                        place: 1 as const,
                        entry: first,
                        stepHeight: "min-h-[182px] sm:min-h-[214px]",
                        pedestalClass: "gsa-throne-pedestal-1",
                        rankClass: "text-[#B45309]",
                        badgeClass:
                          "bg-[#FBBC04] text-[#451A03] shadow-[0_4px_14px_rgba(251,188,4,0.4)]",
                        labelTh: "ครองบัลลังก์ #1",
                        labelEn: "Reigning #1",
                      },
                      {
                        place: 3 as const,
                        entry: third,
                        stepHeight: "min-h-[118px] sm:min-h-[140px]",
                        pedestalClass: "gsa-throne-pedestal-3",
                        rankClass: "text-[#9A3412]",
                        badgeClass: "bg-[#FED7AA] text-[#7C2D12]",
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
                        className="gsa-throne-stage relative overflow-hidden rounded-3xl border px-4 pb-0 pt-5 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.08)] sm:px-6 sm:pt-6"
                      >
                        {/* Subtle warm champagne accent glow at top center */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -top-20 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full bg-[#FBBC04]/15 blur-3xl"
                        />

                        {/* Throne Header + Share Top 10 CTA */}
                        <div className="relative z-10 flex flex-wrap items-start justify-between gap-3 pb-5">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#9A4A00] ring-1 ring-[#FBBC04]/50">
                                <Crown className="h-3 w-3 stroke-[2.2]" aria-hidden="true" />
                                <span>WEEK {campaignWeek} THRONE</span>
                              </span>
                              <span className="tabular-nums text-[11px] font-medium text-[#64748B]">
                                {Math.max(prestige.totalMemberCount, directory.length)}{" "}
                                {isTh ? "คน" : "members"} · {topUniversities.length}{" "}
                                {isTh ? "สถาบันร่วมชิงชัย" : "campuses"}
                              </span>
                            </div>
                            <h2 className="thai-safe mt-1.5 text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl">
                              {isTh
                                ? "บัลลังก์รางวัลมหาวิทยาลัย GSA Thailand"
                                : "GSA Thailand University Throne"}
                            </h2>
                            <p className="thai-safe mt-0.5 text-xs text-[#64748B]">
                              {isTh
                                ? "สูตรแฟร์สากล: ตัวตึง #1 ของม. คิด 100% + เพื่อนร่วมทีมเสริม +40% / +25% / +15% · อันดับ #1 รับบัฟ +Priority คิวหน้าทั้งสถาบัน"
                                : "Fair Squad Formula: #1 ace 100% + teammates +40% / +25% / +15% · #1 campus unlocks +Priority Focus Queue."}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={openUniversityTop10Story}
                              className="taste-btn thai-safe inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full bg-[#FBBC04] px-3.5 text-xs font-bold text-[#451A03] transition-colors hover:bg-[#F59E0B]"
                            >
                              <Share2 className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                              <span>
                                {isTh ? "แชร์ตาราง Top 10 ลงสตอรี่" : "Share Top 10 Story"}
                              </span>
                            </button>
                            <SquadReferralButton variant="compact" tone="light" />
                          </div>
                        </div>

                        {/* 3-Step Championship Podium | 2 | 1 | 3 | (Tap pedestals to reveal ▲/▼ shift arrows for 5s on Throne ONLY) */}
                        <div
                          onClick={() =>
                            revealSectionArrows(
                              "uniThrone",
                              Object.keys(uniRankDeltas).length > 0,
                            )
                          }
                          title={
                            isTh
                              ? "แตะแท่นบัลลังก์เพื่อดูลูกศรอันดับขึ้น/ลงล่าสุด (5 วินาที)"
                              : "Tap the throne to peek at recent rank-shift arrows (5s)"
                          }
                          className="relative z-10 grid touch-manipulation cursor-pointer grid-cols-3 items-end gap-2 sm:gap-4"
                        >
                          {quietCheckSections.uniThrone ? (
                            <span className="gsa-card-rise thai-safe pointer-events-none absolute -top-2 right-0 rounded-full border border-[#E2E8F0] bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold text-[#64748B] shadow-xs">
                              {isTh ? "อันดับคงที่ล่าสุด" : "No recent shifts"}
                            </span>
                          ) : null}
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
                            const delta = uni ? uniRankDeltas[uni.university] ?? 0 : 0;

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
                                  <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1">
                                    {visibleArrowSections.uniThrone && delta !== 0 ? (
                                      <span
                                        className={`gsa-card-rise tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                                          delta > 0
                                            ? "bg-[#E6F4EA] text-[#137333]"
                                            : "bg-[#FCE8E6] text-[#C5221F]"
                                        }`}
                                      >
                                        {delta > 0 ? `▲ +${delta}` : `▼ ${delta}`}
                                      </span>
                                    ) : null}
                                    <p className="thai-safe line-clamp-2 max-w-[14ch] text-xs font-bold text-[#0F172A] sm:text-sm">
                                      {shortName}
                                    </p>
                                  </div>
                                  <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1">
                                    {uni?.is_my_university ? (
                                      <span className="rounded-full bg-[#1A73E8] px-2 py-0.5 text-[10px] font-semibold text-white">
                                        {t.community.myUniBadge}
                                      </span>
                                    ) : (
                                      <span className="thai-safe text-[10px] font-medium text-[#64748B]">
                                        {isTh ? slot.labelTh : slot.labelEn}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Pedestal Block */}
                                <div
                                  className={`flex w-full flex-col items-center justify-between rounded-t-2xl border border-b-0 px-2 py-3.5 text-center sm:px-4 sm:py-4 ${slot.stepHeight} ${slot.pedestalClass} ${
                                    uni?.is_my_university
                                      ? "ring-2 ring-[#1A73E8]/50"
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
                                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FBBC04]/25 px-2 py-0.5 text-[10px] font-bold text-[#9A4A00]">
                                        <ShieldCheck className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                                        <span>+Priority</span>
                                      </span>
                                    ) : null}
                                  </div>

                                  <div className="flex flex-col items-center gap-1">
                                    <span className="tabular-nums text-base font-extrabold text-[#0F172A] sm:text-lg">
                                      {uni
                                        ? uni.weekly_buzz_more.toLocaleString()
                                        : "0"}
                                    </span>
                                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                                      PTS
                                    </span>

                                    {gapToFirst > 0 ? (
                                      <span className="tabular-nums text-[10px] font-medium text-[#64748B]">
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
                                                  seatNumber={resolveSeatNumber(
                                                    c.uid,
                                                    c.founding_seat_number,
                                                  )}
                                                  className="ring-2 ring-white"
                                                />
                                              ))}
                                          </div>
                                        ) : null}
                                        <span className="tabular-nums text-[10px] text-[#64748B]">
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

                  {/* Collapsible Top 10 University League Table with Independent Tap-to-Reveal ▲/▼ Arrows */}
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
                          <button
                            type="button"
                            onClick={() =>
                              revealSectionArrows(
                                "uniTable",
                                Object.keys(uniRankDeltas).length > 0,
                              )
                            }
                            className="thai-safe touch-manipulation cursor-pointer rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#475569] hover:bg-[#F1F5F9]"
                          >
                            {quietCheckSections.uniTable
                              ? isTh
                                ? "อันดับคงที่ล่าสุด"
                                : "No recent shifts"
                              : isTh
                                ? "ดูอันดับขยับ ▲▼"
                                : "Peek shifts ▲▼"}
                          </button>
                        </div>

                        <div
                          onClick={() =>
                            revealSectionArrows(
                              "uniTable",
                              Object.keys(uniRankDeltas).length > 0,
                            )
                          }
                          title={
                            isTh
                              ? "แตะตารางนี้เพื่อดูลูกศรอันดับขึ้น/ลงล่าสุด (5 วินาที)"
                              : "Tap this table to peek at recent rank-shift arrows (5s)"
                          }
                          className="touch-manipulation cursor-pointer overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                        >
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
                                const delta = uniRankDeltas[uni.university] ?? 0;
                                const offsetPx =
                                  delta !== 0
                                    ? Math.max(-132, Math.min(132, delta * 44))
                                    : 0;
                                const rowStyle: React.CSSProperties | undefined =
                                  delta !== 0 && flipPhase === "offset"
                                    ? {
                                        transform: `translateY(${offsetPx}px)`,
                                        transition: "none",
                                      }
                                    : delta !== 0 && flipPhase === "settling"
                                      ? {
                                          transform: "translateY(0px)",
                                          transition:
                                            "transform 850ms cubic-bezier(0.22, 1, 0.36, 1)",
                                        }
                                      : undefined;

                                return (
                                  <tr
                                    key={uni.university}
                                    style={rowStyle}
                                    className={`${
                                      uni.is_my_university
                                        ? "bg-[#FFFBEB]"
                                        : uni.rank <= 3
                                          ? "bg-[#FAFCFF]"
                                          : ""
                                    } ${delta > 0 ? "gsa-rank-climb-flash" : ""}`}
                                  >
                                    <td className="tabular-nums px-4 py-3 font-bold text-[#0F172A]">
                                      <div className="inline-flex items-center gap-1.5">
                                        <span
                                          className={`inline-flex h-6 min-w-[26px] items-center justify-center rounded-md px-1.5 text-xs font-bold ${
                                            uni.rank === 1
                                              ? "bg-[#FBBC04] text-[#451A03]"
                                              : uni.rank === 2
                                                ? "bg-[#E2E8F0] text-[#1E293B]"
                                                : uni.rank === 3
                                                  ? "bg-[#FFEDD5] text-[#9A3412]"
                                                  : "text-[#475569]"
                                          }`}
                                        >
                                          #{uni.rank}
                                        </span>
                                        {visibleArrowSections.uniTable && delta !== 0 ? (
                                          <span
                                            className={`gsa-card-rise tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                              delta > 0
                                                ? "bg-[#E6F4EA] text-[#137333]"
                                                : "bg-[#FCE8E6] text-[#C5221F]"
                                            }`}
                                          >
                                            {delta > 0 ? `▲ +${delta}` : `▼ ${delta}`}
                                          </span>
                                        ) : null}
                                      </div>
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
                                      <div className="inline-flex flex-col items-end gap-0.5">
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
                                                    seatNumber={resolveSeatNumber(
                                                      c.uid,
                                                      c.founding_seat_number,
                                                    )}
                                                    className="ring-2 ring-white"
                                                  />
                                                ))}
                                            </span>
                                          ) : null}
                                          <span>{uni.contributor_count}</span>
                                        </div>
                                        {(uni.supporter_count ?? 0) > 0 ? (
                                          <span className="thai-safe text-[10px] font-medium text-[#174EA6]">
                                            {isTh
                                              ? `GSA ${uni.gsa_count ?? 0} · กองเชียร์ ${uni.supporter_count}`
                                              : `GSA ${uni.gsa_count ?? 0} · Fans ${uni.supporter_count}`}
                                          </span>
                                        ) : null}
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
                                <span className="tabular-nums rounded-md bg-[#FBBC04] px-2 py-0.5 font-bold text-[#451A03]">
                                  #{myUniOutsideTop10.rank}
                                </span>
                                {visibleArrowSections.uniTable &&
                                (uniRankDeltas[myUniOutsideTop10.university] ?? 0) !== 0 ? (
                                  <span
                                    className={`gsa-card-rise tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                      (uniRankDeltas[myUniOutsideTop10.university] ?? 0) > 0
                                        ? "bg-[#E6F4EA] text-[#137333]"
                                        : "bg-[#FCE8E6] text-[#C5221F]"
                                    }`}
                                  >
                                    {(uniRankDeltas[myUniOutsideTop10.university] ?? 0) > 0
                                      ? `▲ +${uniRankDeltas[myUniOutsideTop10.university]}`
                                      : `▼ ${uniRankDeltas[myUniOutsideTop10.university]}`}
                                  </span>
                                ) : null}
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
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="border-t border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2.5 text-center"
                            >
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

            {/* Section 1B: Top 10 League Aces (White Light-Mode Championship Spotlight) */}
            <section className="flex flex-col gap-4">
              <div
                onClick={() =>
                  revealSectionArrows(
                    "bossWeekly",
                    Object.keys(bossRankDeltas).length > 0,
                  )
                }
                title={
                  isTh
                    ? "แตะหัวตารางหรือป้ายอันดับเพื่อดูลูกศรขึ้น/ลงรายบุคคล (5 วินาที)"
                    : "Tap header or rank pill to peek at individual rank shifts (5s)"
                }
                className="flex touch-manipulation cursor-pointer flex-wrap items-center justify-between gap-2"
              >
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
                <div
                  className="flex flex-wrap items-center gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() =>
                      revealSectionArrows(
                        "bossWeekly",
                        Object.keys(bossRankDeltas).length > 0,
                      )
                    }
                    className="thai-safe touch-manipulation cursor-pointer rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-medium text-[#475569] hover:bg-[#F1F5F9]"
                  >
                    {quietCheckSections.bossWeekly
                      ? isTh
                        ? "อันดับคงที่ล่าสุด"
                        : "No recent shifts"
                      : isTh
                        ? "ดูอันดับขยับ ▲▼"
                        : "Peek shifts ▲▼"}
                  </button>
                  {topBosses.length >= 2 ? (
                    <button
                      type="button"
                      onClick={() => {
                        const myEntry =
                          topBosses.find((b) => b.is_self) ?? topBosses[0];
                        const storyRows: StoryLeaderboardRow[] = topBosses
                          .slice(0, 10)
                          .map((b) => ({
                            rank: b.rank,
                            name: b.nickname,
                            subtitle:
                              formatUniversityCompact(b.university, locale) ||
                              b.university ||
                              b.gsa_id,
                            score: b.weekly_buzz_more,
                            avatarUrl: resolveAvatarUrl(b.uid, b.avatar_url),
                            isHighlight: b.is_self,
                          }));
                        openStoryModal({
                          kind: "LEADERBOARD",
                          eyebrow: `WEEK ${campaignWeek} LEAGUE ACES TOP 10`,
                          headline: isTh
                            ? `อันดับ #${myEntry.rank} ${myEntry.nickname} · Top 10 ลีค`
                            : `#${myEntry.rank} ${myEntry.nickname} · League Top 10`,
                          subline: `${myEntry.weekly_buzz_more.toLocaleString()} PTS · ${myEntry.weekly_honey_earned} Honey · ${myEntry.weekly_support_count} Buzzes`,
                          name: myEntry.nickname,
                          university: myEntry.university || "GSA Thailand",
                          gsaId: myEntry.gsa_id,
                          avatarUrl: resolveAvatarUrl(myEntry.uid, myEntry.avatar_url),
                          streakCount: myEntry.is_self
                            ? habitState.streakCount
                            : myEntry.streak_count,
                          leaderboardRows: storyRows,
                          communityMembersCount: Math.max(
                            prestige.totalMemberCount,
                            directory.length,
                          ),
                          communityCampusesCount: topUniversities.length,
                        });
                      }}
                      className="taste-btn thai-safe inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      <Share2 className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                      <span>{isTh ? "แชร์ Top 10 รายบุคคล" : "Share Top 10"}</span>
                    </button>
                  ) : null}
                  <span className="tabular-nums rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-medium text-[#475569]">
                    {t.ticketBar.endsIn}{" "}
                    {isTh ? countdown.formattedTh : countdown.formatted}
                  </span>
                </div>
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
                  {/* Top 3 Championship Individual Spotlight Cards (White in Light Mode, Obsidian in Dark Mode) */}
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                    {topThreeBosses.map((entry) => {
                      const isChampion = entry.rank === 1;
                      const isSecond = entry.rank === 2;
                      const cardSurface = isChampion
                        ? "gsa-ace-card-1 text-[#0F172A]"
                        : isSecond
                          ? "gsa-ace-card-2 text-[#0F172A]"
                          : "gsa-ace-card-3 text-[#0F172A]";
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
                      const bossDelta = bossRankDeltas[entry.uid] ?? 0;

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
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                revealSectionArrows(
                                  "bossWeekly",
                                  Object.keys(bossRankDeltas).length > 0,
                                );
                              }}
                              className="flex cursor-pointer items-center gap-1.5"
                            >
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
                              {visibleArrowSections.bossWeekly && bossDelta !== 0 ? (
                                <span
                                  className={`gsa-card-rise tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                    bossDelta > 0
                                      ? "bg-[#E6F4EA] text-[#137333]"
                                      : "bg-[#FCE8E6] text-[#C5221F]"
                                  }`}
                                >
                                  {bossDelta > 0 ? `▲ +${bossDelta}` : `▼ ${bossDelta}`}
                                </span>
                              ) : null}
                            </div>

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
                                aria-label={isTh ? "แชร์ตาราง Top 10 ลง IG Story" : "Share Top 10 to IG Story"}
                                title={isTh ? "แชร์ตาราง Top 10 ลง IG Story" : "Share Top 10 to IG Story"}
                                onClick={() => {
                                  const storyRows: StoryLeaderboardRow[] = topBosses
                                    .slice(0, 10)
                                    .map((b) => ({
                                      rank: b.rank,
                                      name: b.nickname,
                                      subtitle:
                                        formatUniversityCompact(b.university, locale) ||
                                        b.university ||
                                        b.gsa_id,
                                      score: b.weekly_buzz_more,
                                      avatarUrl: resolveAvatarUrl(b.uid, b.avatar_url),
                                      isHighlight: b.uid === entry.uid,
                                    }));
                                  openStoryModal({
                                    kind: "LEADERBOARD",
                                    eyebrow: `WEEK ${campaignWeek} LEAGUE TOP 10`,
                                    headline: `#${entry.rank} ${entry.nickname} · ${entry.weekly_buzz_more.toLocaleString()} PTS`,
                                    subline: `${entry.weekly_honey_earned} Honey · ${entry.weekly_support_count} Buzzes`,
                                    name: entry.nickname,
                                    university: entry.university || "GSA Thailand",
                                    gsaId: entry.gsa_id,
                                    avatarUrl: resolveAvatarUrl(entry.uid, entry.avatar_url),
                                    streakCount: entry.is_self
                                      ? habitState.streakCount
                                      : entry.streak_count,
                                    badges: badges.map((b) => (isTh ? b.titleTh : b.titleEn)),
                                    leaderboardRows: storyRows,
                                    communityMembersCount: Math.max(
                                      prestige.totalMemberCount,
                                      directory.length,
                                    ),
                                    communityCampusesCount: topUniversities.length,
                                    shareUrl: entry.gsa_id
                                      ? `gsa-buzz-thailand.vercel.app/u/${entry.gsa_id}`
                                      : "gsa-buzz-thailand.vercel.app",
                                  });
                                }}
                                className="taste-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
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
                              seatNumber={resolveSeatNumber(
                                entry.uid,
                                entry.founding_seat_number,
                              )}
                              highlight={isChampion ? "gold" : entry.is_self ? "blue" : "none"}
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="thai-safe truncate text-base font-bold text-[#0F172A]">
                                  {entry.nickname}
                                </p>
                                <FrameFlairBadge
                                  frame={resolvedFrameId}
                                  seatNumber={resolveSeatNumber(
                                    entry.uid,
                                    entry.founding_seat_number,
                                  )}
                                  locale={locale}
                                />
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
                              <p className="tabular-nums truncate text-xs text-[#64748B]">
                                {entry.gsa_id}
                                {compactUni ? ` · ${compactUni}` : ""}
                              </p>
                              {frameDef &&
                              resolvedFrameId !== "founding-100" &&
                              resolvedFrameId !== "throne-sovereign" &&
                              resolvedFrameId !== "squad-recruiter" ? (
                                <span className="thai-safe mt-1 inline-block rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#475569]">
                                  {isTh ? frameDef.nameTh : frameDef.nameEn}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          {badges.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {badges.map((b) => (
                                <AchievementShowcasePill
                                  key={b.id}
                                  badge={b}
                                  locale={locale}
                                  size="xs"
                                  maxChars={13}
                                />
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

                          <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs">
                            <span className="tabular-nums inline-flex items-center gap-1.5 font-bold text-[#9A4A00]">
                              <HoneyIcon className="h-3.5 w-3.5" />
                              <span>
                                {entry.weekly_honey_earned} {t.community.honeyUnit}
                              </span>
                            </span>
                            <span className="tabular-nums inline-flex items-center gap-1 font-bold text-[#1A73E8]">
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
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          revealSectionArrows(
                            "bossWeekly",
                            Object.keys(bossRankDeltas).length > 0,
                          )
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            revealSectionArrows(
                              "bossWeekly",
                              Object.keys(bossRankDeltas).length > 0,
                            );
                          }
                        }}
                        className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs font-medium text-[#64748B]"
                      >
                        <span>{t.community.ranks4To10}</span>
                        <span className="thai-safe text-[11px] text-[#64748B]">
                          {isTh ? "แตะเลขลำดับดู ▲▼" : "Tap rank for ▲▼"}
                        </span>
                      </div>
                      <ul className="divide-y divide-[#F1F5F9]" role="list">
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
                          const resolvedFrameId = resolveFrame(
                            entry.uid,
                            entry.avatar_frame,
                          );
                          const seatNum = resolveSeatNumber(
                            entry.uid,
                            entry.founding_seat_number,
                          );
                          const matchedDirMember = directory.find(
                            (m) => m.uid === entry.uid,
                          );
                          const delta = bossRankDeltas[entry.uid] ?? 0;
                          const offsetPx =
                            delta !== 0
                              ? Math.max(-132, Math.min(132, delta * 44))
                              : 0;
                          const rowStyle: React.CSSProperties | undefined =
                            delta !== 0 && flipPhase === "offset"
                              ? {
                                  transform: `translateY(${offsetPx}px)`,
                                  transition: "none",
                                }
                              : delta !== 0 && flipPhase === "settling"
                                ? {
                                    transform: "translateY(0px)",
                                    transition:
                                      "transform 850ms cubic-bezier(0.22, 1, 0.36, 1)",
                                  }
                                : undefined;

                          return (
                            <li
                              key={entry.uid}
                              style={rowStyle}
                              onClick={() => {
                                if (matchedDirMember) {
                                  void handleOpenMemberProfile(matchedDirMember);
                                }
                              }}
                              className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors ${
                                matchedDirMember
                                  ? "cursor-pointer hover:bg-[#F8FAFC]"
                                  : ""
                              } ${entry.is_self ? "bg-[#EFF6FF]" : "bg-white"} ${
                                delta > 0 ? "gsa-rank-climb-flash" : ""
                              }`}
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                                <div
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    revealSectionArrows(
                                      "bossWeekly",
                                      Object.keys(bossRankDeltas).length > 0,
                                    );
                                  }}
                                  className="flex w-10 shrink-0 cursor-pointer flex-col items-center gap-0.5"
                                >
                                  <span className="tabular-nums text-sm font-bold text-[#475569]">
                                    #{entry.rank}
                                  </span>
                                  {visibleArrowSections.bossWeekly && delta !== 0 ? (
                                    <span
                                      className={`gsa-card-rise tabular-nums rounded-full px-1 py-0.5 text-[9px] font-bold leading-none ${
                                        delta > 0
                                          ? "bg-[#E6F4EA] text-[#137333]"
                                          : "bg-[#FCE8E6] text-[#C5221F]"
                                      }`}
                                    >
                                      {delta > 0 ? `▲ +${delta}` : `▼ ${delta}`}
                                    </span>
                                  ) : null}
                                </div>

                                <div className="py-1">
                                  <UserAvatar
                                    src={resolveAvatarUrl(entry.uid, entry.avatar_url)}
                                    name={entry.nickname}
                                    size="md"
                                    frame={resolvedFrameId}
                                    seatNumber={seatNum}
                                    highlight={entry.is_self ? "blue" : "none"}
                                  />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="thai-safe truncate text-sm font-bold text-[#0F172A]">
                                      {entry.nickname}
                                    </span>
                                    {entry.is_self ? (
                                      <span className="rounded-full bg-[#1A73E8] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                        {t.community.youBadge}
                                      </span>
                                    ) : null}
                                    <FrameFlairBadge
                                      frame={resolvedFrameId}
                                      seatNumber={seatNum}
                                      locale={locale}
                                    />
                                    {rowStreak > 0 ? (
                                      <span className="tabular-nums inline-flex items-center gap-0.5 rounded-md bg-[#FCE8E6] px-1.5 py-0.5 text-[10px] font-semibold text-[#C5221F]">
                                        <Flame className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                                        <span>{rowStreak}</span>
                                      </span>
                                    ) : null}
                                  </div>
                                  <p className="tabular-nums truncate text-xs text-[#64748B]">
                                    {entry.gsa_id}
                                    {compactUni ? ` · ${compactUni}` : ""}
                                  </p>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                <span className="tabular-nums inline-flex items-center gap-1 rounded-lg bg-[#FEF7E0] px-2.5 py-1 text-xs font-semibold text-[#B45309]">
                                  <HoneyIcon className="h-3 w-3" />
                                  <span>{entry.weekly_honey_earned}</span>
                                </span>
                                <span className="tabular-nums inline-flex items-center gap-1 rounded-lg bg-[#E8F0FE] px-2.5 py-1 text-xs font-semibold text-[#1A73E8]">
                                  <BuzzBoltIcon className="h-3 w-3" />
                                  <span>{entry.weekly_buzz_more.toLocaleString()}</span>
                                </span>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : null}

                  {selfOutsideTopTen ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1A73E8]/30 bg-[#E8F0FE] p-4 text-[#174EA6]">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="tabular-nums rounded-lg bg-white px-3 py-1 text-sm font-semibold">
                          #{selfOutsideTopTen.rank}
                        </span>
                        <UserAvatar
                          src={resolveAvatarUrl(
                            selfOutsideTopTen.uid,
                            selfOutsideTopTen.avatar_url,
                          )}
                          name={selfOutsideTopTen.nickname}
                          size="md"
                          frame={equippedFrame}
                          seatNumber={resolveSeatNumber(
                            selfOutsideTopTen.uid,
                            selfOutsideTopTen.founding_seat_number,
                          )}
                          highlight="blue"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="thai-safe truncate text-sm font-semibold">
                              {selfOutsideTopTen.nickname} ({t.community.youBadge})
                            </p>
                            <FrameFlairBadge
                              frame={equippedFrame}
                              seatNumber={resolveSeatNumber(
                                selfOutsideTopTen.uid,
                                selfOutsideTopTen.founding_seat_number,
                              )}
                              locale={locale}
                            />
                          </div>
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
                      const bossFrame = resolveFrame(row.boss_user_id);
                      const bossSeat = resolveSeatNumber(row.boss_user_id);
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
                                frame={bossFrame}
                                seatNumber={bossSeat}
                                highlight="gold"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="thai-safe truncate font-semibold text-[#0F172A]">
                                    {row.boss_nickname}
                                  </p>
                                  <FrameFlairBadge
                                    frame={bossFrame}
                                    seatNumber={bossSeat}
                                    locale={locale}
                                  />
                                </div>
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1A73E8]/25 bg-[#E8F0FE] px-4 py-3 text-xs font-medium text-[#174EA6]">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 shrink-0 stroke-[2]" aria-hidden="true" />
                <span>
                  {locale === "th"
                    ? `Season Grand University War (สะสมตั้งแต่ Week 1 ถึง Week ${campaignWeek}) — รวมคะแนน season_buzz_more ของสมาชิกทุกสถาบัน`
                    : `Cumulative Season University War (Week 1 to Week ${campaignWeek}) — aggregated season_buzz_more points across all members.`}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  revealSectionArrows(
                    "uniSeason",
                    Object.keys(seasonRankDeltas).length > 0,
                  )
                }
                className="thai-safe touch-manipulation shrink-0 cursor-pointer rounded-full border border-[#1A73E8]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#174EA6] hover:bg-[#F8FAFC]"
              >
                {quietCheckSections.uniSeason
                  ? isTh
                    ? "อันดับรวมซีซันคงที่ล่าสุด"
                    : "Season ranks steady"
                  : isTh
                    ? "ดูอันดับขยับ ▲▼"
                    : "Peek shifts ▲▼"}
              </button>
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
              <div
                onClick={() =>
                  revealSectionArrows(
                    "uniSeason",
                    Object.keys(seasonRankDeltas).length > 0,
                  )
                }
                title={
                  isTh
                    ? "แตะตารางรวมซีซันเพื่อดูลูกศรอันดับขึ้น/ลงล่าสุด (5 วินาที)"
                    : "Tap Season table to peek at recent rank-shift arrows (5s)"
                }
                className="touch-manipulation cursor-pointer overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white"
              >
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
                        const seasonDelta = seasonRankDeltas[row.university] ?? 0;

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
                              <div className="inline-flex items-center gap-1.5">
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
                                {visibleArrowSections.uniSeason && seasonDelta !== 0 ? (
                                  <span
                                    className={`gsa-card-rise tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                      seasonDelta > 0
                                        ? "bg-[#E6F4EA] text-[#137333]"
                                        : "bg-[#FCE8E6] text-[#C5221F]"
                                    }`}
                                  >
                                    {seasonDelta > 0
                                      ? `▲ +${seasonDelta}`
                                      : `▼ ${seasonDelta}`}
                                  </span>
                                ) : null}
                              </div>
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
            {/* 1-Tap Bulk Cheer All Bar */}
            {(() => {
              void cheerVersion;
              const uncheeredCount = directory.filter(
                (m) =>
                  m.uid &&
                  m.uid !== profile.uid &&
                  !hasCheeredFriendToday(profile.uid, m.uid),
              ).length;
              return (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FBBC04]/50 bg-[#FEF7E0]/75 px-4 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBBC04] text-[#451A03] shadow-xs">
                      <Heart className="h-5 w-5 fill-current stroke-[2]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="thai-safe text-sm font-bold text-[#0F172A]">
                        {isTh
                          ? "ส่งกำลังใจให้เพื่อนทั้งรุ่นทีเดียว!"
                          : "Cheer All Ambassadors in One Tap!"}
                      </p>
                      <p className="thai-safe text-xs text-[#475569]">
                        {isTh
                          ? "คุณรับทันทีสูงสุด +25 แต้ม/วัน · เพื่อนทุกคนเจอข้อความในกล่องจดหมาย + รับ +3 แต้มไปรดน้ำต้นไม้ Buzz Tree 🌳"
                          : "Earn up to +25 pts/day instantly · Every peer gets an Inbox cheer + 3 pts & Buzz Tree fertilizer 🌳"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={cheeringAll || uncheeredCount === 0}
                    onClick={() => void handleCheerAll()}
                    className={`taste-btn thai-safe inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-bold transition-all active:scale-95 ${
                      uncheeredCount > 0
                        ? "bg-[#0F172A] text-white hover:bg-[#1E293B]"
                        : "cursor-not-allowed bg-[#E6F4EA] text-[#137333]"
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 stroke-[2.2] ${
                        uncheeredCount > 0 ? "text-[#FBBC04]" : "fill-current text-[#188038]"
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      {cheeringAll
                        ? isTh
                          ? "กำลังส่งกำลังใจให้ทุกคน..."
                          : "Sending cheers..."
                        : uncheeredCount > 0
                          ? isTh
                            ? `ส่งกำลังใจให้ทุกคน (${uncheeredCount} คน)`
                            : `Cheer Everyone (${uncheeredCount})`
                          : isTh
                            ? "ส่งกำลังใจครบทุกคนแล้ววันนี้ ✓"
                            : "Cheered everyone today ✓"}
                    </span>
                  </button>
                </div>
              );
            })()}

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
                            seatNumber={resolveSeatNumber(
                              member.uid,
                              member.founding_seat_number,
                            )}
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="thai-safe truncate text-sm font-bold text-[#0F172A]">
                                {member.nickname}
                              </p>
                              <FrameFlairBadge
                                frame={resolveFrame(member.uid, member.avatar_frame)}
                                seatNumber={resolveSeatNumber(
                                  member.uid,
                                  member.founding_seat_number,
                                )}
                                locale={locale}
                              />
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
                          <div className="flex flex-wrap items-center gap-1.5">
                            {badges.slice(0, 3).map((b) => (
                              <AchievementShowcasePill
                                key={b.id}
                                badge={b}
                                locale={locale}
                                size="xs"
                                maxChars={11}
                              />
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
        const modalFrame = resolveFrame(modalMember.uid, modalMember.avatar_frame);
        const modalSeat = resolveSeatNumber(
          modalMember.uid,
          modalMember.founding_seat_number,
        );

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
                    frame={modalFrame}
                    seatNumber={modalSeat}
                    highlight={modalIsSelf ? "blue" : "gold"}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="thai-safe truncate text-lg font-bold text-[#0F172A]">
                        {modalMember.nickname}
                      </h2>
                      <FrameFlairBadge
                        frame={modalFrame}
                        seatNumber={modalSeat}
                        locale={locale}
                      />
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
                        <AchievementShowcasePill
                          key={b.id}
                          badge={b}
                          locale={locale}
                          size="md"
                          showRarityDot
                        />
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
          setLiveLeaderboards((prev) => ({
            ...next,
            territoryMap: next.territoryMap ?? prev.territoryMap,
          }));
          setHallOfFame(next.weeklyHallOfFame);
        }}
        onHallOfFameUpdated={setHallOfFame}
        onRefreshAppData={refreshAppData}
      />
    </div>
  );
}
