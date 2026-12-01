"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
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
  HelpCircle,
  Lightbulb,
  Lock,
  Mail,
  MessageSquareQuote,
  Pin,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Target,
  Ticket,
  TreePine,
  Trophy,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  activateSpotlightAction,
  fetchBuzzQueueAction,
  fetchWaveFeedAction,
} from "@/app/actions";
import { DailyQuestsBar } from "@/components/habits/DailyQuestsBar";
import { useLocale } from "@/components/i18n/LocaleContext";
import { HoneyIcon, PlatformIcon } from "@/components/icons/PlatformIcons";
import { RivalAlertStrip } from "@/components/shared/RivalAlertStrip";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  BUZZ_PIN_COOLDOWN_HOURS,
  MAX_DAILY_SKIPS,
  MIN_WATCH_DURATION_SEC,
  SPOTLIGHT_COST_HONEY,
  VIP_PIN_GUARANTEED_BUZZES,
  formatRelativeBangkok,
  getBuzzPinBountyTier,
  getClipVideoLinks,
  getClipWave,
  getWaveMeta,
  isBountyClip,
  isRetroClip,
  platformLabel,
} from "@/lib/buzz";
import {
  activateFreeGachaVipPin,
  activateLocalVipPin,
  consumeGachaBoostOnBuzz,
  decrementLocalVipPin,
  getBuzzPinCooldownStatus,
  getDailySkippedIds,
  getLocalSupportedClipIds,
  getLocalVipPin,
  mergeUniversitiesWithLocalPoints,
  recordDailySkip,
  recordKingDethrone,
  recordRetroRescue,
  recordShadowClipBuzz,
  saveLocalBuzz,
  shadowClipToWaveClipItem,
  type LocalVipPinEntry,
} from "@/lib/local-backup";
import { computeRivalAlert } from "@/lib/shadow-codec";
import type { DailyKingInfo } from "@/lib/scoring";
import { formatUniversityCompact } from "@/lib/universities";
import type {
  ClipItem,
  SpotlightClipItem,
  SupportKudosItem,
  SupportSource,
  UniversityRankingEntry,
  WaveClipItem,
  WaveNumber,
} from "@/types/buzz";
import { SquadReferralButton } from "@/components/shared/SquadReferralButton";
import { getBuzzTreeStage } from "@/components/shared/CommunityBuzzTree";
import { BuzzerHiveBar, type UniversityStanding } from "./BuzzerHiveBar";
import { ClipQueueCard } from "./ClipQueueCard";
import { FirstTimeGuideModal } from "./FirstTimeGuideModal";
import { appendClipComment } from "./ClipSocial";
import { KudosDrawer, type ConfirmBuzzSuccessPayload } from "./KudosDrawer";
import { TicketStatusBar } from "./TicketStatusBar";

export interface BuzzHubClientProps {
  initialQueue: ClipItem[];
  initialSpotlight: SpotlightClipItem | null;
  initialSpotlightQueue?: SpotlightClipItem[];
  initialWaveFeed: WaveClipItem[];
  initialRecentKudos: SupportKudosItem[];
  initialTotalBuzzes?: number;
  initialUniversityStanding?: UniversityStanding | null;
  initialTopUniversities?: UniversityRankingEntry[];
  initialDailyKing?: DailyKingInfo | null;
  initialTopUniversityName?: string | null;
  initialHelperScoreByUid?: Record<string, number>;
  initialSupportedClipIds?: string[];
  weekId: string;
}

type WaveFilterValue = "ALL" | "1" | "2" | "3" | "4";

