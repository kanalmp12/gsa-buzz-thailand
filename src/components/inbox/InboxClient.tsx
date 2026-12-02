"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import { M3eFilterChip, M3eFilterChipSet } from "@m3e/react/chips";
import styles from "./InboxClient.module.css";
import type { M3eFilterChipSetElement } from "@m3e/web/chips";
import {
  ArrowRight,
  Award,
  Check,
  CheckCheck,
  Crown,
  ExternalLink,
  Flag,
  Heart,
  HeartHandshake,
  Inbox,
  Lightbulb,
  Lock,
  Plus,
  TreePine,
  Zap,
} from "lucide-react";
import { awardHoneyAction, flagFakeSupportAction } from "@/app/actions";
import { createClient } from "@/lib/supabase/client";
import { useLocale } from "@/components/i18n/LocaleContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  formatRelativeBangkok,
  isSameUniversity,
  platformLabel,
} from "@/lib/buzz";
import { formatUniversityCompact } from "@/lib/universities";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import type { HoneyRewardTier, ReceivedCheerItem, SupportKudosItem } from "@/types/buzz";

export interface InboxClientProps {
  kudosItems: SupportKudosItem[];
  currentWeekId: string;
  receivedCheers?: ReceivedCheerItem[];
}

type MissionFilter = "ALL" | "1" | "2" | "3";

