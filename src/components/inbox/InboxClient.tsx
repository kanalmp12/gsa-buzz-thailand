"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import { M3eFilterChip, M3eFilterChipSet } from "@m3e/react/chips";
import { M3eHeading } from "@m3e/react/heading";
import type { M3eFilterChipSetElement } from "@m3e/web/chips";
import {
  ArrowRight,
  Award,
  Check,
  CheckCheck,
  Crown,
  ExternalLink,
  Flag,
  Flame,
  Heart,
  HeartHandshake,
  Inbox,
  Lightbulb,
  Lock,
  Plus,
  Swords,
  TreePine,
  TrendingDown,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { awardHoneyAction, flagFakeSupportAction } from "@/app/actions";
import { useLocale } from "@/components/i18n/LocaleContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import type { AvatarFrameId } from "@/lib/avatar-frames";
import {
  formatRelativeBangkok,
  isSameUniversity,
  platformLabel,
} from "@/lib/buzz";
import {
  getReadKudosIds,
  markAllKudosRead,
  markKudosRead,
  mergeKudosWithLocalAwards,
  saveLocalFlaggedSupport,
  saveLocalHoneyAward,
} from "@/lib/local-backup";
import { formatUniversityCompact } from "@/lib/universities";
import type {
  HoneyRewardTier,
  LeaderboardEntry,
  ReceivedCheerItem,
  SupportKudosItem,
  UniversityRankingEntry,
} from "@/types/buzz";

export interface InboxClientProps {
  kudosItems: SupportKudosItem[];
  currentWeekId: string;
  topBosses?: LeaderboardEntry[];
  topUniversities?: UniversityRankingEntry[];
  receivedCheers?: ReceivedCheerItem[];
}

interface InboxRivalNotice {
  id: string;
  tone: "OVERTAKEN" | "CHASING" | "DEFENDING";
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
  rivalAvatarUrl?: string | null;
  rivalName?: string;
  rivalFrame?: AvatarFrameId;
  ctaHref: string;
  ctaTh: string;
  ctaEn: string;
}

type MissionFilter = "ALL" | "1" | "2" | "3";

export function InboxClient({
  kudosItems,
  currentWeekId,
  topBosses = [],
  topUniversities = [],
  receivedCheers = [],
}: InboxClientProps) {
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const {
    profile,
    setWallet,
    myClips,
    setMyClips,
    setUnreadKudosCount,
    refreshHabitState,
    openSubmitSheet,
    ticketSummary,
    showToast,
    refreshAppData,
  } = useAppShell();

  const [items, setItems] = useState<SupportKudosItem[]>(kudosItems);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [missionFilter, setMissionFilter] = useState<MissionFilter>("ALL");
  const [pendingSupportId, setPendingSupportId] = useState<string | null>(null);
  const [confirmFlagId, setConfirmFlagId] = useState<string | null>(null);
  const [dismissedNoticeIds, setDismissedNoticeIds] = useState<string[]>([]);
  const [rivalNotices, setRivalNotices] = useState<InboxRivalNotice[]>([]);

  useEffect(() => {
    setItems(mergeKudosWithLocalAwards(profile.uid, kudosItems));
    setReadIds(getReadKudosIds(profile.uid));
  }, [profile.uid, kudosItems]);

  // Detect real overtakes since last rank snapshot + live rival pressure
  useEffect(() => {
    if (!profile.uid || (topBosses.length === 0 && topUniversities.length === 0)) {
      setRivalNotices([]);
      return;
    }
    let prevSnap: { uniRanks?: Record<string, number>; bossRanks?: Record<string, number> } | null =
      null;
    try {
      const raw = window.localStorage.getItem(`gsa_buzz_rank_snap_v1:${profile.uid}`);
      if (raw) prevSnap = JSON.parse(raw);
    } catch {
      prevSnap = null;
    }

    const notices: InboxRivalNotice[] = [];
    const myBoss = topBosses.find((b) => b.uid === profile.uid) ?? null;
    const myUni = topUniversities.find((u) => u.is_my_university) ?? null;

    if (myBoss) {
      const prevRank = prevSnap?.bossRanks?.[profile.uid];
      const ahead = topBosses.find((b) => b.rank === myBoss.rank - 1) ?? null;
      const behind = topBosses.find((b) => b.rank === myBoss.rank + 1) ?? null;

      if (typeof prevRank === "number" && myBoss.rank > prevRank && ahead) {
        const gap = Math.max(1, ahead.weekly_buzz_more - myBoss.weekly_buzz_more);
        notices.push({
          id: `overtaken-boss-${ahead.uid}-${myBoss.rank}`,
          tone: "OVERTAKEN",
          titleTh: `🚨 ${ahead.nickname} เพิ่งแซงคุณขึ้นอันดับ #${ahead.rank}!`,
          titleEn: `🚨 ${ahead.nickname} just overtook you to #${ahead.rank}!`,
          descTh: `คุณหล่นจาก #${prevRank} → #${myBoss.rank} (ตามอยู่แค่ ${gap.toLocaleString()} แต้ม — กดช่วยเพื่อนไม่กี่คลิปก็ปาดคืนได้!)`,
          descEn: `You slipped #${prevRank} → #${myBoss.rank} (${gap.toLocaleString()} pts behind — jump back in to reclaim!)`,
          rivalAvatarUrl: ahead.avatar_url,
          rivalName: ahead.nickname,
          rivalFrame: (ahead.avatar_frame as AvatarFrameId | undefined) ?? "none",
          ctaHref: "/hub",
          ctaTh: "ทวงอันดับคืนเลย",
          ctaEn: "Reclaim Rank",
        });
      } else if (myBoss.rank === 1 && behind) {
        const lead = Math.max(0, myBoss.weekly_buzz_more - behind.weekly_buzz_more);
        notices.push({
          id: `defending-boss-${behind.uid}`,
          tone: "DEFENDING",
          titleTh: `👑 คุณครองอันดับ #1 · ระวัง ${behind.nickname} ไล่จี้มาแล้ว!`,
          titleEn: `👑 You hold #1 · Watch out for ${behind.nickname}!`,
          descTh:
            lead <= 40
              ? `ห่างกันแค่ ${lead.toLocaleString()} แต้มเท่านั้น ปั่นหนีอีกนิดเพื่อล็อกบัลลังก์!`
              : `นำห่างอยู่ ${lead.toLocaleString()} แต้ม รักษาจังหวะไว้ให้มั่น!`,
          descEn: `Leading by ${lead.toLocaleString()} pts — keep the gap safe!`,
          rivalAvatarUrl: behind.avatar_url,
          rivalName: behind.nickname,
          rivalFrame: (behind.avatar_frame as AvatarFrameId | undefined) ?? "none",
          ctaHref: "/hub",
          ctaTh: "ปั่นหนีเพิ่ม",
          ctaEn: "Extend Lead",
        });
      } else if (ahead) {
        const gap = Math.max(1, ahead.weekly_buzz_more - myBoss.weekly_buzz_more);
        notices.push({
          id: `chasing-boss-${ahead.uid}`,
          tone: "CHASING",
          titleTh: `⚡ อีกแค่ ${gap.toLocaleString()} แต้ม จะแซง ${ahead.nickname} ขึ้นอันดับ #${ahead.rank}!`,
          titleEn: `⚡ Only ${gap.toLocaleString()} pts away from passing ${ahead.nickname} for #${ahead.rank}!`,
          descTh: `ตอนนี้คุณอยู่อันดับ #${myBoss.rank} (${myBoss.weekly_buzz_more.toLocaleString()} pts) · ล่า Buzz Pin หรือป้าย x2 แป๊บเดียวแซงแน่!`,
          descEn: `Currently #${myBoss.rank} (${myBoss.weekly_buzz_more.toLocaleString()} pts) — grab a Buzz Pin or 2x clip!`,
          rivalAvatarUrl: ahead.avatar_url,
          rivalName: ahead.nickname,
          rivalFrame: (ahead.avatar_frame as AvatarFrameId | undefined) ?? "none",
          ctaHref: "/hub",
          ctaTh: "ไปปาดหน้าเลย",
          ctaEn: "Overtake Now",
        });
      }
    }

    if (myUni) {
      const prevUniRank = prevSnap?.uniRanks?.[myUni.university];
      const aheadUni = topUniversities.find((u) => u.rank === myUni.rank - 1) ?? null;
      if (typeof prevUniRank === "number" && myUni.rank > prevUniRank && aheadUni) {
        const gap = Math.max(1, aheadUni.weekly_buzz_more - myUni.weekly_buzz_more);
        const aheadName =
          formatUniversityCompact(aheadUni.university, locale) || aheadUni.university;
        const myName =
          formatUniversityCompact(myUni.university, locale) || myUni.university;
        notices.push({
          id: `overtaken-uni-${aheadUni.university}-${myUni.rank}`,
          tone: "OVERTAKEN",
          titleTh: `🏫 ${aheadName} เพิ่งแซง ${myName} ขึ้นอันดับ #${aheadUni.rank}!`,
          titleEn: `🏫 ${aheadName} just passed ${myName} for #${aheadUni.rank}!`,
          descTh: `มหาลัยคุณหล่นจาก #${prevUniRank} → #${myUni.rank} (ตามอยู่ ${gap.toLocaleString()} แต้ม) ชวนเพื่อนช่วยกันดันด่วน!`,
          descEn: `Your campus slipped #${prevUniRank} → #${myUni.rank} (${gap.toLocaleString()} pts behind)!`,
          ctaHref: "/hub",
          ctaTh: "ช่วยแบกมหาลัย",
          ctaEn: "Carry Campus",
        });
      }
    }

    setRivalNotices(notices);
  }, [profile.uid, topBosses, topUniversities, locale]);

  const unreadCount = useMemo(
    () => items.filter((item) => !readIds.has(item.support_id)).length,
    [items, readIds],
  );

  useEffect(() => {
    setUnreadKudosCount(unreadCount);
  }, [unreadCount, setUnreadKudosCount]);

  const handleMarkOneRead = (supportId: string) => {
    const next = markKudosRead(profile.uid, supportId);
    setReadIds(new Set(next));
  };

  const handleMarkAllRead = () => {
    const allIds = items.map((item) => item.support_id);
    if (allIds.length === 0) return;
    const next = markAllKudosRead(profile.uid, allIds);
    setReadIds(new Set(next));
    setUnreadKudosCount(0);
    showToast(
      locale === "th"
        ? "เคลียร์การแจ้งเตือนทั้งหมดแล้ว (อ่านแล้วทั้งหมด)"
        : "All Kudos marked as read",
      "success",
    );
  };

  // Track clip remaining Honey budgets across all clips
  const clipBudgets = useMemo(() => {
    const map = new Map<
      string,
      { best: number; helpful: number; missionNumber?: 1 | 2 | 3 }
    >();
    for (const item of items) {
      map.set(item.clip_id, {
        best: item.best_feedback_remaining ?? 1,
        helpful: item.helpful_tip_remaining ?? 2,
        missionNumber: item.mission_number,
      });
    }
    for (const clip of myClips) {
      if (!map.has(clip.clip_id)) {
        map.set(clip.clip_id, {
          best: clip.best_feedback_remaining ?? 1,
          helpful: clip.helpful_tip_remaining ?? 2,
          missionNumber: clip.mission_number,
        });
      }
    }
    return map;
  }, [myClips, items]);

  // Guardrail 3: 1-on-1 Weekly Lock set (`${week_id}:${supporter_uid}`)
  const rewardedPairsByWeek = useMemo(() => {
    const locked = new Set<string>();
    for (const item of items) {
      if ((item.honey_awarded ?? 0) > 0) {
        locked.add(`${item.week_id}:${item.supporter_uid}`);
      }
    }
    return locked;
  }, [items]);

  const countsByMission = useMemo(() => {
    const counts = { 1: 0, 2: 0, 3: 0 };
    for (const item of items) {
      if (item.mission_number === 1) counts[1] += 1;
      if (item.mission_number === 2) counts[2] += 1;
      if (item.mission_number === 3) counts[3] += 1;
    }
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    if (missionFilter === "ALL") return items;
    const target = Number.parseInt(missionFilter, 10);
    return items.filter((item) => item.mission_number === target);
  }, [items, missionFilter]);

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

  const handleAwardHoney = async (
    item: SupportKudosItem,
    tier: HoneyRewardTier,
  ) => {
    if (pendingSupportId) return;
    setPendingSupportId(item.support_id);
    const toastId = toast.loading(
      tier === "BEST_FEEDBACK"
        ? t.inbox.bestFeedbackBtn
        : t.inbox.helpfulTipBtn,
    );

    const res = await awardHoneyAction({
      support_id: item.support_id,
      tier,
    });
    setPendingSupportId(null);

    const currentBudget = clipBudgets.get(item.clip_id) ?? {
      best: item.best_feedback_remaining ?? 1,
      helpful: item.helpful_tip_remaining ?? 2,
    };

    let result = res.ok && res.data ? res.data : null;

    // Fallback when DB migration for award_honey RPC hasn't run yet
    if (!result) {
      const errMsg = res.error ?? "";
      const isSchemaError =
        errMsg.includes("Could not find") ||
        errMsg.includes("PGRST") ||
        errMsg.includes("does not exist") ||
        errMsg.includes("42703") ||
        errMsg.includes("42P01");

      if (!isSchemaError) {
        toast.update(toastId, {
          type: "error",
          title: errMsg || t.inbox.lockedNoQuota,
          duration: 5500,
        });
        return;
      }

      const honeyAmount = tier === "BEST_FEEDBACK" ? 3 : 1;
      const buzzMoreBonus = tier === "BEST_FEEDBACK" ? 20 : 10;
      const nextBestRem =
        tier === "BEST_FEEDBACK"
          ? Math.max(0, currentBudget.best - 1)
          : currentBudget.best;
      const nextTipRem =
        tier === "HELPFUL_TIP"
          ? Math.max(0, currentBudget.helpful - 1)
          : currentBudget.helpful;

      result = {
        status: "AWARDED",
        support_id: item.support_id,
        clip_id: item.clip_id,
        reward_type: tier,
        honey_awarded: honeyAmount,
        buzz_more_bonus: buzzMoreBonus,
        best_feedback_remaining: nextBestRem,
        helpful_tip_remaining: nextTipRem,
      };
    }

    const resolved = result;

    // Persist locally and funnel points into the user's University total
    saveLocalHoneyAward(
      profile.uid,
      {
        support_id: item.support_id,
        clip_id: item.clip_id,
        supporter_uid: item.supporter_uid,
        supporter_name: item.supporter_name,
        tier,
        honey_awarded: resolved.honey_awarded,
        buzz_more_bonus: resolved.buzz_more_bonus,
        created_at: new Date().toISOString(),
      },
      profile.university,
    );

    if (resolved.buzz_more_bonus > 0) {
      setWallet((prev) => ({
        ...prev,
        weekly_buzz_more: prev.weekly_buzz_more + resolved.buzz_more_bonus,
        season_buzz_more: prev.season_buzz_more + resolved.buzz_more_bonus,
      }));
    }

    if (resolved.status === "CONVERTED_THANK_YOU") {
      toast.update(toastId, {
        type: "info",
        title: t.inbox.awardConvertedThankYou,
        duration: 6500,
      });
    } else {
      const bonusSuffix =
        resolved.buzz_more_bonus > 0
          ? ` (+${resolved.buzz_more_bonus} Buzz More)`
          : "";
      toast.update(toastId, {
        type: "success",
        title: `${
          tier === "BEST_FEEDBACK"
            ? t.inbox.awardSuccessBest
            : t.inbox.awardSuccessTip
        }${bonusSuffix}`,
        duration: 4500,
      });
    }

    // Auto-mark as read once rewarded and refresh Daily Quests
    handleMarkOneRead(item.support_id);
    refreshHabitState();

    // Update local inbox rows & clip remaining budgets optimistically
    setItems((prev) =>
      prev.map((row) => {
        if (row.support_id === item.support_id) {
          return {
            ...row,
            reward_type: resolved.reward_type,
            honey_awarded: resolved.honey_awarded,
            best_feedback_remaining: resolved.best_feedback_remaining,
            helpful_tip_remaining: resolved.helpful_tip_remaining,
          };
        }
        if (row.clip_id === item.clip_id) {
          return {
            ...row,
            best_feedback_remaining: resolved.best_feedback_remaining,
            helpful_tip_remaining: resolved.helpful_tip_remaining,
          };
        }
        return row;
      }),
    );

    setMyClips((prev) =>
      prev.map((c) =>
        c.clip_id === item.clip_id
          ? {
              ...c,
              best_feedback_remaining: resolved.best_feedback_remaining,
              helpful_tip_remaining: resolved.helpful_tip_remaining,
            }
          : c,
      ),
    );

    refreshAppData();
  };

  const handleFlagFake = async (item: SupportKudosItem) => {
    if (pendingSupportId) return;
    setPendingSupportId(item.support_id);
    const toastId = toast.loading(t.inbox.flagFakeBtn);

    const res = await flagFakeSupportAction({ support_id: item.support_id });
    setPendingSupportId(null);
    setConfirmFlagId(null);

    if (!res.ok) {
      const errMsg = res.error ?? "";
      const isSchemaError =
        errMsg.includes("Could not find") ||
        errMsg.includes("PGRST") ||
        errMsg.includes("does not exist") ||
        errMsg.includes("42703") ||
        errMsg.includes("42P01");
      if (!isSchemaError) {
        toast.update(toastId, {
          type: "error",
          title: errMsg || t.inbox.flagFakeBtn,
          duration: 5000,
        });
        return;
      }
    }

    saveLocalFlaggedSupport(
      profile.uid,
      item.support_id,
      item.supporter_university,
    );
    handleMarkOneRead(item.support_id);

    toast.update(toastId, {
      type: "warning",
      title:
        locale === "th"
          ? "แจ้งคอมเมนต์ไม่พบแล้ว · หักแต้มมหาลัยผู้ส่ง -30 pts (บทลงโทษ 3x)"
          : "Flagged as fake · -30 pts (3x penalty) deducted from sender's university",
      duration: 5000,
    });

    setItems((prev) =>
      prev.map((row) =>
        row.support_id === item.support_id
          ? { ...row, is_flagged_fake: true }
          : row,
      ),
    );
    refreshAppData();
  };

  const renderKudosCard = (item: SupportKudosItem) => {
    const budget = clipBudgets.get(item.clip_id) ?? {
      best: item.best_feedback_remaining ?? 1,
      helpful: item.helpful_tip_remaining ?? 2,
    };
    const isRead = readIds.has(item.support_id);
    const isDirectorySource = item.source === "DIRECTORY";
    const isRewarded =
      Boolean(item.reward_type) && item.reward_type !== "NONE";
    const isFlagged = Boolean(item.is_flagged_fake);
    const isWeeklyLocked =
      !isRewarded &&
      rewardedPairsByWeek.has(`${item.week_id}:${item.supporter_uid}`);
    const sameUni = isSameUniversity(profile.university, item.supporter_university);
    const compactSupporterUni = item.supporter_university
      ? formatUniversityCompact(item.supporter_university, locale) ||
        item.supporter_university
      : null;
    const isPending = pendingSupportId === item.support_id;
    const isConfirmingFlag = confirmFlagId === item.support_id;

    const canAwardBest =
      !isDirectorySource &&
      !isRewarded &&
      !isFlagged &&
      !isWeeklyLocked &&
      budget.best > 0 &&
      !isPending;
    const canAwardHelpful =
      !isDirectorySource &&
      !isRewarded &&
      !isFlagged &&
      !isWeeklyLocked &&
      budget.helpful > 0 &&
      !isPending;

    return (
      <div
        key={item.support_id}
        className={`flex flex-col gap-3 rounded-2xl border p-4 transition-opacity ${
          isFlagged
            ? "border-[#D93025]/25 bg-[#FCE8E6]/35"
            : item.reward_type === "BEST_FEEDBACK"
              ? "border-[#FBBC04] bg-[#FEF7E0]/40"
              : isRead
                ? "border-[rgba(26,26,24,0.06)] bg-[#FAFAFA]"
                : "border-[rgba(26,26,24,0.1)] bg-[#FFFFFF]"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar
              src={item.supporter_avatar_url}
              name={item.supporter_name}
              size="lg"
              highlight="gold"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="thai-safe truncate text-base font-semibold text-[#1A1A18]">
                  {item.supporter_name}
                </p>
                {!isRead ? (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#EA4335]" aria-label="Unread" />
                ) : null}
                {compactSupporterUni ? (
                  <span className="thai-safe rounded-md bg-[#F1F1EE] px-2 py-0.5 text-[11px] font-medium text-[#575752]">
                    {compactSupporterUni}
                  </span>
                ) : null}
                {sameUni ? (
                  <span className="thai-safe rounded-md bg-[#FEF7E0] px-2 py-0.5 text-[11px] font-medium text-[#8A5300]">
                    {t.inbox.sameUniTag}
                  </span>
                ) : null}
              </div>
              <p className="tabular-nums text-xs text-[#575752]">
                {item.supporter_gsa_id} ·{" "}
                {formatRelativeBangkok(item.created_at, locale)}
                {item.watch_duration_sec ? ` · ${item.watch_duration_sec}s` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!isRead ? (
              <button
                type="button"
                onClick={() => handleMarkOneRead(item.support_id)}
                className="thai-safe inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] transition-colors hover:bg-[#F1F5F9]"
              >
                <Check className="h-3 w-3 text-[#188038] stroke-[2.2]" aria-hidden="true" />
                <span>{locale === "th" ? "อ่านแล้ว" : "Mark read"}</span>
              </button>
            ) : (
              <span className="thai-safe inline-flex items-center gap-1 rounded-lg bg-[#E6F4EA] px-2 py-1 text-[11px] font-semibold text-[#137333]">
                <CheckCheck className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                <span>{locale === "th" ? "อ่านแล้ว" : "Read"}</span>
              </span>
            )}
            <span
              className={`thai-safe rounded-lg px-2 py-1 text-[11px] font-semibold ${
                isDirectorySource
                  ? "bg-[#F1F1EE] text-[#575752]"
                  : "bg-[#FEF7E0] text-[#8A5300]"
              }`}
            >
              {isDirectorySource
                ? t.inbox.sourceDirectoryBadge
                : t.inbox.sourceQueueBadge}
            </span>
            {item.mission_number ? (
              <span className="rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] px-2 py-1 text-xs font-medium text-[#1A1A18]">
                {t.hub.missionLabel}
                {item.mission_number}
              </span>
            ) : null}
            {item.platform ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] px-2 py-1 text-xs font-medium text-[#1A1A18]">
                <PlatformIcon platform={item.platform} className="h-3.5 w-3.5 shrink-0" />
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

        {/* Source Clip Context Bar — Always clear which clip this comment came from */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            {item.platform ? (
              <PlatformIcon platform={item.platform} className="h-3.5 w-3.5 shrink-0" />
            ) : null}
            <span className="thai-safe truncate font-medium text-[#475569]">
              {locale === "th" ? "จากคลิป:" : "On clip:"}{" "}
              <strong className="font-semibold text-[#0F172A]">
                {item.mission_number
                  ? `${t.hub.missionLabel}${item.mission_number}`
                  : platformLabel(item.platform ?? "OTHER")}
              </strong>
              {item.help_prompt ? ` · “${item.help_prompt}”` : ""}
            </span>
          </div>
          {item.video_url ? (
            <a
              href={item.video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="thai-safe inline-flex shrink-0 cursor-pointer items-center gap-1 font-semibold text-[#1A73E8] hover:underline"
            >
              <span>{locale === "th" ? "เปิดดูคลิปต้นทาง" : "Open clip"}</span>
              <ExternalLink className="h-3 w-3 stroke-[2]" aria-hidden="true" />
            </a>
          ) : null}
        </div>

        {/* Body Large 16px Thai-safe Kudos text */}
        <p className="thai-safe break-words text-base leading-relaxed text-[#1A1A18]">
          {item.kudos_message}
        </p>

        {/* Reward Status / Creator Honey Award Controls + Anti-Collusion Guardrails */}
        <div className="flex flex-col gap-2 border-t border-[rgba(26,26,24,0.08)] pt-3">
          {isFlagged ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="thai-safe inline-flex items-center gap-1.5 rounded-lg bg-[#FCE8E6] px-2.5 py-1 text-xs font-semibold text-[#8C1D18]">
                <Flag className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                {t.inbox.flaggedBadge}
              </span>
              {item.video_url ? (
                <a
                  href={item.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#1A73E8] hover:bg-[#E8F0FE]"
                >
                  <span>{t.inbox.watchClip}</span>
                  <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          ) : isRewarded ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`thai-safe inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  item.reward_type === "BEST_FEEDBACK"
                    ? "bg-[#FBBC04] text-[#291F00]"
                    : item.reward_type === "HELPFUL_TIP"
                      ? "bg-[#E6F4EA] text-[#188038]"
                      : "bg-[#F1F1EE] text-[#575752]"
                }`}
              >
                {item.reward_type === "BEST_FEEDBACK"
                  ? t.inbox.bestFeedbackBadge
                  : item.reward_type === "HELPFUL_TIP"
                    ? t.inbox.helpfulTipBadge
                    : t.inbox.thankYouBadge}
              </span>
              {item.video_url ? (
                <a
                  href={item.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#1A73E8] hover:bg-[#E8F0FE]"
                >
                  <span>{t.inbox.watchClip}</span>
                  <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {/* Guardrail Lock Explanations */}
              {isDirectorySource ? (
                <p className="thai-safe inline-flex items-center gap-1.5 text-xs text-[#575752]">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#7A7A74]" aria-hidden="true" />
                  <span>{t.inbox.lockedDirectory}</span>
                </p>
              ) : isWeeklyLocked ? (
                <p className="thai-safe inline-flex items-center gap-1.5 text-xs text-[#8A5300]">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#8A5300]" aria-hidden="true" />
                  <span>{t.inbox.lockedWeeklyLock}</span>
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {!isDirectorySource ? (
                    <>
                      <button
                        type="button"
                        disabled={!canAwardBest}
                        onClick={() => void handleAwardHoney(item, "BEST_FEEDBACK")}
                        title={
                          isWeeklyLocked
                            ? t.inbox.lockedWeeklyLock
                            : budget.best <= 0
                              ? t.inbox.lockedNoQuota
                              : t.inbox.bestFeedbackBtn
                        }
                        className="taste-btn thai-safe inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#FBBC04] px-3.5 py-1.5 text-xs font-bold text-[#451A03] hover:bg-[#F5B400] disabled:cursor-not-allowed disabled:bg-[#F1F5F9] disabled:text-[#94A3B8]"
                      >
                        <Award className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                        <span>{t.inbox.bestFeedbackBtn} · +20 pts</span>
                      </button>

                      <button
                        type="button"
                        disabled={!canAwardHelpful}
                        onClick={() => void handleAwardHoney(item, "HELPFUL_TIP")}
                        title={
                          isWeeklyLocked
                            ? t.inbox.lockedWeeklyLock
                            : budget.helpful <= 0
                              ? t.inbox.lockedNoQuota
                              : t.inbox.helpfulTipBtn
                        }
                        className="taste-btn thai-safe inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#34A853]/35 bg-[#E6F4EA] px-3.5 py-1.5 text-xs font-bold text-[#137333] hover:bg-[#D8EFE0] disabled:cursor-not-allowed disabled:border-[#E2E8F0] disabled:bg-[#F1F5F9] disabled:text-[#94A3B8]"
                      >
                        <Lightbulb className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                        <span>{t.inbox.helpfulTipBtn} · +10 pts</span>
                      </button>
                    </>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isConfirmingFlag ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => void handleFlagFake(item)}
                        className="thai-safe inline-flex min-h-[36px] items-center rounded-lg bg-[#D93025] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#B3261E] disabled:opacity-60"
                      >
                        {t.inbox.flagFakeConfirm}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmFlagId(null)}
                        className="thai-safe inline-flex min-h-[36px] items-center rounded-lg border border-[rgba(26,26,24,0.12)] bg-white px-2.5 py-1 text-xs font-medium text-[#575752]"
                      >
                        {t.inbox.flagFakeCancel}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setConfirmFlagId(item.support_id)}
                      className="thai-safe inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-[#7A7A74] transition-colors hover:bg-[#FCE8E6] hover:text-[#D93025]"
                    >
                      <Flag className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                      <span>{t.inbox.flagFakeBtn}</span>
                    </button>
                  )}

                  {item.video_url ? (
                    <a
                      href={item.video_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#1A73E8] hover:bg-[#E8F0FE]"
                    >
                      <span>{t.inbox.watchClip}</span>
                      <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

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

        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="taste-btn thai-safe inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
            >
              <CheckCheck className="h-4 w-4 text-[#34A853] stroke-[2.2]" aria-hidden="true" />
              <span>
                {locale === "th"
                  ? `อ่านทั้งหมด (${unreadCount})`
                  : `Mark all read (${unreadCount})`}
              </span>
            </button>
          ) : items.length > 0 ? (
            <span className="thai-safe inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#E6F4EA] px-3 py-2 text-xs font-semibold text-[#137333]">
              <CheckCheck className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>{locale === "th" ? "อ่านครบแล้ว" : "All caught up"}</span>
            </span>
          ) : null}

          <span className="tabular-nums rounded-xl border border-[rgba(26,26,24,0.1)] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#1A1A18]">
            {items.length} {t.inbox.receivedCountSuffix}
          </span>
        </div>
      </div>

      {/* Live Rank Overtake & Rival Alert Cards */}
      {(() => {
        const visibleNotices = rivalNotices.filter(
          (n) => !dismissedNoticeIds.includes(n.id),
        );
        if (visibleNotices.length === 0) return null;
        return (
          <div className="flex flex-col gap-2.5">
            {visibleNotices.map((notice) => {
              const isOvertaken = notice.tone === "OVERTAKEN";
              const isDefending = notice.tone === "DEFENDING";
              const containerClass = isOvertaken
                ? "border-[#EA4335]/45 bg-[#FCE8E6]"
                : isDefending
                  ? "border-[#FBBC04]/60 bg-[#FEF7E0]"
                  : "border-[#1A73E8]/35 bg-[#E8F0FE]";
              const ctaClass = isOvertaken
                ? "bg-[#C5221F] text-white hover:bg-[#A50E0E]"
                : isDefending
                  ? "bg-[#0F172A] text-white hover:bg-[#1E293B]"
                  : "bg-[#1A73E8] text-white hover:bg-[#1557B0]";

              return (
                <div
                  key={notice.id}
                  className={`gsa-card-rise flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 shadow-xs ${containerClass}`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {notice.rivalName ? (
                      <UserAvatar
                        src={notice.rivalAvatarUrl}
                        name={notice.rivalName}
                        size="md"
                        frame={notice.rivalFrame}
                      />
                    ) : (
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                          isOvertaken
                            ? "bg-[#C5221F] text-white"
                            : isDefending
                              ? "bg-[#FBBC04] text-[#451A03]"
                              : "bg-[#1A73E8] text-white"
                        }`}
                      >
                        {isOvertaken ? (
                          <TrendingDown className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
                        ) : isDefending ? (
                          <Crown className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
                        ) : (
                          <Swords className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
                        )}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="thai-safe text-xs font-extrabold text-[#0F172A] sm:text-sm">
                          {isTh ? notice.titleTh : notice.titleEn}
                        </span>
                      </div>
                      <p className="thai-safe mt-0.5 text-xs text-[#475569]">
                        {isTh ? notice.descTh : notice.descEn}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={notice.ctaHref}
                      className={`taste-btn thai-safe inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors active:scale-95 ${ctaClass}`}
                    >
                      <Flame className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                      <span>{isTh ? notice.ctaTh : notice.ctaEn}</span>
                      <ArrowRight className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        setDismissedNoticeIds((prev) => [...prev, notice.id])
                      }
                      aria-label={isTh ? "ปิดการแจ้งเตือน" : "Dismiss"}
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#475569] hover:bg-black/5"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* Received Peer Cheers Section (+3 pts & Buzz Tree Fertilizer per cheer!) */}
      {receivedCheers.length > 0 ? (
        <section
          aria-label={isTh ? "กำลังใจจากเพื่อน GSA" : "Peer Cheers Received"}
          className="flex flex-col gap-3 rounded-2xl border border-[#34A853]/35 bg-[#E6F4EA]/55 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FEF7E0] text-[#B45309] ring-1 ring-[#FBBC04]/45">
                <Heart className="h-4 w-4 fill-current stroke-[2]" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="thai-safe text-sm font-bold text-[#0F172A]">
                    {isTh
                      ? `เพื่อน ${receivedCheers.length} คนส่งกำลังใจให้คุณ!`
                      : `${receivedCheers.length} Peer Cheers Received!`}
                  </h2>
                  <span className="tabular-nums rounded-full bg-[#188038] px-2 py-0.5 text-[10px] font-bold text-white">
                    +{Math.min(30, receivedCheers.length * 3)} PTS & ปุ๋ยต้นไม้
                  </span>
                </div>
                <p className="thai-safe text-xs text-[#475569]">
                  {isTh
                    ? "แต้มกำลังใจเข้าคะแนนสากลแล้ว และแปลงเป็นปุ๋ยไปกดรดน้ำต้นไม้ Buzz Tree ได้ทันที!"
                    : "Cheer bonus points are added to your global score and ready to pour onto Buzz Tree!"}
                </p>
              </div>
            </div>

            <Link
              href="/tree"
              className="taste-btn thai-safe inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#188038] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#137333] active:scale-95"
            >
              <TreePine className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
              <span>{isTh ? "ไปรดน้ำต้นไม้ Buzz Tree" : "Pour on Buzz Tree"}</span>
            </Link>
          </div>

          <div className="flex flex-wrap gap-2">
            {receivedCheers.slice(0, 8).map((c) => {
              const uniShort =
                formatUniversityCompact(c.sender_university, locale) ||
                c.sender_university;
              return (
                <div
                  key={c.id}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white py-1 pr-3 pl-1.5 text-xs shadow-2xs"
                >
                  <UserAvatar
                    src={c.sender_avatar_url}
                    name={c.sender_name}
                    size="xs"
                    frame={(c.sender_frame as AvatarFrameId | undefined) ?? "none"}
                  />
                  <span className="thai-safe font-semibold text-[#0F172A]">
                    {c.sender_name}
                  </span>
                  {uniShort ? (
                    <span className="thai-safe text-[10px] text-[#64748B]">
                      · {uniShort}
                    </span>
                  ) : null}
                  <span className="tabular-nums rounded-full bg-[#E6F4EA] px-1.5 py-0.5 text-[10px] font-bold text-[#137333]">
                    +{c.points_awarded}
                  </span>
                </div>
              );
            })}
            {receivedCheers.length > 8 ? (
              <span className="thai-safe inline-flex items-center rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-[#475569]">
                +{receivedCheers.length - 8} {isTh ? "คน" : "more"}
              </span>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Active Weekly Clips Honey Budget Strip */}
      {myClips.length > 0 ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {myClips.map((clip) => (
            <div
              key={clip.clip_id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#FBBC04]/40 bg-[#FEF7E0]/70 px-3 py-2.5 text-xs text-[#291F00]"
            >
              <span className="thai-safe font-semibold text-[#0F172A]">
                W{clip.mission_week ?? 7} · {t.hub.missionLabel}
                {clip.mission_number}
              </span>
              <span className="tabular-nums inline-flex items-center gap-1.5 font-medium text-[#451A03]">
                <span className="inline-flex items-center gap-0.5">
                  <Crown className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                  {clip.best_feedback_remaining ?? 1}/1
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-0.5">
                  <Lightbulb className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                  {clip.helpful_tip_remaining ?? 2}/2
                </span>
              </span>
            </div>
          ))}
        </div>
      ) : null}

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
            {t.inbox.filterAll} ({items.length})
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

      {items.length === 0 ? (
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
              "--m3e-outlined-card-container-color": "var(--surface-card)",
              "--m3e-outlined-card-outline-color": "var(--border-hairline)",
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