export function BuzzHubClient({
  initialQueue,
  initialSpotlight,
  initialSpotlightQueue = [],
  initialWaveFeed,
  initialRecentKudos,
  initialTotalBuzzes = 0,
  initialUniversityStanding = null,
  initialTopUniversities = [],
  initialDailyKing = null,
  initialTopUniversityName = null,
  initialHelperScoreByUid = {},
  initialSupportedClipIds = [],
  weekId,
}: BuzzHubClientProps) {
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const {
    profile,
    setProfile,
    prestige,
    wallet,
    setWallet,
    habitState,
    refreshHabitState,
    shadowClips,
    refreshShadowClips,
    openStoryModal,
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
  const [spotlightQueue, setSpotlightQueue] = useState<LocalVipPinEntry[]>(() => {
    const rawList =
      initialSpotlightQueue.length > 0
        ? initialSpotlightQueue
        : initialSpotlight
          ? [initialSpotlight]
          : [];
    const seen = new Set<string>();
    const entries: LocalVipPinEntry[] = [];
    for (const s of rawList) {
      if (!s?.clip_id || seen.has(s.clip_id)) continue;
      seen.add(s.clip_id);
      entries.push({
        clip: s,
        vip_buzz_remaining: Math.max(
          1,
          VIP_PIN_GUARANTEED_BUZZES - Math.min(VIP_PIN_GUARANTEED_BUZZES - 1, s.buzz_count ?? 0),
        ),
        activated_at: s.created_at,
      });
    }
    return entries;
  });
  const [buzzPinInfoOpen, setBuzzPinInfoOpen] = useState(false);
  const [cooldownTick, setCooldownTick] = useState(0);
  const [supportedClipIdList, setSupportedClipIdList] = useState<string[]>(
    initialSupportedClipIds,
  );
  const [dailyKing, setDailyKing] = useState<DailyKingInfo | null>(
    initialDailyKing,
  );
  const [waveFilter, setWaveFilter] = useState<WaveFilterValue>("ALL");
  const [retroOnly, setRetroOnly] = useState(false);
  const [myClipsOnly, setMyClipsOnly] = useState(false);
  const [showCompletedHistory, setShowCompletedHistory] = useState(false);
  const [waveClips, setWaveClips] = useState<WaveClipItem[]>(initialWaveFeed);
  const [isWaveLoading, setIsWaveLoading] = useState(false);

  const [recentKudos] = useState<SupportKudosItem[]>(initialRecentKudos);
  const [selectedBuzzTarget, setSelectedBuzzTarget] = useState<{
    clip: ClipItem;
    watchDurationSec: number;
    source: SupportSource;
  } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [quickStartDismissed, setQuickStartDismissed] = useState(false);
  const focusStageRef = useRef<HTMLElement | null>(null);

  // Inline 2-step confirmation for Fair 10-Buzz Pin activation
  const [confirmSpotlightClipId, setConfirmSpotlightClipId] = useState<
    string | null
  >(null);
  const [activatingClipId, setActivatingClipId] = useState<string | null>(null);

  const skippedIdsRef = useRef<Set<string>>(new Set());
  const supportedIdsRef = useRef<Set<string>>(new Set(initialSupportedClipIds));
  const [dailySkippedIds, setDailySkippedIds] = useState<string[]>([]);
  const [skippedCount, setSkippedCount] = useState(0);

  // Keep Hub clips, spotlight queue, total buzzes, and supported clip IDs 100% in sync
  // whenever Next.js router.refresh() delivers fresh Supabase rows (e.g. after submitting a clip).
  useEffect(() => {
    const skipSet = new Set(skippedIdsRef.current);
    const serverSupportedSet = new Set(initialSupportedClipIds);
    supportedIdsRef.current = serverSupportedSet;
    setSupportedClipIdList(initialSupportedClipIds);
    setQueue(
      initialQueue.filter(
        (c) => !serverSupportedSet.has(c.clip_id) && !skipSet.has(c.clip_id),
      ),
    );
    setWaveClips(initialWaveFeed);
    setTotalBuzzes(initialTotalBuzzes);
    setDailyKing(initialDailyKing);

    const rawList =
      initialSpotlightQueue.length > 0
        ? initialSpotlightQueue
        : initialSpotlight
          ? [initialSpotlight]
          : [];
    const seen = new Set<string>();
    const entries: LocalVipPinEntry[] = [];
    for (const s of rawList) {
      if (!s?.clip_id || seen.has(s.clip_id)) continue;
      seen.add(s.clip_id);
      entries.push({
        clip: s,
        vip_buzz_remaining: Math.max(
          1,
          VIP_PIN_GUARANTEED_BUZZES -
            Math.min(VIP_PIN_GUARANTEED_BUZZES - 1, s.buzz_count ?? 0),
        ),
        activated_at: s.created_at,
      });
    }
    setSpotlightQueue(entries);
  }, [
    initialQueue,
    initialWaveFeed,
    initialSpotlight,
    initialSpotlightQueue,
    initialTotalBuzzes,
    initialDailyKing,
    initialSupportedClipIds,
  ]);

  useEffect(() => {
    try {
      const seenKey = `gsa_buzz_guide_seen_v1:${profile.uid}`;
      const hasHelped =
        initialSupportedClipIds.length > 0 ||
        wallet.weekly_buzz_earned > 0 ||
        wallet.daily_buzz_count > 0 ||
        (profile.total_supports_all_time ?? 0) > 0;
      if (!hasHelped && window.localStorage.getItem(seenKey) !== "1") {
        setGuideOpen(true);
      }
    } catch {
      // ignore
    }
    const savedSkips = getDailySkippedIds(profile.uid);
    const savedVip = getLocalVipPin(profile.uid);

    savedSkips.forEach((id) => skippedIdsRef.current.add(id));
    setDailySkippedIds(savedSkips);
    setSkippedCount(savedSkips.length);

    if (savedVip) {
      setSpotlightQueue((prev) => {
        if (prev.some((p) => p.clip.clip_id === savedVip.clip.clip_id)) {
          return prev;
        }
        return [savedVip, ...prev];
      });
    }

    if (savedSkips.length > 0) {
      const skipSet = new Set(savedSkips);
      setQueue((prev) => prev.filter((c) => !skipSet.has(c.clip_id)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.uid]);

  const supportedSet = useMemo(
    () => new Set(supportedClipIdList),
    [supportedClipIdList],
  );

  // Strict Fair Rotation Queue:
  // 1) NEVER show user's own pinned clip on their top Buzz Pin feed slot
  // 2) NEVER show any clip the user has already supported
  // 3) Cap visible UI strictly to 1 slot so main Wave 1 feed is NEVER buried
  const peerBuzzPinQueue = useMemo(
    () =>
      spotlightQueue.filter(
        (p) =>
          p.vip_buzz_remaining > 0 &&
          p.clip.creator_uid !== profile.uid &&
          !supportedSet.has(p.clip.clip_id),
      ),
    [spotlightQueue, profile.uid, supportedSet],
  );

  const activePeerBuzzPin = peerBuzzPinQueue[0] ?? null;

  const myActiveBuzzPin = useMemo(
    () =>
      spotlightQueue.find(
        (p) => p.vip_buzz_remaining > 0 && p.clip.creator_uid === profile.uid,
      ) ?? null,
    [spotlightQueue, profile.uid],
  );

  const pinCooldown = useMemo(() => {
    void cooldownTick;
    return getBuzzPinCooldownStatus(profile.uid);
  }, [profile.uid, cooldownTick]);

  // Unlimited daily grind — never capped at 6/day
  const isDailyCapped = false;
  const skipsRemainingToday = Math.max(
    0,
    MAX_DAILY_SKIPS - dailySkippedIds.length,
  );
  const topUniLower = (initialTopUniversityName ?? "").trim().toLowerCase();
  const isPriorityUniClip = (clip: ClipItem) =>
    Boolean(
      topUniLower &&
        clip.creator_university.trim().toLowerCase() === topUniLower,
    );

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

  const handleSkipFocusClip = async (clipToSkip?: ClipItem) => {
    if (!clipToSkip) return;
    if (skipsRemainingToday <= 0) {
      showToast(
        isTh
          ? "ใช้สิทธิ์ข้ามคลิปครบ 2 ครั้งวันนี้แล้ว (ป้องกันการเลือกข้ามคิว)"
          : "Daily skip limit reached (2/2) to keep the queue fair.",
        "warning",
      );
      return;
    }

    const updatedSkips = recordDailySkip(profile.uid, clipToSkip.clip_id);
    skippedIdsRef.current.add(clipToSkip.clip_id);
    setDailySkippedIds(updatedSkips);
    setSkippedCount(updatedSkips.length);
    setQueue((prev) => prev.filter((c) => c.clip_id !== clipToSkip.clip_id));

    showToast(
      isTh
        ? `ข้ามคลิปแล้ว (เหลือสิทธิ์ข้าม ${Math.max(0, MAX_DAILY_SKIPS - updatedSkips.length)}/2 วันนี้)`
        : `Skipped clip (${Math.max(0, MAX_DAILY_SKIPS - updatedSkips.length)}/2 skips left today)`,
      "info",
    );
  };

  const handleResetSkipped = async () => {
    skippedIdsRef.current.clear();
    setSkippedCount(0);
    await loadQueue(Array.from(supportedIdsRef.current));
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
    setSupportedClipIdList(Array.from(supportedIdsRef.current));
    skippedIdsRef.current.delete(confirmedClip.clip_id);

    const matchedBuzzPin =
      peerBuzzPinQueue.find((p) => p.clip.clip_id === confirmedClip.clip_id) ??
      null;
    const buzzPinTier = matchedBuzzPin
      ? getBuzzPinBountyTier(matchedBuzzPin.vip_buzz_remaining)
      : null;

    const isBounty = isBountyClip(confirmedClip);
    const baseFromServer = result.buzz_more_awarded || (isBounty ? 15 : 10);
    const baseAwardedPts = buzzPinTier
      ? Math.max(baseFromServer, buzzPinTier.totalPoints)
      : baseFromServer;
    const gachaBoost = consumeGachaBoostOnBuzz(profile.uid);
    const awardedPts = gachaBoost.boosted ? baseAwardedPts * 2 : baseAwardedPts;

    // Persist Buzz Pin overflow bonus points to server leaderboard too (zero-migration sync)
    if (buzzPinTier && buzzPinTier.bonusPoints > 0) {
      const bonusDelta = Math.max(0, awardedPts - baseFromServer);
      if (bonusDelta > 0) {
        fetch("/api/points/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ delta: bonusDelta }),
        }).catch(() => {});
      }
    }

    const postedMessage = (result.kudos_message ?? "").trim();
    const nowIso = new Date().toISOString();

    saveLocalBuzz(
      profile.uid,
      {
        clip_id: confirmedClip.clip_id,
        kudos_message: postedMessage,
        week_id: wallet.week_id,
        bangkok_date: wallet.bangkok_date,
        buzz_more_awarded: awardedPts,
        created_at: nowIso,
      },
      profile.university,
    );

    if (postedMessage.length > 0) {
      appendClipComment(confirmedClip.clip_id, {
        support_id: `buzz-cm-${Date.now()}`,
        clip_id: confirmedClip.clip_id,
        supporter_uid: profile.uid,
        supporter_name:
          profile.nickname || profile.email.split("@")[0] || "Ambassador",
        supporter_gsa_id: profile.gsa_id || "",
        supporter_university: profile.university || null,
        supporter_avatar_url: profile.avatar_url || null,
        creator_uid: confirmedClip.creator_uid,
        week_id: wallet.week_id,
        kudos_message: postedMessage,
        created_at: nowIso,
      });
    }

    const nextDailyCount = Math.max(
      wallet.daily_buzz_count + 1,
      result.daily_buzz_count,
    );

    if (isRetroClip(confirmedClip, wallet.current_campaign_week)) {
      recordRetroRescue(profile.uid);
    }

    if (!dailyKing || nextDailyCount > dailyKing.daily_count) {
      if (dailyKing && dailyKing.uid !== profile.uid) {
        recordKingDethrone(profile.uid);
      }
      setDailyKing({
        uid: profile.uid,
        nickname: profile.nickname ?? profile.email.split("@")[0] ?? "Ambassador",
        gsa_id: profile.gsa_id ?? "",
        university: profile.university ?? "",
        avatar_url: profile.avatar_url ?? null,
        daily_count: nextDailyCount,
        all_time_count: Math.max(
          (profile.total_supports_all_time ?? 0) + 1,
          nextDailyCount,
        ),
        latest_clip: myClips[0] ?? dailyKing?.latest_clip ?? null,
      });
    }

    if (matchedBuzzPin) {
      decrementLocalVipPin(profile.uid, confirmedClip.clip_id);
      setSpotlightQueue((prev) =>
        prev
          .map((p) =>
            p.clip.clip_id === confirmedClip.clip_id
              ? { ...p, vip_buzz_remaining: Math.max(0, p.vip_buzz_remaining - 1) }
              : p,
          )
          .filter((p) => p.vip_buzz_remaining > 0),
      );
    }

    if (confirmedClip.is_shadow_boost) {
      recordShadowClipBuzz(confirmedClip.clip_id, {
        supporter_name:
          profile.nickname || profile.email.split("@")[0] || "GSA Friend",
        supporter_university: profile.university || "GSA Thailand",
        supporter_avatar_url: profile.avatar_url || null,
        kudos_message: isTh
          ? "แวะมาช่วยดู กดไลก์ และส่ง Buzz ให้กำลังใจแล้วนะ!"
          : "Watched, liked, and sent a Buzz to support your clip!",
      });
      refreshShadowClips();
    }

    const prevUnlocked = ticketSummary.unlockedCount;
    setTotalBuzzes((prev) => prev + 1);
    const nextWeeklyBuzz = Math.max(
      wallet.weekly_buzz_earned + 1,
      result.weekly_support_count,
    );
    setWeeklySupportCount((prev) =>
      Math.max(prev + 1, nextWeeklyBuzz),
    );
    setProfile({
      ...profile,
      daily_buzz_count: nextDailyCount,
      weekly_buzz_earned: nextWeeklyBuzz,
      total_supports_all_time: Math.max(
        (profile.total_supports_all_time ?? 0) + 1,
        nextWeeklyBuzz,
        nextDailyCount,
      ),
    });
    setWallet((prev) => {
      const resolvedWeekly = Math.max(
        prev.weekly_buzz_earned + 1,
        result.weekly_support_count,
      );
      const nextBacklogUnlockedCount =
        1 +
        (resolvedWeekly >= 2 ? 1 : 0) +
        (resolvedWeekly >= 4 ? 1 : 0);
      return {
        ...prev,
        daily_buzz_count: nextDailyCount,
        daily_buzz_limit: result.daily_buzz_limit,
        weekly_buzz_earned: resolvedWeekly,
        weekly_buzz_more: Math.max(
          result.weekly_buzz_more || 0,
          prev.weekly_buzz_more + awardedPts,
        ),
        season_buzz_more: Math.max(
          result.season_buzz_more || 0,
          prev.season_buzz_more + awardedPts,
        ),
        backlog_unlocked_tickets: nextBacklogUnlockedCount,
        backlog_unlocked:
          prev.backlog_submitted_this_week < nextBacklogUnlockedCount,
      };
    });
    setSelectedBuzzTarget(null);

    const remaining = queue.filter((c) => c.clip_id !== confirmedClip.clip_id);
    setQueue(remaining);

    setWaveClips((prev) =>
      prev.map((c) =>
        c.clip_id === confirmedClip.clip_id
          ? {
              ...c,
              buzz_count: Math.max(c.buzz_count + 1, result.buzz_count),
              wave_number: getClipWave(
                Math.max(c.buzz_count + 1, result.buzz_count),
              ),
              is_supported_by_me: true,
            }
          : c,
      ),
    );

    const boostSuffix = gachaBoost.boosted
      ? isTh
        ? ` · กาชาบูสต์ x2 (เหลือ ${gachaBoost.remaining})`
        : ` · Gacha 2x (${gachaBoost.remaining} left)`
      : "";
    const buzzMoreBadge = buzzPinTier
      ? isTh
        ? `+${awardedPts} pts (โบนัสกดไว Buzz Pin!)${boostSuffix}`
        : `+${awardedPts} pts (Buzz Pin Speed Bonus!)${boostSuffix}`
      : isBounty
        ? `+${awardedPts} pts (2x Bounty)${boostSuffix}`
        : result.is_retro_bonus
          ? `+${awardedPts} pts (1.5x Retro)${boostSuffix}`
          : `+${awardedPts} pts${boostSuffix}`;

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
      showToast(
        isTh
          ? `ส่ง Buzz สำเร็จ · ${buzzMoreBadge} เข้าคะแนนมหาลัย`
          : `Buzz sent · ${buzzMoreBadge} credited to your university`,
        "success",
      );
    }

    refreshHabitState();
    refreshAppData();
  };

  const handleUseFreeGachaVipPin = (clip: ClipItem) => {
    if (myActiveBuzzPin) {
      showToast(
        isTh
          ? "คุณมีคลิปที่กำลังปักหมุด Buzz Pin อยู่แล้ว (กติกาแฟร์ปักได้ทีละ 1 คลิป)"
          : "You already have an active Buzz Pin (fair limit: 1 clip at a time)",
        "warning",
      );
      return;
    }
    if (!pinCooldown.canPin) {
      showToast(
        isTh
          ? `ติด Cooldown แฟร์เพลย์ · ปักหมุด Buzz Pin รอบถัดไปได้ในอีก ${pinCooldown.hoursRemaining} ชม. ${pinCooldown.minutesRemaining} นาที`
          : `Fair-play cooldown active · next Buzz Pin available in ${pinCooldown.hoursRemaining}h ${pinCooldown.minutesRemaining}m`,
        "warning",
      );
      return;
    }
    const activated = activateFreeGachaVipPin(profile.uid, clip);
    if (!activated) return;
    setSpotlightQueue((prev) => [
      activated,
      ...prev.filter((p) => p.clip.clip_id !== activated.clip.clip_id),
    ]);
    setCooldownTick((n) => n + 1);
    refreshHabitState();
    showToast(
      isTh
        ? "เปิด Buzz Pin ฟรีสำเร็จ! เพื่อนที่มากดช่วยก่อนจะได้โบนัสแต้มล้น (ซ่อนจากหน้าฟีดตัวเองอัตโนมัติ)"
        : "Free Buzz Pin active! Fast helpers earn overflow bonus points (hidden from your own feed).",
      "success",
    );
  };

  const handleActivateSpotlight = async (clip: ClipItem) => {
    if (activatingClipId) return;
    if (myActiveBuzzPin) {
      showToast(
        isTh
          ? "คุณมีคลิปที่กำลังปักหมุด Buzz Pin อยู่แล้ว (ปักได้ทีละ 1 คลิปเพื่อความแฟร์)"
          : "You already have an active Buzz Pin (max 1 active clip per ambassador)",
        "warning",
      );
      return;
    }
    if (!pinCooldown.canPin) {
      showToast(
        isTh
          ? `กติกาแฟร์เพลย์ 1 ครั้ง/${BUZZ_PIN_COOLDOWN_HOURS} ชม. · ปักหมุดรอบถัดไปได้ในอีก ${pinCooldown.hoursRemaining} ชม. ${pinCooldown.minutesRemaining} นาที`
          : `Fair-play limit (1 per ${BUZZ_PIN_COOLDOWN_HOURS}h) · available in ${pinCooldown.hoursRemaining}h ${pinCooldown.minutesRemaining}m`,
        "warning",
      );
      return;
    }
    if (wallet.honey_spendable < SPOTLIGHT_COST_HONEY) {
      showToast(t.hub.spotlightNeedHoney, "warning");
      return;
    }
    setActivatingClipId(clip.clip_id);
    const toastId = toast.loading(
      isTh
        ? "กำลังเปิด Buzz Pin การันตี 10 Buzz..."
        : "Activating Fair 10-Buzz Pin...",
    );

    let nextSpendable = Math.max(0, wallet.honey_spendable - SPOTLIGHT_COST_HONEY);
    try {
      const res = await activateSpotlightAction({ clip_id: clip.clip_id });
      if (res.ok && res.data) {
        nextSpendable = res.data.honey_spendable;
      }
    } catch {
      // Fall back smoothly to local Guaranteed 10-Buzz Pin
    }

    setActivatingClipId(null);
    setConfirmSpotlightClipId(null);

    const localPin = activateLocalVipPin(profile.uid, clip);
    setSpotlightQueue((prev) => [
      localPin,
      ...prev.filter((p) => p.clip.clip_id !== localPin.clip.clip_id),
    ]);
    setCooldownTick((n) => n + 1);
    setWallet((prev) => ({
      ...prev,
      honey_spendable: nextSpendable,
    }));

    toast.update(toastId, {
      type: "success",
      title: isTh
        ? "เปิด Buzz Pin สำเร็จ! เพื่อนที่กดช่วย 3 คนแรกจะได้ +20 PTS โบนัสแต้มล้น (ซ่อนจากฟีดตัวเองอัตโนมัติ)"
        : "Buzz Pin active! First 3 fast helpers earn +20 PTS overflow bonus (hidden from your own feed).",
      duration: 5500,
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

  // Merge user's own clips AND unclaimed Shadow Boost clips into waveClips
  const mergedWaveClips = useMemo<WaveClipItem[]>(() => {
    const map = new Map<string, WaveClipItem>();
    for (const c of waveClips) {
      map.set(c.clip_id, {
        ...c,
        is_own_clip: c.is_own_clip || (c.creator_uid === profile.uid && !c.is_shadow_boost),
      });
    }
    for (const sc of shadowClips) {
      if (sc.claimed_by_uid) continue;
      if (!map.has(sc.clip_id)) {
        map.set(
          sc.clip_id,
          shadowClipToWaveClipItem(
            sc,
            weekId,
            profile.uid,
            supportedIdsRef.current,
          ),
        );
      }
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
  }, [waveClips, shadowClips, myClips, profile.uid, weekId]);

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
  const focusQueueList = useMemo<ClipItem[]>(() => {
    const skipSet = new Set(dailySkippedIds);
    const byId = new Map<string, ClipItem>();

    for (const c of queue) {
      if (
        c.creator_uid !== profile.uid &&
        !supportedIdsRef.current.has(c.clip_id) &&
        !skipSet.has(c.clip_id)
      ) {
        byId.set(c.clip_id, c);
      }
    }
    for (const c of mergedWaveClips) {
      if (
        !byId.has(c.clip_id) &&
        c.creator_uid !== profile.uid &&
        !c.is_own_clip &&
        !c.is_supported_by_me &&
        !supportedIdsRef.current.has(c.clip_id) &&
        !skipSet.has(c.clip_id)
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

      const aPrio = isPriorityUniClip(a) ? 0 : 1;
      const bPrio = isPriorityUniClip(b) ? 0 : 1;
      if (aPrio !== bPrio) return aPrio - bPrio;

      const aHelper = initialHelperScoreByUid[a.creator_uid] ?? 0;
      const bHelper = initialHelperScoreByUid[b.creator_uid] ?? 0;
      if (aHelper !== bHelper) return bHelper - aHelper;

      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue, mergedWaveClips, dailySkippedIds, profile.uid, topUniLower]);

  const activePeerPinClipId = activePeerBuzzPin?.clip.clip_id ?? null;
  const dedupedFocusQueue = useMemo(
    () =>
      activePeerPinClipId
        ? focusQueueList.filter((c) => c.clip_id !== activePeerPinClipId)
        : focusQueueList,
    [focusQueueList, activePeerPinClipId],
  );
  const activeFocusClip = dedupedFocusQueue[0] ?? null;
  const upNextPreviewClips = dedupedFocusQueue.slice(1, 5);

  const completedHistoryClips = useMemo(
    () =>
      mergedWaveClips.filter(
        (c) => c.is_supported_by_me || supportedSet.has(c.clip_id),
      ),
    [mergedWaveClips, supportedSet],
  );

  const myUniCompact = formatUniversityCompact(profile.university, locale);
  const liveUniStanding = useMemo(() => {
    if (!initialUniversityStanding && !profile.university) return null;
    return {
      rank: initialUniversityStanding?.rank ?? 0,
      university:
        initialUniversityStanding?.university || profile.university || "",
      weekly_buzz_more: initialUniversityStanding?.weekly_buzz_more ?? 0,
      total_universities: initialUniversityStanding?.total_universities ?? 0,
    };
  }, [initialUniversityStanding, profile.university]);

  const waveFilterOptions: { value: WaveFilterValue; label: string }[] = [
    { value: "ALL", label: t.hub.waveAll },
    { value: "1", label: t.hub.wave1 },
    { value: "2", label: t.hub.wave2 },
    { value: "3", label: t.hub.wave3 },
    { value: "4", label: t.hub.wave4 },
  ];

  const liveTopUniversities = useMemo(
    () =>
      mergeUniversitiesWithLocalPoints(
        profile.uid,
        profile.university,
        initialTopUniversities,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profile.uid, profile.university, initialTopUniversities, wallet.weekly_buzz_more],
  );
  const rivalAlert = useMemo(
    () => computeRivalAlert(liveTopUniversities, profile.university),
    [liveTopUniversities, profile.university],
  );

  const kingShortUni = dailyKing?.university
    ? formatUniversityCompact(dailyKing.university, locale) ||
      dailyKing.university
    : "";
  const isCurrentUserKing = Boolean(dailyKing && dailyKing.uid === profile.uid);

  const totalHelpedCount = Math.max(
    wallet.weekly_buzz_earned,
    wallet.daily_buzz_count,
    profile.total_supports_all_time ?? 0,
    completedHistoryClips.length,
  );

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Row 1: Calm, Minimal Video-First Header (Zero Banner Stack Above the Clip) */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="thai-safe text-xl font-semibold tracking-[-0.02em] text-[#0F172A] sm:text-2xl">
              {isTh ? "ช่วยดันคลิปเพื่อน" : "Focus Queue"}
            </h1>
            {activeFocusClip && isBountyClip(activeFocusClip) ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-xs font-semibold text-[#9A4A00]">
                <Target className="h-3 w-3 stroke-[2.2]" aria-hidden="true" />
                <span>+5 Bounty</span>
              </span>
            ) : null}
          </div>
          <p className="thai-safe mt-0.5 text-xs text-[#64748B] sm:text-sm">
            {isTh
              ? "แตะที่คลิปเพื่อเปิดดูในแอปจริง 25 วิ แล้วกลับมาส่ง Buzz"
              : "Tap the clip to watch 25s in the real app, then confirm your Buzz"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="thai-safe inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          >
            <Lightbulb className="h-3.5 w-3.5 text-[#1A73E8] stroke-[2]" aria-hidden="true" />
            <span>{isTh ? "วิธีเล่น" : "Guide"}</span>
          </button>

          <span className="tabular-nums inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#0F172A]">
            <Zap className="h-3.5 w-3.5 text-[#1A73E8] stroke-[2.2]" aria-hidden="true" />
            <span className="thai-safe">
              {isTh ? `ช่วยแล้ว ${totalHelpedCount} คลิป` : `${totalHelpedCount} helped`}
            </span>
          </span>

          <button
            type="button"
            onClick={() => setShowStatsDrawer((prev) => !prev)}
            aria-expanded={showStatsDrawer}
            className="thai-safe inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#475569] transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
          >
            <Ticket className="h-3.5 w-3.5 shrink-0 text-[#1A73E8] stroke-[2]" aria-hidden="true" />
            <span>
              {ticketSummary.remainingUnlockedCount > 0
                ? isTh
                  ? `ตั๋วพร้อมใช้ ${ticketSummary.remainingUnlockedCount} ใบ`
                  : `${ticketSummary.remainingUnlockedCount} ticket ready`
                : isTh
                  ? "ตั๋ว & สถิติ"
                  : "Tickets & Stats"}
            </span>
            {showStatsDrawer ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          {activeFocusClip ? (
            <button
              type="button"
              disabled={skipsRemainingToday <= 0}
              onClick={() => void handleSkipFocusClip(activeFocusClip)}
              className="thai-safe inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <SkipForward className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span className="tabular-nums">
                {isTh
                  ? `ข้าม (${skipsRemainingToday}/${MAX_DAILY_SKIPS})`
                  : `Skip (${skipsRemainingToday}/${MAX_DAILY_SKIPS})`}
              </span>
            </button>
          ) : null}
        </div>
      </header>

      {/* Expandable Full Ticket & Hive Stats Drawer (Progressive Disclosure — Collapsed by Default) */}
      {showStatsDrawer ? (
        <section
          aria-label={isTh ? "สถานะตั๋วและอันดับมหาลัย" : "Tickets and university rank"}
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

      {/* Slim Owner-Only Status Strip (When YOU have an active Buzz Pin — never blocks your own feed!) */}
      {myActiveBuzzPin ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FBBC04]/60 bg-[#FEF7E0] px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FBBC04] text-[#451A03]">
              <Pin className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
            </span>
            <p className="thai-safe font-semibold text-[#0F172A]">
              {isTh
                ? `Buzz Pin ของคุณกำลังวิ่งอยู่ให้เพื่อนกดรับโบนัส (เหลืออีก ${myActiveBuzzPin.vip_buzz_remaining}/${VIP_PIN_GUARANTEED_BUZZES} Buzz)`
                : `Your Buzz Pin is live for peers (${myActiveBuzzPin.vip_buzz_remaining}/${VIP_PIN_GUARANTEED_BUZZES} Buzzes left)`}
            </p>
            <span className="thai-safe text-[11px] text-[#9A4A00]">
              {isTh
                ? "· ซ่อนจากหน้าฟีดตัวเองอัตโนมัติ"
                : "· Automatically hidden from your own feed"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setBuzzPinInfoOpen((prev) => !prev)}
            className="thai-safe inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#FBBC04]/70 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#9A4A00] hover:bg-[#FFFBEB]"
          >
            <HelpCircle className="h-3 w-3 stroke-[2]" aria-hidden="true" />
            <span>{isTh ? "กติกา Buzz Pin" : "How it works"}</span>
          </button>
        </div>
      ) : null}

      {/* Strict 1-Slot Fair Buzz Pin Bonus Stage (Peer clips only, auto-hides own & already-supported clips!) */}
      {activePeerBuzzPin ? (() => {
        const pinTier = getBuzzPinBountyTier(activePeerBuzzPin.vip_buzz_remaining);
        const queuedExtras = Math.max(0, peerBuzzPinQueue.length - 1);
        return (
          <section aria-label={isTh ? "Buzz Pin โบนัสแต้มล้น" : "Buzz Pin Speed Bonus"}>
            <div className="flex flex-col gap-3 rounded-2xl border border-[#FBBC04] bg-[#FFFBEB] p-4 shadow-[0_6px_24px_-14px_rgba(245,158,11,0.38)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FBBC04] px-3 py-1 text-xs font-extrabold text-[#451A03]">
                    <Pin className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                    <span className="thai-safe">
                      {isTh ? "Buzz Pin · แลกด้วย 5 Honey" : "Buzz Pin · Earned with 5 Honey"}
                    </span>
                  </span>
                  <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-[#0F172A] px-3 py-1 text-xs font-bold text-[#FDE68A]">
                    <Flame className="h-3.5 w-3.5 text-[#FBBC04] stroke-[2.2]" aria-hidden="true" />
                    <span className="thai-safe">
                      {isTh ? pinTier.labelTh : pinTier.labelEn}
                    </span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="tabular-nums rounded-full border border-[#FBBC04]/60 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#9A4A00]">
                    {isTh
                      ? `เหลือโบนัส ${activePeerBuzzPin.vip_buzz_remaining}/${VIP_PIN_GUARANTEED_BUZZES} ที่`
                      : `${activePeerBuzzPin.vip_buzz_remaining}/${VIP_PIN_GUARANTEED_BUZZES} spots left`}
                    {queuedExtras > 0
                      ? isTh
                        ? ` · คิวรอ +${queuedExtras}`
                        : ` · +${queuedExtras} queued`
                      : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBuzzPinInfoOpen((prev) => !prev)}
                    aria-expanded={buzzPinInfoOpen}
                    className="thai-safe inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-full border border-[#CBD5E1] bg-white px-2.5 text-[11px] font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
                  >
                    <HelpCircle className="h-3.5 w-3.5 text-[#1A73E8] stroke-[2]" aria-hidden="true" />
                    <span>{isTh ? "คืออะไร / หายังไง?" : "What is this?"}</span>
                  </button>
                </div>
              </div>

              <p className="thai-safe text-xs text-[#9A4A00]">
                {isTh
                  ? "เพื่อนคนนี้คอมเมนต์ช่วยเพื่อนจนได้ Honey ครบ 5 หยดมาแลกปักหมุด · ยิ่งกดช่วยเร็ว ยิ่งได้แต้มล้นพิเศษ (20 → 15 → 13 PTS) และคลิปนี้จะหายจากหน้าคุณทันทีหลังช่วยเสร็จ"
                  : "Earned fairly with 5 Honey from helping peers · Faster helpers claim overflow bonus points (20 → 15 → 13 PTS), and this slot clears immediately once supported."}
              </p>

              <div className="max-w-lg">
                <ClipQueueCard
                  clip={activePeerBuzzPin.clip}
                  source="QUEUE"
                  currentCampaignWeek={wallet.current_campaign_week}
                  myUniversity={profile.university}
                  dailyCapReached={isDailyCapped}
                  isPriorityUniversity={isPriorityUniClip(activePeerBuzzPin.clip)}
                  vipRemaining={activePeerBuzzPin.vip_buzz_remaining}
                  alreadySupported={false}
                  isOwnClip={false}
                  defaultShowPlayer={true}
                  onConfirmClick={handleOpenConfirmDrawer}
                  onWatchRequiredHint={() => showToast(t.hub.watchRequiredHint, "warning")}
                />
              </div>
            </div>
          </section>
        );
      })() : null}

      {/* Transparent "Buzz Pin คืออะไร / หายังไง?" Explainer Panel */}
      {buzzPinInfoOpen ? (
        <section
          aria-label={isTh ? "กติกา Buzz Pin แฟร์เพลย์" : "Buzz Pin Fair-Play Rules"}
          className="gsa-card-rise flex flex-col gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-[0_6px_24px_-12px_rgba(15,23,42,0.14)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FEF7E0] text-[#B45309]">
                <ShieldCheck className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
              </span>
              <div>
                <h2 className="thai-safe text-sm font-bold text-[#0F172A]">
                  {isTh
                    ? "Buzz Pin คืออะไร? หายังไง? ทำไมถึงแฟร์ 100%"
                    : "What is Buzz Pin & Why It’s 100% Fair"}
                </h2>
                <p className="thai-safe text-xs text-[#64748B]">
                  {isTh
                    ? "ไม่มีเติมเงิน ไม่มีเส้นสาย — ระบบช่วยกันที่ยิ่งกดช่วยเร็ว แต้มยิ่งล้น!"
                    : "Zero pay-to-win — earned strictly by helping peers, with speed-bounty rewards for helpers."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBuzzPinInfoOpen(false)}
              aria-label={isTh ? "ปิดคำอธิบาย" : "Close"}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="thai-safe text-xs font-bold text-[#0F172A]">
                {isTh ? "1. หายังไง? (ต้องช่วยเพื่อนก่อน)" : "1. How to earn it"}
              </p>
              <p className="thai-safe mt-1 text-xs leading-relaxed text-[#475569]">
                {isTh
                  ? "ดูคลิปและคอมเมนต์ช่วยเพื่อนให้ได้ประโยชน์จริง จนเจ้าของคลิปแจก Honey ครบ 5 หยด (หรือสุ่มได้บัตรจากเควสต์/กาชา) แล้วกดปักหมุดในส่วน 'คลิปของฉัน'"
                  : "Leave helpful feedback on peer clips to earn 5 spendable Honey (or win a free ticket from quests/gacha), then activate from 'My Clips'."}
              </p>
            </div>
            <div className="rounded-xl border border-[#FBBC04]/50 bg-[#FFFBEB] p-3">
              <p className="thai-safe text-xs font-bold text-[#9A4A00]">
                {isTh ? "2. ยิ่งกดช่วยเร็ว แต้มยิ่งล้น!" : "2. Faster helpers earn more!"}
              </p>
              <p className="thai-safe mt-1 text-xs leading-relaxed text-[#475569]">
                {isTh
                  ? "3 คนแรกที่กดช่วยรับ +20 PTS (2×), คนที่ 4–7 รับ +15 PTS, คนที่ 8–10 รับ +13 PTS (สูงกว่าฟีดปกติ +10 PTS) เพื่อนได้ยอดครบไว คุณก็แซงลีคไวขึ้น!"
                  : "First 3 helpers earn +20 PTS (2×), helpers 4–7 earn +15 PTS, and finishers 8–10 earn +13 PTS — higher than the standard +10 PTS feed."}
              </p>
            </div>
            <div className="rounded-xl border border-[#34A853]/35 bg-[#F0FDF4] p-3">
              <p className="thai-safe text-xs font-bold text-[#137333]">
                {isTh ? "3. ไม่กลบฟีดหลัก & กันผูกขาด" : "3. Protected main feed"}
              </p>
              <p className="thai-safe mt-1 text-xs leading-relaxed text-[#475569]">
                {isTh
                  ? `หน้าแรกโชว์ Buzz Pin สูงสุดแค่ 1 ช่องเสมอ (หมุนเวียนทีละคลิป), ซ่อนคลิปตัวเองและคลิปที่ช่วยไปแล้วทันที และจำกัด 1 ครั้ง/${BUZZ_PIN_COOLDOWN_HOURS} ชม. ต่อคน`
                  : `Always capped at 1 slot (fair rotation queue), hides your own and already-supported clips immediately, and limits each person to 1 pin per ${BUZZ_PIN_COOLDOWN_HOURS}h.`}
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {/* First-Session Quick-Start Card (Auto-Hides Once Both First Clip & First Buzz Are Done) */}
      {!quickStartDismissed && (myClips.length === 0 || totalHelpedCount === 0) ? (
        <section
          aria-label={isTh ? "ภารกิจเริ่มต้นสำหรับสมาชิกใหม่" : "New member quick start"}
          className="gsa-card-rise flex flex-col gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="tabular-nums inline-flex items-center rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-bold text-[#174EA6]">
                {(myClips.length > 0 ? 1 : 0) + (totalHelpedCount > 0 ? 1 : 0)}/2
              </span>
              <h2 className="thai-safe text-sm font-bold text-[#0F172A]">
                {isTh
                  ? "เริ่มต้นใน 2 นาที — 2 ขั้นตอนแรกให้คลิปคุณขึ้นฟีดทันที"
                  : "Get started in 2 minutes — 2 quick wins"}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setQuickStartDismissed(true)}
              className="thai-safe cursor-pointer text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
            >
              {isTh ? "ซ่อนไว้ก่อน" : "Dismiss"}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {/* Quick Win 1: Submit 1st Free Clip */}
            <div
              className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${
                myClips.length > 0
                  ? "border-[#BBF7D0] bg-[#F0FDF4]"
                  : "border-[#E2E8F0] bg-[#F8FAFC]"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    myClips.length > 0
                      ? "bg-[#188038] text-white"
                      : "bg-[#1A73E8] text-white"
                  }`}
                >
                  {myClips.length > 0 ? (
                    <CheckCircle2 className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                  ) : (
                    "1"
                  )}
                </span>
                <div className="min-w-0">
                  <p className="thai-safe truncate text-xs font-bold text-[#0F172A]">
                    {myClips.length > 0
                      ? isTh
                        ? "ลงคลิปแรกเรียบร้อยแล้ว"
                        : "First clip submitted"
                      : isTh
                        ? "ลงคลิปแรกฟรีทันที (ตั๋ว #1 ฟรี)"
                        : "Submit your 1st clip free"}
                  </p>
                  <p className="thai-safe truncate text-[11px] text-[#64748B]">
                    {isTh
                      ? "วางลิงก์ TikTok / Reels 10 วิ ให้เพื่อนช่วยดัน"
                      : "Paste TikTok / Reels link in 10 seconds"}
                  </p>
                </div>
              </div>

              {myClips.length === 0 ? (
                <button
                  type="button"
                  onClick={() => openSubmitSheet(1)}
                  className="taste-btn thai-safe inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[#1A73E8] px-3.5 text-xs font-semibold text-white hover:bg-[#1557B0]"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                  <span>{isTh ? "ลงคลิป" : "Submit"}</span>
                </button>
              ) : null}
            </div>

            {/* Quick Win 2: Send 1st Buzz */}
            <div
              className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${
                totalHelpedCount > 0
                  ? "border-[#BBF7D0] bg-[#F0FDF4]"
                  : "border-[#E2E8F0] bg-[#F8FAFC]"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    totalHelpedCount > 0
                      ? "bg-[#188038] text-white"
                      : "bg-[#0F172A] text-white"
                  }`}
                >
                  {totalHelpedCount > 0 ? (
                    <CheckCircle2 className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                  ) : (
                    "2"
                  )}
                </span>
                <div className="min-w-0">
                  <p className="thai-safe truncate text-xs font-bold text-[#0F172A]">
                    {totalHelpedCount > 0
                      ? isTh
                        ? "ช่วยดันคลิปแรกแล้ว"
                        : "First Buzz sent"
                      : isTh
                        ? "ช่วยดันคลิปเพื่อน 1 คลิป"
                        : "Buzz 1 peer clip"}
                  </p>
                  <p className="thai-safe truncate text-[11px] text-[#64748B]">
                    {isTh
                      ? "แตะคลิปด้านล่าง ดู 25 วิ รับแต้มมหาลัย + รดน้ำต้นไม้"
                      : "Watch 25s below to earn points & water Buzz Tree"}
                  </p>
                </div>
              </div>

              {totalHelpedCount === 0 && activeFocusClip ? (
                <button
                  type="button"
                  onClick={() =>
                    focusStageRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    })
                  }
                  className="taste-btn thai-safe inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
                >
                  <span>{isTh ? "ไปดูคลิป" : "Start"}</span>
                  <ArrowRight className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* Row 2 (MAIN STAGE — Immediately Above the Fold): Active Focus Clip + Calm Up Next */}
      <section
        ref={focusStageRef}
        aria-label="Active Focus Clip"
        className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
      >
        <div className="flex flex-col gap-3 lg:col-span-8">
          {isRefreshing ? (
            <QueueCardsSkullet loading={true} />
          ) : activeFocusClip ? (
            <ClipQueueCard
              key={activeFocusClip.clip_id}
              clip={activeFocusClip}
              source="QUEUE"
              currentCampaignWeek={wallet.current_campaign_week}
              myUniversity={profile.university}
              dailyCapReached={isDailyCapped}
              isPriorityUniversity={isPriorityUniClip(activeFocusClip)}
              focusMode={true}
              defaultShowPlayer={true}
              onConfirmClick={handleOpenConfirmDrawer}
              onWatchRequiredHint={() => showToast(t.hub.watchRequiredHint, "warning")}
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6F4EA] text-[#188038]">
                <CheckCircle2 className="h-6 w-6 stroke-[1.75]" aria-hidden="true" />
              </div>
              <p className="thai-safe text-base font-semibold text-[#0F172A]">
                {isTh
                  ? "คุณช่วยดันคลิปครบทุกคิวในตอนนี้แล้ว"
                  : "You have supported every active clip in the queue"}
              </p>
              <p className="thai-safe max-w-sm text-xs text-[#64748B]">
                {isTh
                  ? "กลับมาเช็กใหม่เมื่อเพื่อนลงคลิปเพิ่ม หรือดูอันดับโพเดียมมหาวิทยาลัย"
                  : "Check back as peers submit new clips or view the university podium."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {skippedCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => void handleResetSkipped()}
                    className="taste-btn inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#0F172A] px-5 text-xs font-semibold text-white hover:bg-[#1E293B]"
                  >
                    <RefreshCw className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                    <span className="thai-safe">
                      {t.hub.resetSkipped} ({skippedCount})
                    </span>
                  </button>
                ) : null}
                <Link
                  href="/community"
                  className="taste-btn inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  <Trophy className="h-3.5 w-3.5 text-[#B45309] stroke-[1.75]" aria-hidden="true" />
                  <span className="thai-safe">
                    {isTh ? "ดูโพเดียมมหาลัย →" : "View University Podium →"}
                  </span>
                </Link>
              </div>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-4 lg:col-span-4">
          {/* Compact Buzz Tree Shortcut Link -> dedicated /tree page (Progressive Stage Goal + Pending Fertilizer Pill) */}
          {(() => {
            const treeTotal = Math.max(
              totalBuzzes,
              totalHelpedCount,
              prestige.treeFertilizerPoured ?? 0,
            );
            const stage = getBuzzTreeStage(treeTotal);
            const stageGoal = stage.nextAt ?? 10000;
            const remaining = Math.max(0, stageGoal - treeTotal);
            const earnedPower = Math.max(
              wallet.weekly_buzz_more,
              wallet.season_buzz_more,
              totalHelpedCount * 10,
            );
            const pendingFert = Math.max(
              0,
              earnedPower - (prestige.treeFertilizerPoured ?? 0),
            );
            return (
              <Link
                href="/tree"
                className="taste-btn flex min-h-[58px] cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 transition-colors hover:border-[#34A853]/50 hover:bg-[#FAFCFB]"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F4EA] text-[#188038]">
                    <TreePine className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="thai-safe block truncate text-xs font-bold text-[#0F172A]">
                      {isTh
                        ? `ต้นไม้ Buzz Tree · ขั้น ${stage.level}`
                        : `Buzz Tree · Stage ${stage.level}`}
                    </span>
                    <span className="thai-safe tabular-nums block truncate text-[11px] text-[#64748B]">
                      {remaining > 0
                        ? isTh
                          ? `${treeTotal.toLocaleString()}/${stageGoal.toLocaleString()} · อีก ${remaining.toLocaleString()} กำลังจะโต!`
                          : `${treeTotal.toLocaleString()}/${stageGoal.toLocaleString()} · ${remaining.toLocaleString()} to grow`
                        : `${treeTotal.toLocaleString()} ${isTh ? "พลังปุ๋ย" : "power"}`}
                    </span>
                  </span>
                </span>
                {pendingFert > 0 ? (
                  <span className="tabular-nums shrink-0 rounded-full bg-[#188038] px-2.5 py-1 text-[10px] font-bold text-white">
                    {isTh ? `ใส่ปุ๋ย +${pendingFert}` : `+${pendingFert}`}
                  </span>
                ) : (
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-[#64748B]"
                    aria-hidden="true"
                  />
                )}
              </Link>
            );
          })()}

          {/* First-Time User Quick 3-Step Guide (Auto-Hides After First Buzz) */}
          {totalHelpedCount === 0 ? (
            <div className="flex flex-col gap-2.5 rounded-2xl border border-[#1A73E8]/20 bg-[#F0F7FF] p-4">
              <h2 className="thai-safe text-sm font-semibold text-[#174EA6]">
                {isTh ? "เริ่มต้นช่วยเพื่อนใน 3 ขั้นตอน" : "How it works in 3 steps"}
              </h2>
              <ol className="flex flex-col gap-2 text-xs text-[#1E3A5F]">
                <li className="thai-safe flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1A73E8] text-[11px] font-bold text-white">1</span>
                  <span>{isTh ? "แตะที่คลิปด้านซ้ายเพื่อเปิดดูในแอปจริง" : "Tap the clip to open in the real app"}</span>
                </li>
                <li className="thai-safe flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1A73E8] text-[11px] font-bold text-white">2</span>
                  <span>{isTh ? "ดูคลิปครบ 25 วิ กดไลก์และคอมเมนต์จริง" : "Watch 25s, like & leave a real comment"}</span>
                </li>
                <li className="thai-safe flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1A73E8] text-[11px] font-bold text-white">3</span>
                  <span>{isTh ? "กลับมาส่ง Buzz รับแต้มมหาลัยและปลดล็อกตั๋ว" : "Return & send Buzz to earn points & tickets"}</span>
                </li>
              </ol>
            </div>
          ) : null}

          {/* Calm Up Next Queue */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="thai-safe text-sm font-semibold text-[#0F172A]">
                {isTh ? "คิวถัดไป" : "Up Next"}
              </h2>
              <span className="tabular-nums text-xs font-medium text-[#64748B]">
                {focusQueueList.length} {isTh ? "คลิป" : "left"}
              </span>
            </div>

            {upNextPreviewClips.length > 0 ? (
              <ul className="flex flex-col gap-2" role="list">
                {upNextPreviewClips.map((item, idx) => {
                  const bounty = isBountyClip(item);
                  const prio = isPriorityUniClip(item);
                  const uniShort = formatUniversityCompact(
                    item.creator_university,
                    locale,
                  );
                  return (
                    <li
                      key={item.clip_id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-[#64748B] ring-1 ring-[#E2E8F0]">
                          {idx + 2}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="thai-safe truncate text-xs font-semibold text-[#0F172A]">
                              {item.creator_name}
                            </p>
                            {prio ? (
                              <span className="rounded-full bg-[#E8F0FE] px-1.5 py-0.5 text-[10px] font-semibold text-[#174EA6]">
                                +Priority
                              </span>
                            ) : null}
                          </div>
                          <p className="tabular-nums truncate text-[11px] text-[#64748B]">
                            {uniShort || item.creator_gsa_id} · {item.buzz_count} Buzz
                          </p>
                        </div>
                      </div>
                      {bounty ? (
                        <span className="tabular-nums shrink-0 rounded-full bg-[#FEF7E0] px-2 py-0.5 text-[10px] font-semibold text-[#9A4A00]">
                          +5
                        </span>
                      ) : (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="thai-safe text-xs text-[#64748B]">
                {isTh
                  ? "คลิปด้านซ้ายคือคิวสุดท้ายในตอนนี้"
                  : "The active clip is the last one waiting for you."}
              </p>
            )}
          </div>
        </aside>
      </section>

      {/* Row 3: Collapsible Completed / My Clips History */}
      <section aria-label={t.hub.waveTitle} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCompletedHistory((prev) => !prev)}
              aria-expanded={showCompletedHistory}
              className="thai-safe inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full bg-[#F8FAFC] px-3.5 text-xs font-semibold text-[#0F172A] ring-1 ring-[#E2E8F0] transition-colors hover:bg-[#F1F5F9]"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#188038]" aria-hidden="true" />
              <span>
                {isTh
                  ? `ประวัติคลิปที่ช่วยแล้ว (${completedHistoryClips.length})`
                  : `Completed history (${completedHistoryClips.length})`}
              </span>
              {showCompletedHistory ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            {myClips.length > 0 ? (
              <button
                type="button"
                aria-pressed={myClipsOnly}
                onClick={() => {
                  setMyClipsOnly((prev) => !prev);
                  setShowCompletedHistory(true);
                }}
                className={`thai-safe inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                  myClipsOnly
                    ? "bg-[#1A73E8] text-white"
                    : "border border-[#1A73E8]/35 bg-[#F0F7FF] text-[#174EA6] hover:bg-[#E8F0FE]"
                }`}
              >
                <Eye className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                <span>{isTh ? "ดูคลิปของฉันในฟีด" : "Preview my clips"}</span>
                <span className="tabular-nums rounded-full bg-white/85 px-1.5 text-[10px] font-bold text-[#174EA6]">
                  {myClips.length}
                </span>
              </button>
            ) : null}
          </div>

          <div className="hidden items-center gap-1.5 sm:flex">
            {waveFilterOptions.map((opt) => {
              const active = waveFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    selectWaveFilter(opt.value);
                    setShowCompletedHistory(true);
                  }}
                  className={`thai-safe inline-flex min-h-[30px] shrink-0 items-center rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                    active && showCompletedHistory
                      ? "bg-[#0F172A] text-white"
                      : "text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {showCompletedHistory ? (
          isWaveLoading ? (
            <QueueCardsSkullet loading={true} />
          ) : (myClipsOnly
              ? visibleWaveClips
              : completedHistoryClips.length > 0
                ? completedHistoryClips
                : visibleWaveClips
            ).length > 0 ? (
            <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 md:gap-8 xl:gap-10">
              {(myClipsOnly
                ? visibleWaveClips
                : completedHistoryClips.length > 0
                  ? completedHistoryClips
                  : visibleWaveClips
              ).map((clip) => {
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
                    isPriorityUniversity={isPriorityUniClip(clip)}
                    defaultShowPlayer={true}
                    alreadySupported={
                      clip.is_supported_by_me ||
                      supportedIdsRef.current.has(clip.clip_id)
                    }
                    isOwnClip={isMine}
                    peerPreviewMode={isMine && myClipsOnly}
                    comments={isMine ? kudosByClipMap.get(clip.clip_id) : undefined}
                    onConfirmClick={handleOpenConfirmDrawer}
                    onWatchRequiredHint={() =>
                      showToast(t.hub.watchRequiredHint, "warning")
                    }
                  />
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white px-6 py-8 text-center">
              <p className="thai-safe text-sm font-medium text-[#475569]">
                {t.hub.waveEmptyTitle}
              </p>
            </div>
          )
        ) : null}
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
                "--m3e-outlined-card-container-color": "var(--surface-card)",
                "--m3e-outlined-card-outline-color": "var(--border-hairline)",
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
                    Boolean(myActiveBuzzPin) &&
                    myActiveBuzzPin?.clip.clip_id === clip.clip_id;
                  const pinBlockedByFairPlay =
                    Boolean(myActiveBuzzPin) || !pinCooldown.canPin;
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

                      {/* Honey Budget Status + Fair Buzz Pin Burn Action */}
                      <div className="flex flex-col items-start gap-2 rounded-lg border border-[#FBBC04]/35 bg-[#FEF7E0]/60 px-3 py-2.5 text-xs text-[#291F00]">
                        <div className="flex w-full flex-wrap items-center justify-between gap-2">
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
                          <button
                            type="button"
                            onClick={() => setBuzzPinInfoOpen(true)}
                            className="thai-safe inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#9A4A00] hover:underline"
                          >
                            <HelpCircle className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                            <span>{isTh ? "Buzz Pin คืออะไร?" : "What is Buzz Pin?"}</span>
                          </button>
                        </div>

                        {isThisClipSpotlight && myActiveBuzzPin ? (
                          <span className="tabular-nums inline-flex items-center gap-1.5 rounded-md bg-[#FBBC04] px-2.5 py-1 font-bold text-[#451A03]">
                            <Pin className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                            <span>
                              {isTh
                                ? `กำลังปัก Buzz Pin · เหลือ ${myActiveBuzzPin.vip_buzz_remaining}/${VIP_PIN_GUARANTEED_BUZZES} Buzz`
                                : `Buzz Pin Live · ${myActiveBuzzPin.vip_buzz_remaining}/${VIP_PIN_GUARANTEED_BUZZES} left`}
                            </span>
                          </span>
                        ) : isConfirming ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={activatingClipId === clip.clip_id}
                              onClick={() => void handleActivateSpotlight(clip)}
                              className="thai-safe inline-flex min-h-[32px] cursor-pointer items-center rounded-lg bg-[#291F00] px-2.5 py-1 text-xs font-semibold text-[#FEF7E0] hover:bg-[#3F3000] disabled:opacity-60"
                            >
                              {isTh
                                ? "ยืนยันใช้ 5 Honey เปิด Buzz Pin"
                                : "Confirm 5 Honey Buzz Pin"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmSpotlightClipId(null)}
                              className="thai-safe inline-flex min-h-[32px] cursor-pointer items-center rounded-lg border border-[rgba(26,26,24,0.14)] bg-white px-2.5 py-1 text-xs font-medium text-[#575752]"
                            >
                              {t.submitSheet.cancel}
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            {habitState.gachaVipFreeTickets > 0 && !pinBlockedByFairPlay ? (
                              <button
                                type="button"
                                onClick={() => handleUseFreeGachaVipPin(clip)}
                                className="thai-safe inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg bg-[#0F172A] px-2.5 py-1 text-xs font-semibold text-[#FBBC04] transition-colors hover:bg-[#1E293B]"
                              >
                                <Ticket className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                                <span>
                                  {isTh
                                    ? `ใช้บัตร Buzz Pin ฟรี (5 Buzz) ×${habitState.gachaVipFreeTickets}`
                                    : `Use Free 5-Buzz Pin ×${habitState.gachaVipFreeTickets}`}
                                </span>
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={!canAffordSpotlight || pinBlockedByFairPlay}
                              onClick={() => setConfirmSpotlightClipId(clip.clip_id)}
                              className="thai-safe inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg bg-[#FBBC04] px-2.5 py-1 text-xs font-semibold text-[#451A03] transition-colors hover:bg-[#F2B400] disabled:cursor-not-allowed disabled:bg-[#E6E6E1] disabled:text-[#7A7A74]"
                            >
                              <Pin className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                              <span>
                                {!pinCooldown.canPin
                                  ? isTh
                                    ? `ติดคูลดาวน์แฟร์เพลย์ (อีก ${pinCooldown.hoursRemaining} ชม.)`
                                    : `Fair-play cooldown (${pinCooldown.hoursRemaining}h left)`
                                  : myActiveBuzzPin
                                    ? isTh
                                      ? "มีคลิปกำลังปัก Buzz Pin อยู่แล้ว"
                                      : "Another clip is already pinned"
                                    : canAffordSpotlight
                                      ? isTh
                                        ? "เปิด Buzz Pin แต้มล้น 10 Buzz (5 Honey)"
                                        : "Activate 10-Buzz Pin (5 Honey)"
                                      : t.hub.spotlightNeedHoney}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>

                      {isConfirming ? (
                        <p className="thai-safe text-xs text-[#8A5300]">
                          {isTh
                            ? `ใช้ 5 Honey เปิด Buzz Pin — เพื่อนที่กดช่วย 3 คนแรกจะได้ +20 PTS โบนัสแต้มล้นให้ครบ 10 Buzz ไวขึ้น (ซ่อนจากฟีดตัวเองอัตโนมัติ · กติกาแฟร์ 1 ครั้ง/${BUZZ_PIN_COOLDOWN_HOURS} ชม.)`
                            : `Spend 5 Honey to activate Buzz Pin — fast helpers earn up to +20 PTS overflow bonus so your clip reaches 10 Buzzes quickly (hidden from your own feed · 1 per ${BUZZ_PIN_COOLDOWN_HOURS}h).`}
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
                "--m3e-outlined-card-container-color": "var(--surface-card)",
                "--m3e-outlined-card-outline-color": "var(--border-hairline)",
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
                        <UserAvatar
                          src={item.supporter_avatar_url}
                          name={item.supporter_name}
                          size="sm"
                          highlight="gold"
                        />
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

      {/* Section 5: Secondary Activity, Daily Quests, King of the Day & Squad Invite (Calmly Below the Feed) */}
      <section
        aria-label={isTh ? "กิจกรรมและอันดับประจำวัน" : "Daily Activity & Standings"}
        className="flex flex-col gap-4 border-t border-[#E2E8F0] pt-6"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="thai-safe text-sm font-semibold text-[#475569]">
            {isTh ? "กิจกรรมประจำวัน & อันดับมหาลัย" : "Daily Quests & Standings"}
          </h2>
          {liveUniStanding ? (
            <Link
              href="/community"
              className="thai-safe inline-flex items-center gap-1.5 text-xs font-semibold text-[#1A73E8] hover:underline"
            >
              <Trophy className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
              <span className="tabular-nums">
                {myUniCompact || liveUniStanding.university}
                {liveUniStanding.rank > 0 ? ` #${liveUniStanding.rank}` : ""} ·{" "}
                {liveUniStanding.weekly_buzz_more.toLocaleString()} pts →
              </span>
            </Link>
          ) : null}
        </div>

        <DailyQuestsBar />

        <RivalAlertStrip
          alert={rivalAlert}
          locale={locale}
          actionHref="/community"
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {dailyKing ? (
            <div className="rounded-2xl border border-[#FBBC04]/50 bg-[#0F172A] p-4 text-white lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative shrink-0">
                    <UserAvatar
                      src={dailyKing.avatar_url}
                      name={dailyKing.nickname}
                      size="md"
                      highlight="gold"
                    />
                    <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#FBBC04] text-[#451A03] ring-2 ring-[#0F172A]">
                      <Crown className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#FBBC04]">
                        King of the Day
                      </span>
                      {isCurrentUserKing ? (
                        <span className="rounded-full bg-[#188038] px-2 py-0.5 text-[10px] font-semibold text-white">
                          {isTh ? "คุณครองบัลลังก์" : "Your throne"}
                        </span>
                      ) : null}
                    </div>
                    <p className="thai-safe truncate text-sm font-semibold text-white">
                      {dailyKing.nickname}
                      {kingShortUni ? ` · ${kingShortUni}` : ""}
                    </p>
                    <p className="thai-safe tabular-nums text-xs text-[#CBD5E1]">
                      {isTh
                        ? `ช่วยเพื่อนวันนี้ ${Math.max(1, dailyKing.daily_count || dailyKing.all_time_count)} คลิป`
                        : `${Math.max(1, dailyKing.daily_count || dailyKing.all_time_count)} clips helped today`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openStoryModal({
                        kind: "LEADERBOARD",
                        eyebrow: "KING OF THE DAY",
                        headline: `${Math.max(1, dailyKing.daily_count || dailyKing.all_time_count)} BUZZES`,
                        subline: isTh
                          ? "ครองบัลลังก์ King of the Day ประจำวัน"
                          : "Holding today's King of the Day throne",
                        name: dailyKing.nickname,
                        university: dailyKing.university || "GSA Thailand",
                        gsaId: dailyKing.gsa_id,
                        avatarUrl: dailyKing.avatar_url,
                        streakCount: isCurrentUserKing ? habitState.streakCount : undefined,
                      })
                    }
                    className="thai-safe inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                  >
                    <Share2 className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                    <span>{isTh ? "แชร์ IG Story" : "IG Story"}</span>
                  </button>

                  {dailyKing.latest_clip &&
                  dailyKing.latest_clip.creator_uid !== profile.uid &&
                  !supportedIdsRef.current.has(dailyKing.latest_clip.clip_id) ? (
                    <a
                      href={dailyKing.latest_clip.video_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="taste-btn thai-safe inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#FBBC04] px-3.5 text-xs font-bold text-[#451A03] hover:bg-[#F5B400]"
                    >
                      <ExternalLink className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                      <span>{isTh ? "ดูคลิป King ↗" : "King's clip ↗"}</span>
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          <div className={dailyKing ? "lg:col-span-5" : "lg:col-span-12"}>
            <SquadReferralButton variant="banner" />
          </div>
        </div>
      </section>

      <FirstTimeGuideModal
        open={guideOpen}
        onClose={() => {
          setGuideOpen(false);
          try {
            window.localStorage.setItem(`gsa_buzz_guide_seen_v1:${profile.uid}`, "1");
          } catch {
            // ignore
          }
        }}
      />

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
