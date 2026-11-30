"use client";

import {
  CURRENT_CAMPAIGN_WEEK,
  computeBacklogTicketSummary,
} from "@/lib/buzz";
import type {
  ClipItem,
  HoneyRewardTier,
  SupportKudosItem,
  SystemFeedbackItem,
  UniversityRankingEntry,
  WalletSummary,
} from "@/types/buzz";

export const LOCAL_BACKUP_STORAGE_KEY = "gsa_buzz_local_v1";
const LEGACY_BACKUP_STORAGE_KEY = "gsa_buzz_backup_v1";

export interface LocalBuzzEntry {
  clip_id: string;
  kudos_message: string;
  week_id: string;
  bangkok_date: string;
  buzz_more_awarded: number;
  created_at: string;
}

export interface LocalHoneyAwardEntry {
  support_id: string;
  clip_id: string;
  supporter_uid: string;
  supporter_name: string;
  tier: HoneyRewardTier;
  honey_awarded: number;
  buzz_more_bonus: number;
  created_at: string;
}

export interface UserLocalBackup {
  clips: ClipItem[];
  supports: LocalBuzzEntry[];
  honeyAwards: Record<string, LocalHoneyAwardEntry>;
  flaggedSupports: string[];
  feedbackItems: SystemFeedbackItem[];
  universityBonusPoints: Record<string, number>;
  updated_at: string;
}

type BackupStore = Record<string, UserLocalBackup>;

function emptyBackup(): UserLocalBackup {
  return {
    clips: [],
    supports: [],
    honeyAwards: {},
    flaggedSupports: [],
    feedbackItems: [],
    universityBonusPoints: {},
    updated_at: "",
  };
}

function normalizeEntry(raw: Partial<UserLocalBackup> | undefined): UserLocalBackup {
  if (!raw || typeof raw !== "object") return emptyBackup();
  return {
    clips: Array.isArray(raw.clips) ? raw.clips : [],
    supports: Array.isArray(raw.supports) ? raw.supports : [],
    honeyAwards:
      raw.honeyAwards && typeof raw.honeyAwards === "object"
        ? raw.honeyAwards
        : {},
    flaggedSupports: Array.isArray(raw.flaggedSupports)
      ? raw.flaggedSupports
      : [],
    feedbackItems: Array.isArray(raw.feedbackItems) ? raw.feedbackItems : [],
    universityBonusPoints:
      raw.universityBonusPoints && typeof raw.universityBonusPoints === "object"
        ? raw.universityBonusPoints
        : {},
    updated_at: typeof raw.updated_at === "string" ? raw.updated_at : "",
  };
}

function readStore(): BackupStore {
  if (typeof window === "undefined") return {};
  try {
    const raw =
      window.localStorage.getItem(LOCAL_BACKUP_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_BACKUP_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as BackupStore;
  } catch {
    return {};
  }
}

function writeStore(store: BackupStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_BACKUP_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota or private-mode errors gracefully.
  }
}

export function readLocalBackup(uid: string): UserLocalBackup {
  if (!uid) return emptyBackup();
  const store = readStore();
  return normalizeEntry(store[uid]);
}