export function InboxClient({ kudosItems, currentWeekId, receivedCheers = [] }: InboxClientProps) {
  const { locale, t } = useLocale();
  const {
    profile,
    equippedFrame,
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

  useEffect(() => {
    setItems(kudosItems);
    setReadIds(new Set(kudosItems.filter((item) => item.creator_read_at).map((item) => item.support_id)));
  }, [kudosItems]);

  const unreadCount = useMemo(
    () => items.filter((item) => item.week_id === currentWeekId && !readIds.has(item.support_id)).length,
    [items, readIds, currentWeekId],
  );

  useEffect(() => {
    setUnreadKudosCount(unreadCount);
  }, [unreadCount, setUnreadKudosCount]);

  const markRead = async (ids: string[]) => {
    const { data, error } = await createClient().rpc("mark_inbox_read", { p_ids: ids });
    if (error) {
      toast.error(locale === "th" ? "บันทึกสถานะอ่านไม่สำเร็จ" : "Could not mark messages as read.");
      return false;
    }
    setReadIds((prev) => new Set([...prev, ...((data ?? []) as string[])]));
    return true;
  };

  const handleMarkOneRead = (supportId: string) => void markRead([supportId]);

  const handleMarkAllRead = async () => {
    const ids = items.filter((item) => !readIds.has(item.support_id)).map((item) => item.support_id);
    if (ids.length === 0 || !(await markRead(ids))) return;
    showToast(locale === "th" ? "ทำเครื่องหมายว่าอ่านคอมเมนต์ทั้งหมดแล้ว" : "All comments marked as read", "success");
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

    const res = await awardHoneyAction({ support_id: item.support_id, tier }).catch(() => null);
    setPendingSupportId(null);
    if (!res?.ok || !res.data) {
      toast.update(toastId, {
        type: "error",
        title: res?.error || t.inbox.lockedNoQuota,
        duration: 5500,
      });
      return;
    }
    const resolved = res.data;
    refreshAppData();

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

    const res = await flagFakeSupportAction({ support_id: item.support_id }).catch(() => null);
    setPendingSupportId(null);
    setConfirmFlagId(null);

    if (!res?.ok) {
      toast.update(toastId, { type: "error", title: res?.error || t.inbox.flagFakeBtn, duration: 5000 });
      return;
    }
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
      <article
        key={item.support_id}
        className={styles.message}
        data-state={isFlagged ? "flagged" : item.reward_type === "BEST_FEEDBACK" ? "awarded" : isRead ? "read" : "unread"}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar
              src={item.supporter_avatar_url}
              name={item.supporter_name}
              size="lg"
              frame={
                item.supporter_uid === profile.uid
                  ? equippedFrame
                  : sanitizeAvatarFrameId(item.supporter_frame)
              }
              highlight="gold"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="thai-safe truncate text-base font-semibold text-on-surface">
                  {item.supporter_name}
                </p>
                {!isRead ? (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-error" aria-label={locale === "th" ? "ยังไม่อ่าน" : "Unread"} />
                ) : null}
                {compactSupporterUni ? (
                  <span className="thai-safe rounded-md bg-surface-container px-2 py-0.5 text-[11px] font-medium text-on-surface-variant">
                    {compactSupporterUni}
                  </span>
                ) : null}
                {sameUni ? (
                  <span className="thai-safe rounded-md bg-honey-container px-2 py-0.5 text-[11px] font-medium text-tertiary">
                    {t.inbox.sameUniTag}
                  </span>
                ) : null}
              </div>
              <p className="tabular-nums text-xs text-on-surface-variant">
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
                className="thai-safe inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-outline bg-surface-container-lowest px-2.5 py-1 text-[11px] font-semibold text-on-surface transition-colors hover:bg-surface-container"
              >
                <Check className="h-3 w-3 text-secondary stroke-[2.2]" aria-hidden="true" />
                <span>{locale === "th" ? "ทำเครื่องหมายว่าอ่านแล้ว" : "Mark read"}</span>
              </button>
            ) : (
              <span className="thai-safe inline-flex items-center gap-1 rounded-lg bg-secondary-container px-2 py-1 text-[11px] font-semibold text-on-secondary-container">
                <CheckCheck className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                <span>{locale === "th" ? "อ่านแล้ว" : "Read"}</span>
              </span>
            )}
            <span
              className={`thai-safe rounded-lg px-2 py-1 text-[11px] font-semibold ${
                isDirectorySource
                  ? "bg-surface-container text-on-surface-variant"
                  : "bg-honey-container text-tertiary"
              }`}
            >
              {isDirectorySource
                ? t.inbox.sourceDirectoryBadge
                : t.inbox.sourceQueueBadge}
            </span>
            {item.mission_number ? (
              <span className="rounded-lg border border-outline-variant bg-surface-container-low px-2 py-1 text-xs font-medium text-on-surface">
                {t.hub.missionLabel}
                {item.mission_number}
              </span>
            ) : null}
            {item.platform ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low px-2 py-1 text-xs font-medium text-on-surface">
                <PlatformIcon platform={item.platform} className="h-3.5 w-3.5 shrink-0" />
                <span>{platformLabel(item.platform)}</span>
              </span>
            ) : null}
            {item.week_id !== currentWeekId ? (
              <span className="tabular-nums rounded-lg bg-surface-container px-2 py-1 text-xs font-medium text-on-surface-variant">
                {item.week_id}
              </span>
            ) : null}
          </div>
        </div>

        {/* Body Large 16px Thai-safe Kudos text */}
        <p className={styles.messageText}>
          {item.kudos_message}
        </p>

        {/* Reward Status / Creator Honey Award Controls + Anti-Collusion Guardrails */}
        <div className="flex flex-col gap-2 border-t border-outline-variant pt-3">
          {isFlagged ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="thai-safe inline-flex items-center gap-1.5 rounded-lg bg-error-container px-2.5 py-1 text-xs font-semibold text-on-error-container">
                <Flag className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                {t.inbox.flaggedBadge}
              </span>
              {item.video_url ? (
                <a
                  href={item.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-primary hover:bg-primary-container"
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
                    ? "bg-honey text-on-honey-container"
                    : item.reward_type === "HELPFUL_TIP"
                      ? "bg-secondary-container text-secondary"
                      : "bg-surface-container text-on-surface-variant"
                }`}
              >
                {item.reward_type === "BEST_FEEDBACK" ? (
                  <>
                    <Crown className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                    <span>{t.inbox.bestFeedbackBadge}</span>
                  </>
                ) : item.reward_type === "HELPFUL_TIP" ? (
                  <>
                    <Lightbulb className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                    <span>{t.inbox.helpfulTipBadge}</span>
                  </>
                ) : (
                  <>
                    <Heart className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                    <span>{t.inbox.thankYouBadge}</span>
                  </>
                )}
              </span>
              {item.video_url ? (
                <a
                  href={item.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-primary hover:bg-primary-container"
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
                <p className="thai-safe inline-flex items-center gap-1.5 text-xs text-on-surface-variant">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                  <span>{t.inbox.lockedDirectory}</span>
                </p>
              ) : isWeeklyLocked ? (
                <p className="thai-safe inline-flex items-center gap-1.5 text-xs text-tertiary">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-tertiary" aria-hidden="true" />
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
                        className="taste-btn thai-safe inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-honey px-3.5 py-1.5 text-xs font-semibold text-on-honey-container hover:bg-honey-hover disabled:cursor-not-allowed disabled:bg-surface-container disabled:text-disabled-content"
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
                        className="taste-btn thai-safe inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-secondary/35 bg-secondary-container px-3.5 py-1.5 text-xs font-semibold text-on-secondary-container hover:bg-secondary-container disabled:cursor-not-allowed disabled:border-outline-variant disabled:bg-surface-container disabled:text-disabled-content"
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
                        className="thai-safe inline-flex min-h-[36px] items-center rounded-lg bg-error px-2.5 py-1 text-xs font-semibold text-white hover:bg-error disabled:opacity-60"
                      >
                        {t.inbox.flagFakeConfirm}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmFlagId(null)}
                        className="thai-safe inline-flex min-h-[36px] items-center rounded-lg border border-outline bg-surface-container-lowest px-2.5 py-1 text-xs font-medium text-on-surface-variant"
                      >
                        {t.inbox.flagFakeCancel}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setConfirmFlagId(item.support_id)}
                      className="thai-safe inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted transition-colors hover:bg-error-container hover:text-error"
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
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-primary hover:bg-primary-container"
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
      </article>
    );
  };

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.intro}>
          <span className={styles.heroIcon}><Inbox size={26} aria-hidden="true" /></span>
          <h1>{t.inbox.title}</h1>
          <p>{t.inbox.subtitle}</p>
        </div>
        <div className={styles.summary}>
          <div className={styles.stat}>
            <strong>{unreadCount.toLocaleString(locale)}</strong>
            <span>{locale === "th" ? "คอมเมนต์ยังไม่อ่าน" : "Unread comments"}</span>
          </div>
          <p>{items.length.toLocaleString(locale)} {t.inbox.receivedCountSuffix}</p>
          {unreadCount > 0 && (
            <M3eButton variant="filled" size="medium" onClick={handleMarkAllRead}>
              <CheckCheck slot="icon" size={18} aria-hidden="true" />
              {locale === "th" ? "ทำเครื่องหมายว่าอ่านทั้งหมด" : "Mark all as read"}
            </M3eButton>
          )}
        </div>
      </header>

      <div className={styles.layout} data-cheers={receivedCheers.length > 0}>
        <section className={styles.comments} aria-labelledby="inbox-comments-title">
          <h2 id="inbox-comments-title" className={styles.sectionTitle}>
            {locale === "th" ? "คอมเมนต์จากเพื่อน" : "Comments from peers"}
          </h2>
          {/* Active Weekly Clips Honey Budget Strip */}
          {myClips.length > 0 ? (
            <div className={styles.budgets}>
              {myClips.map((clip) => (
                <div
                  key={clip.clip_id}
                  className={styles.budget}
                >
                  <span className="thai-safe font-semibold text-on-surface">
                    W{clip.mission_week ?? "–"} · {t.hub.missionLabel}
                    {clip.mission_number}
                  </span>
                  <span className="tabular-nums inline-flex items-center gap-1.5 font-medium">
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
          {items.length > 0 && (
          <div>
            <M3eFilterChipSet
              aria-label={locale === "th" ? "กรองตามภารกิจ" : "Filter by mission"}
              multi={false}
              onChange={handleFilterChange}
              className="flex-wrap"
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
          )}

          {items.length === 0 ? (
            <div className={styles.empty}>
                <div className={styles.emptyIcon}>
                  <HeartHandshake
                    className="h-8 w-8 stroke-[1.7]"
                    aria-hidden="true"
                  />
                </div>
                <div className="max-w-md space-y-1">
                  <p className="thai-safe text-base font-semibold text-on-surface">
                    {t.inbox.emptyAllTitle}
                  </p>
                  <p className="thai-safe text-sm text-on-surface-variant">
                    {t.inbox.emptyAllDesc}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {ticketSummary.remainingUnlockedCount > 0 ? (
                    <M3eButton
                      variant="filled"
                      size="medium"
                      className="buzz-btn-primary min-h-[48px]"
                      onClick={() => openSubmitSheet(1)}
                    >
                      <Plus slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                      {t.hub.submitMissionBtn}1
                    </M3eButton>
                  ) : null}
                  <Link href="/hub" className={styles.hubLink}>
                    <Zap size={17} aria-hidden="true" />
                    {t.inbox.goHub}
                  </Link>
                </div>
            </div>
          ) : filteredItems.length === 0 ? (
            <M3eCard
              variant="outlined"
              className="w-full"
              style={
                {
                  "--m3e-outlined-card-container-color": "var(--md-sys-color-surface-container-lowest)",
                  "--m3e-outlined-card-outline-color": "var(--md-sys-color-outline-variant)",
                } as React.CSSProperties
              }
            >
              <div
                slot="content"
                className="flex flex-col items-center justify-center gap-2 py-8 text-center"
              >
                <Inbox
                  className="h-[18px] w-[18px] text-muted stroke-[1.5]"
                  aria-hidden="true"
                />
                <p className="thai-safe text-base font-semibold text-on-surface">
                  {t.inbox.emptyFilterTitle}
                </p>
                <p className="thai-safe text-sm text-on-surface-variant">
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
                  <h2 className="text-sm font-semibold text-on-surface-variant">
                    {t.inbox.thisWeek} ({currentWeekItems.length})
                  </h2>
                  <div className="flex flex-col gap-3">
                    {currentWeekItems.map(renderKudosCard)}
                  </div>
                </section>
              ) : null}

              {pastWeekItems.length > 0 ? (
                <section aria-label={t.inbox.pastWeeks} className="flex flex-col gap-3">
                  <h2 className="text-sm font-semibold text-on-surface-variant">
                    {t.inbox.pastWeeks} ({pastWeekItems.length})
                  </h2>
                  <div className="flex flex-col gap-3">
                    {pastWeekItems.map(renderKudosCard)}
                  </div>
                </section>
              ) : null}
            </div>
          )}
        </section>
        {receivedCheers.length > 0 && (
          <section className={styles.cheers} aria-labelledby="inbox-cheers-title">
            <div className={styles.cheerHeading}>
              <span className={styles.cheerIcon}><Heart size={22} fill="currentColor" aria-hidden="true" /></span>
              <div>
                <h2 id="inbox-cheers-title" className={styles.sectionTitle}>
                  {locale === "th" ? "กำลังใจจากเพื่อน" : "Cheers from peers"}
                </h2>
                <p>
                  {locale === "th"
                    ? `${receivedCheers.length} ครั้ง · ได้รับสูงสุด +${Math.min(30, receivedCheers.length * 3)} แต้ม`
                    : `${receivedCheers.length} cheers · Up to +${Math.min(30, receivedCheers.length * 3)} points`}
                </p>
              </div>
            </div>
            <ul className={styles.senders}>
              {receivedCheers.slice(0, 8).map((cheer) => {
                const university = formatUniversityCompact(cheer.sender_university, locale) || cheer.sender_university;
                return (
                  <li key={cheer.id} className={styles.sender}>
                    <UserAvatar
                      src={cheer.sender_avatar_url}
                      name={cheer.sender_name}
                      size="sm"
                      frame={cheer.sender_uid === profile.uid ? equippedFrame : sanitizeAvatarFrameId(cheer.sender_frame)}
                      highlight="gold"
                    />
                    <span className="min-w-0">
                      <strong>{cheer.sender_name}</strong>
                      {university && <small>{university}</small>}
                    </span>
                    <span className={styles.cheerPoints}>+{cheer.points_awarded}</span>
                  </li>
                );
              })}
            </ul>
            {receivedCheers.length > 8 && (
              <p>{locale === "th" ? `อีก ${receivedCheers.length - 8} ครั้ง` : `+${receivedCheers.length - 8} more cheers`}</p>
            )}
            <Link href="/tree" className={styles.treeLink}>
              <TreePine size={18} aria-hidden="true" />
              {locale === "th" ? "ใช้แต้มกับ Buzz Tree" : "Use points in Buzz Tree"}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>
        )}
      </div>
    </div>
  );
}