export function addLocalUniversityPoints(
  uid: string,
  university: string | null | undefined,
  points: number,
): void {
  const uni = (university ?? "").trim();
  if (!uid || !uni || !Number.isFinite(points) || points <= 0) return;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const prev = Number(current.universityBonusPoints[uni] ?? 0);
  store[uid] = {
    ...current,
    universityBonusPoints: {
      ...current.universityBonusPoints,
      [uni]: prev + Math.round(points),
    },
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
}

export function getLocalUniversityBonus(
  uid: string,
  university: string | null | undefined,
): number {
  const uni = (university ?? "").trim();
  if (!uid || !uni) return 0;
  const backup = readLocalBackup(uid);
  const direct = Number(backup.universityBonusPoints[uni] ?? 0);
  if (direct > 0) return direct;
  // Also include total local Buzz + Honey + Feedback points if key wasn't seeded earlier
  const supportPts = backup.supports.reduce(
    (sum, s) => sum + (Number(s.buzz_more_awarded) || 10),
    0,
  );
  const awardPts = Object.values(backup.honeyAwards).reduce(
    (sum, a) => sum + (Number(a.buzz_more_bonus) || 0),
    0,
  );
  return supportPts + awardPts;
}

export function saveLocalClip(
  uid: string,
  clip: ClipItem,
  university?: string | null,
): void {
  if (!uid || !clip?.clip_id) return;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const filtered = current.clips.filter((c) => c.clip_id !== clip.clip_id);
  store[uid] = {
    ...current,
    clips: [clip, ...filtered].slice(0, 60),
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  if (university) {
    // Small participation credit funneled to university on clip submit
    addLocalUniversityPoints(uid, university, 5);
  }
}

export function saveLocalBuzz(
  uid: string,
  entry: LocalBuzzEntry,
  university?: string | null,
): void {
  if (!uid || !entry?.clip_id) return;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const alreadySaved = current.supports.some((s) => s.clip_id === entry.clip_id);
  const filtered = current.supports.filter((s) => s.clip_id !== entry.clip_id);
  store[uid] = {
    ...current,
    supports: [entry, ...filtered].slice(0, 120),
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  if (!alreadySaved && university) {
    addLocalUniversityPoints(uid, university, entry.buzz_more_awarded || 10);
  }
}

export function saveLocalHoneyAward(
  uid: string,
  award: LocalHoneyAwardEntry,
  university?: string | null,
): void {
  if (!uid || !award?.support_id) return;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const alreadyAwarded = Boolean(current.honeyAwards[award.support_id]);
  store[uid] = {
    ...current,
    honeyAwards: {
      ...current.honeyAwards,
      [award.support_id]: award,
    },
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  if (!alreadyAwarded && university && award.buzz_more_bonus > 0) {
    addLocalUniversityPoints(uid, university, award.buzz_more_bonus);
  }
}

export function saveLocalFlaggedSupport(uid: string, supportId: string): void {
  if (!uid || !supportId) return;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  if (current.flaggedSupports.includes(supportId)) return;
  store[uid] = {
    ...current,
    flaggedSupports: [...current.flaggedSupports, supportId],
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
}

export function saveLocalFeedback(
  uid: string,
  item: SystemFeedbackItem,
  university?: string | null,
  bonusPoints = 15,
): void {
  if (!uid || !item?.feedback_id) return;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const filtered = current.feedbackItems.filter(
    (f) => f.feedback_id !== item.feedback_id,
  );
  store[uid] = {
    ...current,
    feedbackItems: [item, ...filtered].slice(0, 40),
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  if (university && bonusPoints > 0) {
    addLocalUniversityPoints(uid, university, bonusPoints);
  }
}

export function getLocalSupportedClipIds(uid: string): Set<string> {
  const backup = readLocalBackup(uid);
  return new Set(backup.supports.map((s) => s.clip_id));
}

export function mergeClipsWithLocalBackup(
  uid: string,
  serverClips: ClipItem[],
): ClipItem[] {
  const backup = readLocalBackup(uid);
  if (backup.clips.length === 0) return serverClips;

  const byId = new Map<string, ClipItem>();
  for (const clip of serverClips) {
    byId.set(clip.clip_id, clip);
  }

  for (const localClip of backup.clips) {
    const existing = byId.get(localClip.clip_id);
    if (!existing) {
      const sameLogical = serverClips.some(
        (sc) =>
          sc.video_url === localClip.video_url &&
          sc.mission_number === localClip.mission_number,
      );
      if (!sameLogical) {
        byId.set(localClip.clip_id, localClip);
      }
    } else {
      byId.set(localClip.clip_id, {
        ...existing,
        help_prompt: existing.help_prompt || localClip.help_prompt,
        mission_week: existing.mission_week ?? localClip.mission_week,
      });
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export function mergeKudosWithLocalAwards(
  uid: string,
  serverItems: SupportKudosItem[],
): SupportKudosItem[] {
  const backup = readLocalBackup(uid);
  const awards = backup.honeyAwards;
  const flaggedSet = new Set(backup.flaggedSupports);

  if (Object.keys(awards).length === 0 && flaggedSet.size === 0) {
    return serverItems;
  }

  // Recompute remaining quotas per clip from local awards
  const usedBestByClip = new Map<string, number>();
  const usedTipByClip = new Map<string, number>();
  for (const award of Object.values(awards)) {
    if (award.tier === "BEST_FEEDBACK") {
      usedBestByClip.set(
        award.clip_id,
        (usedBestByClip.get(award.clip_id) ?? 0) + 1,
      );
    } else if (award.tier === "HELPFUL_TIP") {
      usedTipByClip.set(
        award.clip_id,
        (usedTipByClip.get(award.clip_id) ?? 0) + 1,
      );
    }
  }

  return serverItems.map((item) => {
    const localAward = awards[item.support_id];
    const usedBest = usedBestByClip.get(item.clip_id) ?? 0;
    const usedTip = usedTipByClip.get(item.clip_id) ?? 0;
    const nextBestRem = Math.max(
      0,
      (item.best_feedback_remaining ?? 1) -
        (item.reward_type === "BEST_FEEDBACK" ? 0 : usedBest),
    );
    const nextTipRem = Math.max(
      0,
      (item.helpful_tip_remaining ?? 2) -
        (item.reward_type === "HELPFUL_TIP" ? 0 : usedTip),
    );

    return {
      ...item,
      reward_type: localAward ? localAward.tier : item.reward_type,
      honey_awarded: localAward
        ? Math.max(item.honey_awarded ?? 0, localAward.honey_awarded)
        : item.honey_awarded,
      is_flagged_fake: item.is_flagged_fake || flaggedSet.has(item.support_id),
      best_feedback_remaining: nextBestRem,
      helpful_tip_remaining: nextTipRem,
    };
  });
}

export function mergeFeedbackWithLocalBackup(
  uid: string,
  serverItems: SystemFeedbackItem[],
): SystemFeedbackItem[] {
  const backup = readLocalBackup(uid);
  if (backup.feedbackItems.length === 0) return serverItems;

  const byId = new Map<string, SystemFeedbackItem>();
  for (const item of serverItems) {
    byId.set(item.feedback_id, item);
  }
  for (const localItem of backup.feedbackItems) {
    if (!byId.has(localItem.feedback_id)) {
      byId.set(localItem.feedback_id, localItem);
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export function mergeUniversitiesWithLocalPoints(
  uid: string,
  myUniversity: string | null | undefined,
  serverUnis: UniversityRankingEntry[],
): UniversityRankingEntry[] {
  const uni = (myUniversity ?? "").trim();
  const localBonus = getLocalUniversityBonus(uid, uni);
  if (!uni && serverUnis.length === 0) return [];

  const cloned = serverUnis.map((entry) => ({ ...entry }));
  if (uni && localBonus > 0) {
    const existing = cloned.find(
      (u) =>
        u.is_my_university ||
        u.university.trim().toLowerCase() === uni.toLowerCase(),
    );
    if (existing) {
      existing.weekly_buzz_more = Math.max(
        existing.weekly_buzz_more,
        existing.weekly_buzz_more + localBonus,
      );
      existing.is_my_university = true;
    } else {
      cloned.push({
        rank: cloned.length + 1,
        university: uni,
        weekly_buzz_more: localBonus,
        total_honey: 0,
        contributor_count: 1,
        is_my_university: true,
      });
    }
  }

  cloned.sort((a, b) => b.weekly_buzz_more - a.weekly_buzz_more);
  return cloned.map((u, idx) => ({
    ...u,
    rank: idx + 1,
  }));
}

export function mergeWalletWithLocalBackup(
  uid: string,
  weekId: string,
  serverWallet: WalletSummary,
  serverWeeklySupportCount: number,
  mergedMyClips: ClipItem[],
): { wallet: WalletSummary; weeklySupportCount: number } {
  const backup = readLocalBackup(uid);
  const hasAnyLocal =
    backup.supports.length > 0 ||
    backup.clips.length > 0 ||
    Object.keys(backup.honeyAwards).length > 0 ||
    backup.feedbackItems.length > 0;

  if (!hasAnyLocal) {
    return {
      wallet: serverWallet,
      weeklySupportCount: serverWeeklySupportCount,
    };
  }

  const weekSupports = backup.supports.filter((s) => s.week_id === weekId);
  const todaySupports = weekSupports.filter(
    (s) => s.bangkok_date === serverWallet.bangkok_date,
  );
  const localWeekBuzzMore =
    weekSupports.reduce(
      (sum, s) => sum + (Number(s.buzz_more_awarded) || 10),
      0,
    ) +
    Object.values(backup.honeyAwards).reduce(
      (sum, a) => sum + (Number(a.buzz_more_bonus) || 0),
      0,
    ) +
    backup.feedbackItems.length * 15;

  const localAllBuzzMore =
    backup.supports.reduce(
      (sum, s) => sum + (Number(s.buzz_more_awarded) || 10),
      0,
    ) +
    Object.values(backup.honeyAwards).reduce(
      (sum, a) => sum + (Number(a.buzz_more_bonus) || 0),
      0,
    ) +
    backup.feedbackItems.length * 15;

  const weeklySupportCount = Math.max(
    serverWeeklySupportCount,
    serverWallet.weekly_buzz_earned,
    weekSupports.length,
  );

  const campaignWeek =
    serverWallet.current_campaign_week || CURRENT_CAMPAIGN_WEEK;
  const mergedBacklogSubmitted = Math.max(
    serverWallet.backlog_submitted_this_week,
    mergedMyClips.filter(
      (c) =>
        (c.week_id === weekId || c.week_id.startsWith("BACKLOG-W")) &&
        typeof c.mission_week === "number" &&
        c.mission_week < campaignWeek,
    ).length,
  );

  const backlogSummary = computeBacklogTicketSummary(
    weeklySupportCount,
    mergedBacklogSubmitted,
  );

  const wallet: WalletSummary = {
    ...serverWallet,
    daily_buzz_count: Math.max(
      serverWallet.daily_buzz_count,
      todaySupports.length,
    ),
    weekly_buzz_earned: weeklySupportCount,
    weekly_buzz_more: Math.max(
      serverWallet.weekly_buzz_more,
      localWeekBuzzMore,
    ),
    season_buzz_more: Math.max(
      serverWallet.season_buzz_more,
      localAllBuzzMore,
    ),
    backlog_submitted_this_week: mergedBacklogSubmitted,
    backlog_unlocked_tickets: backlogSummary.unlockedCount,
    backlog_unlocked: backlogSummary.remainingUnlockedCount > 0,
  };

  return { wallet, weeklySupportCount };
}
