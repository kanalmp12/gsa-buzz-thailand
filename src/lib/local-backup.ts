"use client";

import {
  CURRENT_CAMPAIGN_WEEK,
  VIP_PIN_GUARANTEED_BUZZES,
  computeBacklogTicketSummary,
  getBangkokDateString,
} from "@/lib/buzz";
import {
  buildShadowClaimSlug,
  encodeShadowHelpPrompt,
} from "@/lib/shadow-codec";
import type {
  ClipItem,
  HoneyRewardTier,
  PendingGiftItem,
  PendingGiftSource,
  PlatformType,
  ShadowBoostClip,
  ShadowBoostComment,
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

export interface LocalVipPinEntry {
  clip: ClipItem;
  vip_buzz_remaining: number;
  activated_at: string;
}

export type GachaPrizeId =
  | "pts_20"
  | "pts_50"
  | "boost_2x"
  | "vip_pin_5"
  | "legendary_badge";

export type GachaRarity = "COMMON" | "UNCOMMON" | "RARE" | "LEGENDARY";

export interface GachaPrizeDef {
  id: GachaPrizeId;
  rarity: GachaRarity;
  weight: number; // sums to 100
  titleTh: string;
  titleEn: string;
  subtitleTh: string;
  subtitleEn: string;
  uniPoints: number;
}

export interface GachaPullLog {
  id: string;
  nickname: string;
  university: string;
  prizeId: GachaPrizeId;
  rarity: GachaRarity;
  prizeLabelTh: string;
  prizeLabelEn: string;
  badgeId?: string;
  created_at: string;
}

export interface DailyQuestItem {
  id: "checkin" | "buzz_2" | "kindness_1";
  titleTh: string;
  titleEn: string;
  progress: number;
  target: number;
  done: boolean;
}

export interface DailyHabitState {
  today: string;
  checkedInToday: boolean;
  streakCount: number;
  nextCheckInReward: number;
  quests: DailyQuestItem[];
  completedQuestCount: number;
  allQuestsDone: boolean;
  dailyBoxClaimed: boolean;
  freeGachaSpins: number;
  gachaBoostRemaining: number;
  gachaVipFreeTickets: number;
  gachaUnlockedBadgeIds: string[];
  gachaHoneySpent: number;
  recentTicker: GachaPullLog[];
}

export const GACHA_PRIZES: GachaPrizeDef[] = [
  {
    id: "pts_20",
    rarity: "COMMON",
    weight: 40,
    titleTh: "แต้มมหาลัย +20 pts",
    titleEn: "University +20 pts",
    subtitleTh: "เข้าคะแนนรวมมหาลัยทันที",
    subtitleEn: "Added straight to your campus total",
    uniPoints: 20,
  },
  {
    id: "pts_50",
    rarity: "UNCOMMON",
    weight: 25,
    titleTh: "แต้มมหาลัย +50 pts",
    titleEn: "University +50 pts",
    subtitleTh: "แจ็คพอตแต้มแบกมหาลัย",
    subtitleEn: "Big campus score surge",
    uniPoints: 50,
  },
  {
    id: "boost_2x",
    rarity: "RARE",
    weight: 15,
    titleTh: "บูสต์แต้ม x2 (3 คลิปถัดไป)",
    titleEn: "2x Points Boost (Next 3 Clips)",
    subtitleTh: "คูณสองแต้มมหาลัยทุกคลิปที่ช่วย 3 ครั้งถัดไป",
    subtitleEn: "Doubles University Pts on your next 3 Buzzes",
    uniPoints: 0,
  },
  {
    id: "vip_pin_5",
    rarity: "RARE",
    weight: 10,
    titleTh: "บัตรปักหมุด VIP ฟรี (การันตี 5 Buzz)",
    titleEn: "Free VIP Pin Ticket (5 Buzzes)",
    subtitleTh: "ใช้ปักหมุดคลิปของคุณบนสุดฟรีในหน้า Buzz Hub",
    subtitleEn: "Pin any of your clips on top for 5 verified Buzzes",
    uniPoints: 0,
  },
  {
    id: "legendary_badge",
    rarity: "LEGENDARY",
    weight: 10,
    titleTh: "ตราพิเศษกาชา: ผึ้งทองคำ / เทพเจ้าแห่งดวง",
    titleEn: "Exclusive Flex Badge: Golden Bee / God of Luck",
    subtitleTh: "ปลดล็อกตราปักหมุดโชว์ + รับ +40 แต้มมหาลัย",
    subtitleEn: "Pinnable legendary flex badge + 40 Uni Pts",
    uniPoints: 40,
  },
];

export interface UserLocalBackup {
  clips: ClipItem[];
  supports: LocalBuzzEntry[];
  honeyAwards: Record<string, LocalHoneyAwardEntry>;
  flaggedSupports: string[];
  feedbackItems: SystemFeedbackItem[];
  universityBonusPoints: Record<string, number>;
  universityPenaltyPoints: Record<string, number>;
  dailySkips: { date: string; clipIds: string[] };
  vipPin: LocalVipPinEntry | null;
  socialHandle: string | null;
  avatarUrl: string | null;
  readKudosIds: string[];
  pinnedBadgeIds: string[];
  claimedAchievementIds: string[];
  achievementBonusPoints: number;
  cheeredToday: { date: string; uids: string[] };
  cheerBonusPoints: number;
  dethronedKingCount: number;
  retroRescuedCount: number;
  referralCount: number;
  referralBonusPoints: number;
  claimedReferralCode: string | null;
  streakCount: number;
  lastCheckInDate: string | null;
  checkInBonusPoints: number;
  dailyQuestClaimDate: string | null;
  dailyQuestBonusPoints: number;
  freeGachaSpins: number;
  gachaBonusPoints: number;
  gachaHoneySpent: number;
  gachaBoostRemaining: number;
  gachaVipFreeTickets: number;
  gachaUnlockedBadgeIds: string[];
  shadowBoostBonusPoints: number;
  pendingGifts: PendingGiftItem[];
  claimedGiftBonusPoints: number;
  claimedShadowSlugs: string[];
  updated_at: string;
}

type BackupStore = Record<string, UserLocalBackup>;

const PENDING_REF_STORAGE_KEY = "gsa_buzz_pending_ref";
const PENDING_HUNT_STORAGE_KEY = "gsa_buzz_pending_hunt";
const PENDING_SHADOW_CLAIM_KEY = "gsa_buzz_pending_shadow_claim";
const GACHA_TICKER_STORAGE_KEY = "gsa_buzz_gacha_ticker_v1";
const SHADOW_CLIPS_STORAGE_KEY = "gsa_buzz_shadow_clips_v1";

function getYesterdayBangkokDate(todayStr: string): string {
  try {
    const [y, m, d] = todayStr.split("-").map((n) => Number.parseInt(n, 10));
    const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) - 1));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  } catch {
    return "";
  }
}

export function getCheckInRewardForStreak(nextStreak: number): number {
  if (nextStreak >= 7) return 50;
  if (nextStreak >= 3) return 25;
  return 10;
}

function emptyBackup(): UserLocalBackup {
  const today = getBangkokDateString();
  return {
    clips: [],
    supports: [],
    honeyAwards: {},
    flaggedSupports: [],
    feedbackItems: [],
    universityBonusPoints: {},
    universityPenaltyPoints: {},
    dailySkips: { date: today, clipIds: [] },
    vipPin: null,
    socialHandle: null,
    avatarUrl: null,
    readKudosIds: [],
    pinnedBadgeIds: [],
    claimedAchievementIds: [],
    achievementBonusPoints: 0,
    cheeredToday: { date: today, uids: [] },
    cheerBonusPoints: 0,
    dethronedKingCount: 0,
    retroRescuedCount: 0,
    referralCount: 0,
    referralBonusPoints: 0,
    claimedReferralCode: null,
    streakCount: 0,
    lastCheckInDate: null,
    checkInBonusPoints: 0,
    dailyQuestClaimDate: null,
    dailyQuestBonusPoints: 0,
    freeGachaSpins: 0,
    gachaBonusPoints: 0,
    gachaHoneySpent: 0,
    gachaBoostRemaining: 0,
    gachaVipFreeTickets: 0,
    gachaUnlockedBadgeIds: [],
    shadowBoostBonusPoints: 0,
    pendingGifts: [],
    claimedGiftBonusPoints: 0,
    claimedShadowSlugs: [],
    updated_at: "",
  };
}

function normalizeEntry(raw: Partial<UserLocalBackup> | undefined): UserLocalBackup {
  if (!raw || typeof raw !== "object") return emptyBackup();
  const today = getBangkokDateString();
  const rawSkips = raw.dailySkips;
  const dailySkips =
    rawSkips && rawSkips.date === today && Array.isArray(rawSkips.clipIds)
      ? rawSkips
      : { date: today, clipIds: [] };
  const rawCheers = raw.cheeredToday;
  const cheeredToday =
    rawCheers && rawCheers.date === today && Array.isArray(rawCheers.uids)
      ? rawCheers
      : { date: today, uids: [] };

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
    universityPenaltyPoints:
      raw.universityPenaltyPoints &&
      typeof raw.universityPenaltyPoints === "object"
        ? raw.universityPenaltyPoints
        : {},
    dailySkips,
    vipPin: raw.vipPin && raw.vipPin.clip ? raw.vipPin : null,
    socialHandle: typeof raw.socialHandle === "string" ? raw.socialHandle : null,
    avatarUrl: typeof raw.avatarUrl === "string" ? raw.avatarUrl : null,
    readKudosIds: Array.isArray(raw.readKudosIds) ? raw.readKudosIds : [],
    pinnedBadgeIds: Array.isArray(raw.pinnedBadgeIds)
      ? raw.pinnedBadgeIds.slice(0, 3)
      : [],
    claimedAchievementIds: Array.isArray(raw.claimedAchievementIds)
      ? raw.claimedAchievementIds
      : [],
    achievementBonusPoints: Number(raw.achievementBonusPoints ?? 0),
    cheeredToday,
    cheerBonusPoints: Number(raw.cheerBonusPoints ?? 0),
    dethronedKingCount: Number(raw.dethronedKingCount ?? 0),
    retroRescuedCount: Number(raw.retroRescuedCount ?? 0),
    referralCount: Number(raw.referralCount ?? 0),
    referralBonusPoints: Number(raw.referralBonusPoints ?? 0),
    claimedReferralCode:
      typeof raw.claimedReferralCode === "string"
        ? raw.claimedReferralCode
        : null,
    streakCount: Number(raw.streakCount ?? 0),
    lastCheckInDate:
      typeof raw.lastCheckInDate === "string" ? raw.lastCheckInDate : null,
    checkInBonusPoints: Number(raw.checkInBonusPoints ?? 0),
    dailyQuestClaimDate:
      typeof raw.dailyQuestClaimDate === "string"
        ? raw.dailyQuestClaimDate
        : null,
    dailyQuestBonusPoints: Number(raw.dailyQuestBonusPoints ?? 0),
    freeGachaSpins: Number(raw.freeGachaSpins ?? 0),
    gachaBonusPoints: Number(raw.gachaBonusPoints ?? 0),
    gachaHoneySpent: Number(raw.gachaHoneySpent ?? 0),
    gachaBoostRemaining: Number(raw.gachaBoostRemaining ?? 0),
    gachaVipFreeTickets: Number(raw.gachaVipFreeTickets ?? 0),
    gachaUnlockedBadgeIds: Array.isArray(raw.gachaUnlockedBadgeIds)
      ? raw.gachaUnlockedBadgeIds
      : [],
    shadowBoostBonusPoints: Number(raw.shadowBoostBonusPoints ?? 0),
    pendingGifts: Array.isArray(raw.pendingGifts) ? raw.pendingGifts : [],
    claimedGiftBonusPoints: Number(raw.claimedGiftBonusPoints ?? 0),
    claimedShadowSlugs: Array.isArray(raw.claimedShadowSlugs)
      ? raw.claimedShadowSlugs
      : [],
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

export function saveLocalAvatarUrl(
  uid: string,
  avatarUrl: string | null | undefined,
): void {
  const clean = (avatarUrl ?? "").trim();
  if (!uid || !clean) return;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  if (current.avatarUrl === clean) return;
  store[uid] = {
    ...current,
    avatarUrl: clean,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
}

export function saveLocalSocialHandle(uid: string, handle: string): void {
  if (!uid) return;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  store[uid] = {
    ...current,
    socialHandle: handle.trim() || null,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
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

export function applyLocalFakePenalty(
  uid: string,
  offenderUniversity: string | null | undefined,
  penaltyPoints = 30,
): void {
  const uni = (offenderUniversity ?? "").trim();
  if (!uid || !uni || penaltyPoints <= 0) return;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const prev = Number(current.universityPenaltyPoints[uni] ?? 0);
  store[uid] = {
    ...current,
    universityPenaltyPoints: {
      ...current.universityPenaltyPoints,
      [uni]: prev + Math.round(penaltyPoints),
    },
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
}

/**
 * Returns ONLY local delta points from actions that haven't been persisted
 * to the DB yet (e.g., local-only clips, local honey awards, check-ins, daily quests, gacha).
 */
export function getLocalPendingBonusPoints(uid: string): number {
  if (!uid) return 0;
  const backup = readLocalBackup(uid);
  const localOnlyClipsPts =
    backup.clips.filter((c) => c.clip_id.startsWith("local-")).length * 15;
  const localHoneyAwardPts = Object.values(backup.honeyAwards).reduce(
    (sum, a) => sum + (Number(a.buzz_more_bonus) || 0),
    0,
  );
  const localFeedbackPts = backup.feedbackItems
    .filter((f) => f.feedback_id.startsWith("local-"))
    .reduce((sum, f) => sum + (Number(f.bonus_buzz_more_awarded) || 15), 0);
  const gross =
    localOnlyClipsPts +
    localHoneyAwardPts +
    localFeedbackPts +
    (backup.achievementBonusPoints || 0) +
    (backup.cheerBonusPoints || 0) +
    (backup.referralBonusPoints || 0) +
    (backup.checkInBonusPoints || 0) +
    (backup.dailyQuestBonusPoints || 0) +
    (backup.gachaBonusPoints || 0) +
    (backup.shadowBoostBonusPoints || 0) +
    (backup.claimedGiftBonusPoints || 0);
  return Math.min(40, Math.max(0, gross - getSyncedBonusBaseline(uid)));
}

const SYNCED_PTS_KEY = "gsa_buzz_synced_pts_v1";

/** Local points already persisted to the DB (avoid double-counting across devices). */
export function getSyncedBonusBaseline(uid: string): number {
  if (typeof window === "undefined" || !uid) return 0;
  try {
    return Math.max(
      0,
      Number(window.localStorage.getItem(`${SYNCED_PTS_KEY}:${uid}`) ?? 0) || 0,
    );
  } catch {
    return 0;
  }
}

export function setSyncedBonusBaseline(uid: string, value: number): void {
  if (typeof window === "undefined" || !uid) return;
  try {
    window.localStorage.setItem(
      `${SYNCED_PTS_KEY}:${uid}`,
      String(Math.max(0, Math.round(value))),
    );
  } catch {
    // ignore
  }
}

/** Gross local bonus total (before subtracting what is already in the DB). */
export function getLocalGrossBonusPoints(uid: string): number {
  return getLocalPendingBonusPoints(uid) + getSyncedBonusBaseline(uid);
}

// Kudos Inbox Read State (clears red sidebar badge)
export function getReadKudosIds(uid: string): Set<string> {
  return new Set(readLocalBackup(uid).readKudosIds);
}

export function markKudosRead(uid: string, supportId: string): string[] {
  if (!uid || !supportId) return [];
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  if (current.readKudosIds.includes(supportId)) return current.readKudosIds;
  const next = [...current.readKudosIds, supportId].slice(-300);
  store[uid] = {
    ...current,
    readKudosIds: next,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  return next;
}

export function markAllKudosRead(uid: string, supportIds: string[]): string[] {
  if (!uid) return [];
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const merged = Array.from(new Set([...current.readKudosIds, ...supportIds])).slice(-300);
  store[uid] = {
    ...current,
    readKudosIds: merged,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  return merged;
}

// Pin-to-Flex Achievements (up to 3 badges)
export function getPinnedBadgeIds(uid: string): string[] {
  return readLocalBackup(uid).pinnedBadgeIds;
}

export function setLocalPinnedBadgeIds(uid: string, badgeIds: string[]): string[] {
  if (!uid) return [];
  const clean = Array.from(
    new Set(badgeIds.filter((id) => typeof id === "string" && id.trim().length > 0)),
  ).slice(0, 3);
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  store[uid] = {
    ...current,
    pinnedBadgeIds: clean,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  return clean;
}

export function togglePinnedBadge(uid: string, badgeId: string): string[] {
  if (!uid || !badgeId) return [];
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const exists = current.pinnedBadgeIds.includes(badgeId);
  const next = exists
    ? current.pinnedBadgeIds.filter((id) => id !== badgeId)
    : [...current.pinnedBadgeIds, badgeId].slice(-3);
  store[uid] = {
    ...current,
    pinnedBadgeIds: next,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  if (typeof window !== "undefined") {
    fetch("/api/points/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinnedBadgeIds: next }),
    }).catch(() => {});
  }
  return next;
}

// Auto-claim Achievement University Bonus Points (one-time per badge)
export function claimUnlockedAchievementPoints(
  uid: string,
  university: string | null | undefined,
  unlockedBadges: Array<{ id: string; uniPoints: number }>,
): { newlyClaimedIds: string[]; addedPoints: number } {
  if (!uid || unlockedBadges.length === 0) {
    return { newlyClaimedIds: [], addedPoints: 0 };
  }
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const claimedSet = new Set(current.claimedAchievementIds);
  const newlyClaimed: Array<{ id: string; uniPoints: number }> = [];

  for (const badge of unlockedBadges) {
    if (!claimedSet.has(badge.id) && badge.uniPoints > 0) {
      newlyClaimed.push(badge);
      claimedSet.add(badge.id);
    }
  }

  if (newlyClaimed.length === 0) {
    return { newlyClaimedIds: [], addedPoints: 0 };
  }

  const addedPoints = newlyClaimed.reduce((sum, b) => sum + b.uniPoints, 0);
  const uni = (university ?? "").trim();
  const prevUni = uni ? Number(current.universityBonusPoints[uni] ?? 0) : 0;

  store[uid] = {
    ...current,
    claimedAchievementIds: Array.from(claimedSet),
    achievementBonusPoints: (current.achievementBonusPoints || 0) + addedPoints,
    universityBonusPoints: uni
      ? { ...current.universityBonusPoints, [uni]: prevUni + addedPoints }
      : current.universityBonusPoints,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  return {
    newlyClaimedIds: newlyClaimed.map((b) => b.id),
    addedPoints,
  };
}

// Ambassador Profile Cheer (+5 Uni Pts per friend per day)
export function hasCheeredFriendToday(uid: string, targetUid: string): boolean {
  const backup = readLocalBackup(uid);
  return (
    backup.cheeredToday.date === getBangkokDateString() &&
    backup.cheeredToday.uids.includes(targetUid)
  );
}

export function recordCheerFriend(
  uid: string,
  targetUid: string,
  myUniversity: string | null | undefined,
): boolean {
  if (!uid || !targetUid || uid === targetUid) return false;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const today = getBangkokDateString();
  const prevUids =
    current.cheeredToday.date === today ? current.cheeredToday.uids : [];
  if (prevUids.includes(targetUid)) return false;

  const uni = (myUniversity ?? "").trim();
  const prevUni = uni ? Number(current.universityBonusPoints[uni] ?? 0) : 0;

  store[uid] = {
    ...current,
    cheeredToday: { date: today, uids: [...prevUids, targetUid] },
    cheerBonusPoints: (current.cheerBonusPoints || 0) + 5,
    universityBonusPoints: uni
      ? { ...current.universityBonusPoints, [uni]: prevUni + 5 }
      : current.universityBonusPoints,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  return true;
}

export function recordKingDethrone(uid: string): void {
  if (!uid) return;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  store[uid] = {
    ...current,
    dethronedKingCount: (current.dethronedKingCount || 0) + 1,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
}

export function recordRetroRescue(uid: string): void {
  if (!uid) return;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  store[uid] = {
    ...current,
    retroRescuedCount: (current.retroRescuedCount || 0) + 1,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
}

// Viral Squad Referral (?ref=GSATHBxxxx -> +30 Uni Pts)
export function setPendingReferralCode(code: string): void {
  if (typeof window === "undefined") return;
  const clean = code.trim().toUpperCase();
  if (!clean) return;
  try {
    window.localStorage.setItem(PENDING_REF_STORAGE_KEY, clean);
  } catch {
    // Ignore storage errors
  }
}

export function getPendingReferralCode(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(PENDING_REF_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setPendingHuntCode(code: string): void {
  if (typeof window === "undefined") return;
  const clean = code.trim().toUpperCase();
  if (!clean) return;
  try {
    window.localStorage.setItem(PENDING_HUNT_STORAGE_KEY, clean);
  } catch {
    // Ignore storage errors
  }
}

export function getPendingHuntCode(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(PENDING_HUNT_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function clearPendingHuntCode(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PENDING_HUNT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function claimPendingReferralOnLogin(
  uid: string,
  myGsaId: string | null | undefined,
  myUniversity: string | null | undefined,
): { claimed: boolean; refCode: string | null; bonusPoints: number } {
  const refCode = getPendingReferralCode();
  if (!uid || !refCode) return { claimed: false, refCode: null, bonusPoints: 0 };
  if (myGsaId && myGsaId.toUpperCase() === refCode.toUpperCase()) {
    return { claimed: false, refCode: null, bonusPoints: 0 };
  }

  const store = readStore();
  const current = normalizeEntry(store[uid]);
  if (current.claimedReferralCode) {
    return { claimed: false, refCode: null, bonusPoints: 0 };
  }

  const uni = (myUniversity ?? "").trim();
  const prevUni = uni ? Number(current.universityBonusPoints[uni] ?? 0) : 0;

  store[uid] = {
    ...current,
    claimedReferralCode: refCode,
    referralBonusPoints: (current.referralBonusPoints || 0) + 30,
    universityBonusPoints: uni
      ? { ...current.universityBonusPoints, [uni]: prevUni + 30 }
      : current.universityBonusPoints,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);

  try {
    window.localStorage.removeItem(PENDING_REF_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }

  return { claimed: true, refCode, bonusPoints: 30 };
}

export function recordSquadReferralShare(
  uid: string,
  myUniversity: string | null | undefined,
): { referralCount: number; addedPoints: number } {
  if (!uid) return { referralCount: 0, addedPoints: 0 };
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const nextCount = (current.referralCount || 0) + 1;
  // Credit immediate squad-builder incentive on first 3 unique shares (+30 pts each)
  const shouldBonus = nextCount <= 3;
  const addedPoints = shouldBonus ? 30 : 0;
  const uni = (myUniversity ?? "").trim();
  const prevUni = uni ? Number(current.universityBonusPoints[uni] ?? 0) : 0;

  store[uid] = {
    ...current,
    referralCount: nextCount,
    referralBonusPoints: (current.referralBonusPoints || 0) + addedPoints,
    universityBonusPoints:
      uni && addedPoints > 0
        ? { ...current.universityBonusPoints, [uni]: prevUni + addedPoints }
        : current.universityBonusPoints,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  return { referralCount: nextCount, addedPoints };
}

export function getLocalUniversityBonus(
  uid: string,
  university: string | null | undefined,
): number {
  const uni = (university ?? "").trim();
  if (!uid || !uni) return 0;
  return getLocalPendingBonusPoints(uid);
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
  if (university && clip.clip_id.startsWith("local-")) {
    addLocalUniversityPoints(uid, university, 15);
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
    supports: [entry, ...filtered].slice(0, 180),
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

export function saveLocalFlaggedSupport(
  uid: string,
  supportId: string,
  offenderUniversity?: string | null,
): void {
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
  if (offenderUniversity) {
    applyLocalFakePenalty(uid, offenderUniversity, 30);
  }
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

// Daily Skip Quota (Max 2 Skips per day for broken links)
export function getDailySkippedIds(uid: string): string[] {
  const backup = readLocalBackup(uid);
  const today = getBangkokDateString();
  if (backup.dailySkips.date !== today) return [];
  return backup.dailySkips.clipIds;
}

export function recordDailySkip(uid: string, clipId: string): string[] {
  if (!uid || !clipId) return [];
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const today = getBangkokDateString();
  const prevIds =
    current.dailySkips.date === today ? current.dailySkips.clipIds : [];
  const nextIds = prevIds.includes(clipId) ? prevIds : [...prevIds, clipId];
  store[uid] = {
    ...current,
    dailySkips: { date: today, clipIds: nextIds },
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  return nextIds;
}

const BUZZ_PIN_COOLDOWN_KEY_PREFIX = "gsa_buzz_pin_last_v1:";
const BUZZ_PIN_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export function getBuzzPinCooldownStatus(uid: string): {
  canPin: boolean;
  hoursRemaining: number;
  minutesRemaining: number;
} {
  if (typeof window === "undefined" || !uid) {
    return { canPin: true, hoursRemaining: 0, minutesRemaining: 0 };
  }
  try {
    const raw = window.localStorage.getItem(`${BUZZ_PIN_COOLDOWN_KEY_PREFIX}${uid}`);
    if (!raw) return { canPin: true, hoursRemaining: 0, minutesRemaining: 0 };
    const ts = Date.parse(raw);
    if (!Number.isFinite(ts)) {
      return { canPin: true, hoursRemaining: 0, minutesRemaining: 0 };
    }
    const elapsed = Date.now() - ts;
    if (elapsed >= BUZZ_PIN_COOLDOWN_MS) {
      return { canPin: true, hoursRemaining: 0, minutesRemaining: 0 };
    }
    const remMs = BUZZ_PIN_COOLDOWN_MS - elapsed;
    return {
      canPin: false,
      hoursRemaining: Math.floor(remMs / (60 * 60 * 1000)),
      minutesRemaining: Math.ceil((remMs % (60 * 60 * 1000)) / (60 * 1000)),
    };
  } catch {
    return { canPin: true, hoursRemaining: 0, minutesRemaining: 0 };
  }
}

export function recordBuzzPinTimestamp(uid: string): void {
  if (typeof window === "undefined" || !uid) return;
  try {
    window.localStorage.setItem(
      `${BUZZ_PIN_COOLDOWN_KEY_PREFIX}${uid}`,
      new Date().toISOString(),
    );
  } catch {
    // ignore storage limits
  }
}

// Guaranteed 10-Buzz Pin (Fair Honey Spotlight)
export function getLocalVipPin(uid: string): LocalVipPinEntry | null {
  const backup = readLocalBackup(uid);
  if (!backup.vipPin || backup.vipPin.vip_buzz_remaining <= 0) return null;
  // Auto-expire stale local pin after 48 hours so nothing stalls forever
  const activatedMs = Date.parse(backup.vipPin.activated_at);
  if (Number.isFinite(activatedMs) && Date.now() - activatedMs > 48 * 60 * 60 * 1000) {
    return null;
  }
  return backup.vipPin;
}

export function activateLocalVipPin(
  uid: string,
  clip: ClipItem,
): LocalVipPinEntry {
  const entry: LocalVipPinEntry = {
    clip,
    vip_buzz_remaining: VIP_PIN_GUARANTEED_BUZZES,
    activated_at: new Date().toISOString(),
  };
  if (uid) {
    const store = readStore();
    const current = normalizeEntry(store[uid]);
    store[uid] = {
      ...current,
      vipPin: entry,
      updated_at: new Date().toISOString(),
    };
    writeStore(store);
    recordBuzzPinTimestamp(uid);
  }
  return entry;
}

export function decrementLocalVipPin(uid: string, clipId: string): LocalVipPinEntry | null {
  if (!uid) return null;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  if (!current.vipPin || current.vipPin.clip.clip_id !== clipId) {
    return current.vipPin;
  }
  const remaining = Math.max(0, current.vipPin.vip_buzz_remaining - 1);
  const nextPin =
    remaining > 0
      ? { ...current.vipPin, vip_buzz_remaining: remaining }
      : null;
  store[uid] = {
    ...current,
    vipPin: nextPin,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  return nextPin;
}

export function getLocalSupportedClipIds(uid: string): Set<string> {
  const backup = readLocalBackup(uid);
  return new Set(backup.supports.map((s) => s.clip_id));
}

export function mergeClipsWithLocalBackup(
  uid: string,
  serverClips: ClipItem[],
): ClipItem[] {
  // Single universal source of truth: ONLY show real Supabase clips.
  // Never inject fake `local-...` or deleted ghost clips that don't exist on other browsers!
  const backup = readLocalBackup(uid);
  const localById = new Map<string, ClipItem>();
  for (const lc of backup.clips) {
    if (lc.clip_id && !lc.clip_id.startsWith("local-")) {
      localById.set(lc.clip_id, lc);
    }
  }

  return serverClips
    .map((clip) => {
      const cached = localById.get(clip.clip_id);
      if (!cached) return clip;
      return {
        ...clip,
        help_prompt: clip.help_prompt || cached.help_prompt,
        mission_week: clip.mission_week ?? cached.mission_week,
      };
    })
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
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

/**
 * Returns server-aggregated university totals directly (single DB source of truth
 * across all devices — zero per-device localStorage score split).
 */
export function mergeUniversitiesWithLocalPoints(
  uid: string,
  myUniversity: string | null | undefined,
  serverUnis: UniversityRankingEntry[],
): UniversityRankingEntry[] {
  void uid;
  const uni = (myUniversity ?? "").trim().toLowerCase();
  return serverUnis.map((entry, idx) => ({
    ...entry,
    rank: entry.rank || idx + 1,
    is_my_university:
      entry.is_my_university ||
      Boolean(uni && entry.university.trim().toLowerCase() === uni),
  }));
}

export function mergeWalletWithLocalBackup(
  uid: string,
  weekId: string,
  serverWallet: WalletSummary,
  serverWeeklySupportCount: number,
  mergedMyClips: ClipItem[],
): { wallet: WalletSummary; weeklySupportCount: number } {
  void uid;

  // Single universal DB source of truth: identical counts, Honey, and Points
  // across Chrome, Safari, iPhone, iPad, and every peer's leaderboard view.
  const weeklySupportCount = Math.max(
    serverWeeklySupportCount,
    serverWallet.weekly_buzz_earned,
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

  const unifiedWeeklyPts = serverWallet.weekly_buzz_more;
  const unifiedSeasonPts = Math.max(
    serverWallet.season_buzz_more,
    unifiedWeeklyPts,
  );

  const wallet: WalletSummary = {
    ...serverWallet,
    daily_buzz_count: serverWallet.daily_buzz_count,
    weekly_buzz_earned: weeklySupportCount,
    honey_spendable: Math.max(0, serverWallet.honey_spendable),
    weekly_buzz_more: unifiedWeeklyPts,
    season_buzz_more: unifiedSeasonPts,
    backlog_submitted_this_week: mergedBacklogSubmitted,
    backlog_unlocked_tickets: backlogSummary.unlockedCount,
    backlog_unlocked: backlogSummary.remainingUnlockedCount > 0,
  };

  return { wallet, weeklySupportCount };
}

// ---------------------------------------------------------------------------
// Daily Habit Retention Engine: Fire Streak, Daily Micro-Quests & Honey Gacha
// ---------------------------------------------------------------------------

function readGachaTicker(): GachaPullLog[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GACHA_TICKER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as GachaPullLog[]).slice(0, 12) : [];
  } catch {
    return [];
  }
}

function appendGachaTicker(log: GachaPullLog): GachaPullLog[] {
  if (typeof window === "undefined") return [log];
  const prev = readGachaTicker();
  const next = [log, ...prev].slice(0, 12);
  try {
    window.localStorage.setItem(GACHA_TICKER_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function getDailyHabitState(
  uid: string,
  dailyBuzzCount: number,
): DailyHabitState {
  const today = getBangkokDateString();
  const yesterday = getYesterdayBangkokDate(today);
  const backup = readLocalBackup(uid);

  const checkedInToday = backup.lastCheckInDate === today;
  const effectiveStreak =
    backup.lastCheckInDate === today || backup.lastCheckInDate === yesterday
      ? backup.streakCount
      : 0;
  const nextStreakIfCheckIn = checkedInToday
    ? effectiveStreak
    : effectiveStreak + 1;
  const nextCheckInReward = getCheckInRewardForStreak(nextStreakIfCheckIn);

  const todaySupportsLocal = backup.supports.filter(
    (s) => s.bangkok_date === today,
  ).length;
  const effectiveDailyBuzz = Math.max(dailyBuzzCount, todaySupportsLocal);

  const honeyGivenToday = Object.values(backup.honeyAwards).filter((a) => {
    try {
      const dt = new Date(a.created_at);
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Bangkok",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(dt);
      const dStr = `${parts.find((p) => p.type === "year")?.value}-${parts.find((p) => p.type === "month")?.value}-${parts.find((p) => p.type === "day")?.value}`;
      return dStr === today;
    } catch {
      return false;
    }
  }).length;

  const cheeredTodayCount =
    backup.cheeredToday.date === today ? backup.cheeredToday.uids.length : 0;
  const kindnessProgress = Math.min(1, honeyGivenToday + cheeredTodayCount);

  const quests: DailyQuestItem[] = [
    {
      id: "checkin",
      titleTh: "เช็กอินรับไฟประจำวัน",
      titleEn: "Daily Check-In",
      progress: checkedInToday ? 1 : 0,
      target: 1,
      done: checkedInToday,
    },
    {
      id: "buzz_2",
      titleTh: "ช่วยดันคลิปเพื่อน 2 คลิป",
      titleEn: "Support 2 peer clips",
      progress: Math.min(2, effectiveDailyBuzz),
      target: 2,
      done: effectiveDailyBuzz >= 2,
    },
    {
      id: "kindness_1",
      titleTh: "ส่งกำลังใจ / แจก Honey 1 ครั้ง",
      titleEn: "Award 1 Honey or Cheer a peer",
      progress: kindnessProgress,
      target: 1,
      done: kindnessProgress >= 1,
    },
  ];

  const completedQuestCount = quests.filter((q) => q.done).length;
  const allQuestsDone = completedQuestCount === quests.length;
  const dailyBoxClaimed = backup.dailyQuestClaimDate === today;

  return {
    today,
    checkedInToday,
    streakCount: effectiveStreak,
    nextCheckInReward,
    quests,
    completedQuestCount,
    allQuestsDone,
    dailyBoxClaimed,
    freeGachaSpins: backup.freeGachaSpins || 0,
    gachaBoostRemaining: backup.gachaBoostRemaining || 0,
    gachaVipFreeTickets: backup.gachaVipFreeTickets || 0,
    gachaUnlockedBadgeIds: backup.gachaUnlockedBadgeIds || [],
    gachaHoneySpent: backup.gachaHoneySpent || 0,
    recentTicker: readGachaTicker(),
  };
}

export function performDailyCheckIn(
  uid: string,
  university: string | null | undefined,
): { checkedIn: boolean; streakCount: number; pointsAwarded: number } {
  if (!uid) return { checkedIn: false, streakCount: 0, pointsAwarded: 0 };
  const today = getBangkokDateString();
  const yesterday = getYesterdayBangkokDate(today);
  const store = readStore();
  const current = normalizeEntry(store[uid]);

  if (current.lastCheckInDate === today) {
    return {
      checkedIn: false,
      streakCount: current.streakCount,
      pointsAwarded: 0,
    };
  }

  const nextStreak =
    current.lastCheckInDate === yesterday ? current.streakCount + 1 : 1;
  const pointsAwarded = getCheckInRewardForStreak(nextStreak);
  const uni = (university ?? "").trim();
  const prevUni = uni ? Number(current.universityBonusPoints[uni] ?? 0) : 0;

  store[uid] = {
    ...current,
    streakCount: nextStreak,
    lastCheckInDate: today,
    checkInBonusPoints: (current.checkInBonusPoints || 0) + pointsAwarded,
    universityBonusPoints: uni
      ? { ...current.universityBonusPoints, [uni]: prevUni + pointsAwarded }
      : current.universityBonusPoints,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);

  return { checkedIn: true, streakCount: nextStreak, pointsAwarded };
}

export function claimDailyQuestBox(
  uid: string,
  university: string | null | undefined,
): { claimed: boolean; pointsAwarded: number; freeSpinsAdded: number } {
  if (!uid) return { claimed: false, pointsAwarded: 0, freeSpinsAdded: 0 };
  const today = getBangkokDateString();
  const store = readStore();
  const current = normalizeEntry(store[uid]);

  if (current.dailyQuestClaimDate === today) {
    return { claimed: false, pointsAwarded: 0, freeSpinsAdded: 0 };
  }

  const pointsAwarded = 30;
  const freeSpinsAdded = 1;
  const uni = (university ?? "").trim();
  const prevUni = uni ? Number(current.universityBonusPoints[uni] ?? 0) : 0;

  store[uid] = {
    ...current,
    dailyQuestClaimDate: today,
    dailyQuestBonusPoints: (current.dailyQuestBonusPoints || 0) + pointsAwarded,
    freeGachaSpins: (current.freeGachaSpins || 0) + freeSpinsAdded,
    universityBonusPoints: uni
      ? { ...current.universityBonusPoints, [uni]: prevUni + pointsAwarded }
      : current.universityBonusPoints,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);

  return { claimed: true, pointsAwarded, freeSpinsAdded };
}

export interface GachaSpinResult {
  ok: boolean;
  error?: "INSUFFICIENT_FUNDS";
  usedFreeSpin: boolean;
  honeyCost: number;
  prize?: GachaPrizeDef;
  pointsAwarded: number;
  unlockedBadgeId?: string;
  unlockedBadgeNameTh?: string;
  unlockedBadgeNameEn?: string;
  ticker: GachaPullLog[];
}

export function spinHoneyGacha(
  uid: string,
  nickname: string,
  university: string | null | undefined,
  availableHoneySpendable: number,
): GachaSpinResult {
  if (!uid) {
    return {
      ok: false,
      error: "INSUFFICIENT_FUNDS",
      usedFreeSpin: false,
      honeyCost: 0,
      pointsAwarded: 0,
      ticker: readGachaTicker(),
    };
  }

  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const hasFreeSpin = (current.freeGachaSpins || 0) > 0;
  const honeyCost = hasFreeSpin ? 0 : 2;

  if (!hasFreeSpin && availableHoneySpendable < 2) {
    return {
      ok: false,
      error: "INSUFFICIENT_FUNDS",
      usedFreeSpin: false,
      honeyCost: 2,
      pointsAwarded: 0,
      ticker: readGachaTicker(),
    };
  }

  // Weighted roll across GACHA_PRIZES (sum = 100)
  const roll = Math.random() * 100;
  let cumulative = 0;
  let prize = GACHA_PRIZES[0];
  for (const candidate of GACHA_PRIZES) {
    cumulative += candidate.weight;
    if (roll <= cumulative) {
      prize = candidate;
      break;
    }
  }

  let pointsAwarded = prize.uniPoints;
  let nextBoost = current.gachaBoostRemaining || 0;
  let nextVipTickets = current.gachaVipFreeTickets || 0;
  const nextBadgeIds = [...(current.gachaUnlockedBadgeIds || [])];
  let unlockedBadgeId: string | undefined;
  let unlockedBadgeNameTh: string | undefined;
  let unlockedBadgeNameEn: string | undefined;

  if (prize.id === "boost_2x") {
    nextBoost += 3;
  } else if (prize.id === "vip_pin_5") {
    nextVipTickets += 1;
  } else if (prize.id === "legendary_badge") {
    const pickGolden =
      !nextBadgeIds.includes("gacha_golden_bee")
        ? true
        : !nextBadgeIds.includes("gacha_luck_god")
          ? false
          : Math.random() < 0.5;
    unlockedBadgeId = pickGolden ? "gacha_golden_bee" : "gacha_luck_god";
    unlockedBadgeNameTh = pickGolden ? "ผึ้งทองคำ" : "เทพเจ้าแห่งดวง";
    unlockedBadgeNameEn = pickGolden ? "Golden Bee" : "God of Luck";
    if (!nextBadgeIds.includes(unlockedBadgeId)) {
      nextBadgeIds.push(unlockedBadgeId);
    }
    pointsAwarded = 40;
  }

  const uni = (university ?? "").trim();
  const prevUni = uni ? Number(current.universityBonusPoints[uni] ?? 0) : 0;

  store[uid] = {
    ...current,
    freeGachaSpins: hasFreeSpin
      ? Math.max(0, (current.freeGachaSpins || 0) - 1)
      : current.freeGachaSpins || 0,
    gachaHoneySpent: (current.gachaHoneySpent || 0) + honeyCost,
    gachaBonusPoints: (current.gachaBonusPoints || 0) + pointsAwarded,
    gachaBoostRemaining: nextBoost,
    gachaVipFreeTickets: nextVipTickets,
    gachaUnlockedBadgeIds: nextBadgeIds,
    universityBonusPoints:
      uni && pointsAwarded > 0
        ? { ...current.universityBonusPoints, [uni]: prevUni + pointsAwarded }
        : current.universityBonusPoints,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);

  let ticker = readGachaTicker();
  if (prize.rarity === "RARE" || prize.rarity === "LEGENDARY") {
    ticker = appendGachaTicker({
      id: `pull-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nickname: nickname || "Ambassador",
      university: uni || "GSA Thailand",
      prizeId: prize.id,
      rarity: prize.rarity,
      prizeLabelTh: unlockedBadgeNameTh ?? prize.titleTh,
      prizeLabelEn: unlockedBadgeNameEn ?? prize.titleEn,
      badgeId: unlockedBadgeId,
      created_at: new Date().toISOString(),
    });
  }

  return {
    ok: true,
    usedFreeSpin: hasFreeSpin,
    honeyCost,
    prize,
    pointsAwarded,
    unlockedBadgeId,
    unlockedBadgeNameTh,
    unlockedBadgeNameEn,
    ticker,
  };
}

export function consumeGachaBoostOnBuzz(uid: string): {
  boosted: boolean;
  remaining: number;
} {
  if (!uid) return { boosted: false, remaining: 0 };
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  if ((current.gachaBoostRemaining || 0) <= 0) {
    return { boosted: false, remaining: 0 };
  }
  const remaining = Math.max(0, current.gachaBoostRemaining - 1);
  store[uid] = {
    ...current,
    gachaBoostRemaining: remaining,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  return { boosted: true, remaining };
}

export function activateFreeGachaVipPin(
  uid: string,
  clip: ClipItem,
): LocalVipPinEntry | null {
  if (!uid) return null;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  if ((current.gachaVipFreeTickets || 0) <= 0) return null;
  const entry: LocalVipPinEntry = {
    clip,
    vip_buzz_remaining: 5,
    activated_at: new Date().toISOString(),
  };
  store[uid] = {
    ...current,
    gachaVipFreeTickets: Math.max(0, current.gachaVipFreeTickets - 1),
    vipPin: entry,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  recordBuzzPinTimestamp(uid);
  return entry;
}

// ---------------------------------------------------------------------------
// 24-Hour Pending Gift Box ("กล่องรางวัลรอรับ") — Loss Aversion Engine
// ---------------------------------------------------------------------------

const GIFT_TTL_MS = 24 * 60 * 60 * 1000;

export function getActivePendingGifts(uid: string): PendingGiftItem[] {
  if (!uid) return [];
  const backup = readLocalBackup(uid);
  const now = Date.now();
  return backup.pendingGifts.filter((gift) => {
    if (gift.claimed_at) return false;
    const exp = new Date(gift.expires_at).getTime();
    return Number.isFinite(exp) && exp > now;
  });
}

export function enqueuePendingGift(
  uid: string,
  input: {
    id: string;
    source: PendingGiftSource;
    titleTh: string;
    titleEn: string;
    subtitleTh?: string;
    subtitleEn?: string;
    points: number;
    freeSpins?: number;
  },
): { added: boolean; activeGifts: PendingGiftItem[] } {
  if (!uid || !input.id) return { added: false, activeGifts: [] };
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const exists = current.pendingGifts.some((g) => g.id === input.id);
  if (exists) {
    return { added: false, activeGifts: getActivePendingGifts(uid) };
  }

  const now = Date.now();
  const item: PendingGiftItem = {
    id: input.id,
    source: input.source,
    titleTh: input.titleTh,
    titleEn: input.titleEn,
    subtitleTh: input.subtitleTh,
    subtitleEn: input.subtitleEn,
    points: Math.max(0, Math.round(input.points)),
    freeSpins: Math.max(0, Math.round(input.freeSpins ?? 0)),
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + GIFT_TTL_MS).toISOString(),
    claimed_at: null,
  };

  store[uid] = {
    ...current,
    pendingGifts: [item, ...current.pendingGifts].slice(0, 60),
    updated_at: new Date(now).toISOString(),
  };
  writeStore(store);
  return { added: true, activeGifts: getActivePendingGifts(uid) };
}

export function claimAllPendingGifts(
  uid: string,
  university: string | null | undefined,
): { claimedCount: number; totalPoints: number; totalFreeSpins: number } {
  if (!uid) return { claimedCount: 0, totalPoints: 0, totalFreeSpins: 0 };
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  let claimedCount = 0;
  let totalPoints = 0;
  let totalFreeSpins = 0;

  const updatedGifts = current.pendingGifts.map((gift) => {
    const exp = new Date(gift.expires_at).getTime();
    if (!gift.claimed_at && Number.isFinite(exp) && exp > now) {
      claimedCount += 1;
      totalPoints += Math.max(0, Number(gift.points) || 0);
      totalFreeSpins += Math.max(0, Number(gift.freeSpins) || 0);
      return { ...gift, claimed_at: nowIso };
    }
    return gift;
  });

  if (claimedCount === 0) {
    return { claimedCount: 0, totalPoints: 0, totalFreeSpins: 0 };
  }

  const uni = (university ?? "").trim();
  const prevUni = uni ? Number(current.universityBonusPoints[uni] ?? 0) : 0;

  store[uid] = {
    ...current,
    pendingGifts: updatedGifts,
    claimedGiftBonusPoints: (current.claimedGiftBonusPoints || 0) + totalPoints,
    freeGachaSpins: (current.freeGachaSpins || 0) + totalFreeSpins,
    universityBonusPoints:
      uni && totalPoints > 0
        ? { ...current.universityBonusPoints, [uni]: prevUni + totalPoints }
        : current.universityBonusPoints,
    updated_at: nowIso,
  };
  writeStore(store);

  return { claimedCount, totalPoints, totalFreeSpins };
}

export function queueAchievementGifts(
  uid: string,
  unlockedBadges: Array<{
    id: string;
    nameTh: string;
    nameEn: string;
    uniPoints: number;
  }>,
): { queuedCount: number; queuedPoints: number } {
  if (!uid || unlockedBadges.length === 0) {
    return { queuedCount: 0, queuedPoints: 0 };
  }
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const claimedSet = new Set(current.claimedAchievementIds);
  const existingGiftIds = new Set(current.pendingGifts.map((g) => g.id));

  const now = Date.now();
  const newGifts: PendingGiftItem[] = [];

  for (const badge of unlockedBadges) {
    const giftId = `ach-${badge.id}`;
    if (
      !claimedSet.has(badge.id) &&
      !existingGiftIds.has(giftId) &&
      badge.uniPoints > 0
    ) {
      claimedSet.add(badge.id);
      newGifts.push({
        id: giftId,
        source: "ACHIEVEMENT",
        titleTh: `โบนัสตราความสำเร็จ: ${badge.nameTh}`,
        titleEn: `Achievement Bonus: ${badge.nameEn}`,
        subtitleTh: "เปิดรับภายใน 24 ชม. เพื่อบวกคะแนนให้มหาลัย",
        subtitleEn: "Claim within 24h to credit your university",
        points: badge.uniPoints,
        freeSpins: 0,
        created_at: new Date(now).toISOString(),
        expires_at: new Date(now + GIFT_TTL_MS).toISOString(),
        claimed_at: null,
      });
    }
  }

  if (newGifts.length === 0) {
    return { queuedCount: 0, queuedPoints: 0 };
  }

  store[uid] = {
    ...current,
    claimedAchievementIds: Array.from(claimedSet),
    pendingGifts: [...newGifts, ...current.pendingGifts].slice(0, 60),
    updated_at: new Date(now).toISOString(),
  };
  writeStore(store);

  return {
    queuedCount: newGifts.length,
    queuedPoints: newGifts.reduce((sum, g) => sum + g.points, 0),
  };
}

export function queueDailyQuestBoxGift(uid: string): {
  queued: boolean;
  points: number;
  freeSpins: number;
} {
  if (!uid) return { queued: false, points: 0, freeSpins: 0 };
  const today = getBangkokDateString();
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  if (current.dailyQuestClaimDate === today) {
    return { queued: false, points: 0, freeSpins: 0 };
  }

  const now = Date.now();
  const gift: PendingGiftItem = {
    id: `daily-quest-${today}`,
    source: "DAILY_QUEST",
    titleTh: "กล่องภารกิจรายวันครบ 3/3",
    titleEn: "Daily Quests Completed (3/3)",
    subtitleTh: "รับ +30 แต้มมหาลัย + 1 สุ่มกาชาฟรี",
    subtitleEn: "Claim +30 Uni Pts + 1 Free Gacha Spin",
    points: 30,
    freeSpins: 1,
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + GIFT_TTL_MS).toISOString(),
    claimed_at: null,
  };

  store[uid] = {
    ...current,
    dailyQuestClaimDate: today,
    pendingGifts: [gift, ...current.pendingGifts].slice(0, 60),
    updated_at: new Date(now).toISOString(),
  };
  writeStore(store);

  return { queued: true, points: 30, freeSpins: 1 };
}

// ---------------------------------------------------------------------------
// Shadow Boost — Secretly Submit & Boost Unregistered Friends (+20 Uni Pts)
// ---------------------------------------------------------------------------

export function getShadowBoostClips(): ShadowBoostClip[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SHADOW_CLIPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ShadowBoostClip[]) : [];
  } catch {
    return [];
  }
}

function writeShadowBoostClips(clips: ShadowBoostClip[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SHADOW_CLIPS_STORAGE_KEY,
      JSON.stringify(clips.slice(0, 80)),
    );
  } catch {
    // Ignore storage errors
  }
}

export function createLocalShadowBoostClip(input: {
  nominatorUid: string;
  nominatorName: string;
  nominatorUniversity: string;
  friendName: string;
  friendHandle: string;
  friendUniversity: string;
  friendGsaId?: string | null;
  platform: PlatformType;
  videoUrl: string;
  normalizedUrl: string;
  dbClipId?: string | null;
}): { shadowClip: ShadowBoostClip; pointsAwarded: number } {
  const claimSlug = buildShadowClaimSlug(
    input.friendHandle || input.friendName,
    input.friendGsaId,
  );
  const nowIso = new Date().toISOString();
  const clipId =
    input.dbClipId ||
    `shadow-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const shadowClip: ShadowBoostClip = {
    clip_id: clipId,
    claim_slug: claimSlug,
    friend_name: input.friendName.trim(),
    friend_handle: input.friendHandle.trim().replace(/^@+/, ""),
    friend_university: input.friendUniversity.trim(),
    friend_gsa_id: input.friendGsaId?.trim().toUpperCase() || null,
    platform: input.platform,
    video_url: input.videoUrl.trim(),
    normalized_url: input.normalizedUrl.trim(),
    nominator_uid: input.nominatorUid,
    nominator_name: input.nominatorName.trim() || "GSA Friend",
    nominator_university: input.nominatorUniversity.trim(),
    buzz_count: 1, // Nominator's initial boost
    comments: [],
    claimed_by_uid: null,
    claimed_at: null,
    created_at: nowIso,
  };

  const existing = getShadowBoostClips().filter((c) => c.clip_id !== clipId);
  writeShadowBoostClips([shadowClip, ...existing]);

  // Immediately award +20 University Points to the nominator!
  const pointsAwarded = 20;
  if (input.nominatorUid) {
    const store = readStore();
    const current = normalizeEntry(store[input.nominatorUid]);
    const uni = input.nominatorUniversity.trim();
    const prevUni = uni ? Number(current.universityBonusPoints[uni] ?? 0) : 0;
    store[input.nominatorUid] = {
      ...current,
      shadowBoostBonusPoints:
        (current.shadowBoostBonusPoints || 0) + pointsAwarded,
      universityBonusPoints: uni
        ? { ...current.universityBonusPoints, [uni]: prevUni + pointsAwarded }
        : current.universityBonusPoints,
      updated_at: nowIso,
    };
    writeStore(store);
  }

  return { shadowClip, pointsAwarded };
}

export function shadowClipToWaveClipItem(
  shadow: ShadowBoostClip,
  weekId: string,
  currentUid?: string | null,
  supportedSet?: Set<string>,
): ClipItem & {
  wave_number: 1;
  is_supported_by_me: boolean;
  is_own_clip: boolean;
} {
  return {
    clip_id: shadow.clip_id,
    creator_uid: shadow.claimed_by_uid || `shadow-owner-${shadow.claim_slug}`,
    creator_name: shadow.friend_name,
    creator_gsa_id: shadow.friend_gsa_id || `@${shadow.friend_handle || shadow.claim_slug}`,
    creator_university: shadow.friend_university,
    creator_avatar_url: null,
    week_id: weekId,
    mission_week: CURRENT_CAMPAIGN_WEEK,
    mission_number: 1,
    platform: shadow.platform,
    video_url: shadow.video_url,
    normalized_url: shadow.normalized_url,
    video_links: [
      {
        platform: shadow.platform,
        url: shadow.video_url,
        normalized_url: shadow.normalized_url,
      },
    ],
    buzz_count: shadow.buzz_count,
    help_prompt: encodeShadowHelpPrompt({
      slug: shadow.claim_slug,
      handle: shadow.friend_handle,
      friendName: shadow.friend_name,
      university: shadow.friend_university,
      gsaId: shadow.friend_gsa_id,
      nominatorName: shadow.nominator_name,
      note: "",
    }),
    created_at: shadow.created_at,
    is_shadow_boost: !shadow.claimed_by_uid,
    shadow_claim_slug: shadow.claim_slug,
    shadow_target_handle: shadow.friend_handle,
    shadow_target_name: shadow.friend_name,
    shadow_target_gsa_id: shadow.friend_gsa_id,
    shadow_nominator_uid: shadow.nominator_uid,
    shadow_nominator_name: shadow.nominator_name,
    wave_number: 1,
    is_supported_by_me: Boolean(supportedSet?.has(shadow.clip_id)),
    is_own_clip: Boolean(currentUid && shadow.claimed_by_uid === currentUid),
  };
}

export function recordShadowClipBuzz(
  clipId: string,
  comment: Omit<ShadowBoostComment, "id" | "created_at">,
): ShadowBoostClip | null {
  const clips = getShadowBoostClips();
  const idx = clips.findIndex((c) => c.clip_id === clipId);
  if (idx === -1) return null;

  const target = clips[idx];
  const updated: ShadowBoostClip = {
    ...target,
    buzz_count: (target.buzz_count || 0) + 1,
    comments: [
      {
        ...comment,
        id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: new Date().toISOString(),
      },
      ...target.comments,
    ].slice(0, 50),
  };

  clips[idx] = updated;
  writeShadowBoostClips(clips);
  return updated;
}

export function getShadowClipsBySlug(slug: string): ShadowBoostClip[] {
  const normalized = slug.trim().toLowerCase().replace(/^@+/, "");
  if (!normalized) return [];
  return getShadowBoostClips().filter((clip) => {
    return (
      clip.claim_slug.toLowerCase() === normalized ||
      clip.friend_handle.toLowerCase() === normalized ||
      (clip.friend_gsa_id && clip.friend_gsa_id.toLowerCase() === normalized) ||
      clip.friend_name.toLowerCase() === normalized
    );
  });
}

export function setPendingShadowClaimSlug(slug: string): void {
  if (typeof window === "undefined") return;
  const clean = slug.trim().toLowerCase();
  if (!clean) return;
  try {
    window.localStorage.setItem(PENDING_SHADOW_CLAIM_KEY, clean);
  } catch {
    // Ignore storage errors
  }
}

export function getPendingShadowClaimSlug(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(PENDING_SHADOW_CLAIM_KEY);
  } catch {
    return null;
  }
}

export function clearPendingShadowClaimSlug(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PENDING_SHADOW_CLAIM_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function claimShadowClipsForUser(
  uid: string,
  profile: {
    nickname?: string | null;
    gsa_id?: string | null;
    university?: string | null;
    avatar_url?: string | null;
  },
  slugOrHandle: string,
): { claimedClips: ShadowBoostClip[]; totalBuzzesTransferred: number } {
  if (!uid || !slugOrHandle) {
    return { claimedClips: [], totalBuzzesTransferred: 0 };
  }
  const normalized = slugOrHandle.trim().toLowerCase().replace(/^@+/, "");
  const all = getShadowBoostClips();
  const nowIso = new Date().toISOString();
  const claimedClips: ShadowBoostClip[] = [];
  let totalBuzzesTransferred = 0;

  const updated = all.map((clip) => {
    const matches =
      !clip.claimed_by_uid &&
      (clip.claim_slug.toLowerCase() === normalized ||
        clip.friend_handle.toLowerCase() === normalized ||
        (clip.friend_gsa_id &&
          clip.friend_gsa_id.toLowerCase() === normalized));
    if (!matches) return clip;
    const nextClip: ShadowBoostClip = {
      ...clip,
      claimed_by_uid: uid,
      claimed_at: nowIso,
    };
    claimedClips.push(nextClip);
    totalBuzzesTransferred += clip.buzz_count || 1;
    return nextClip;
  });

  if (claimedClips.length > 0) {
    writeShadowBoostClips(updated);
    const store = readStore();
    const current = normalizeEntry(store[uid]);
    const transferredClipItems: ClipItem[] = claimedClips.map((sc) => ({
      clip_id: sc.clip_id,
      creator_uid: uid,
      creator_name: profile.nickname || sc.friend_name,
      creator_gsa_id: profile.gsa_id || sc.friend_gsa_id || "",
      creator_university: profile.university || sc.friend_university,
      creator_avatar_url: profile.avatar_url || null,
      week_id: `W${CURRENT_CAMPAIGN_WEEK}`,
      mission_week: CURRENT_CAMPAIGN_WEEK,
      mission_number: 1,
      platform: sc.platform,
      video_url: sc.video_url,
      normalized_url: sc.normalized_url,
      video_links: [
        {
          platform: sc.platform,
          url: sc.video_url,
          normalized_url: sc.normalized_url,
        },
      ],
      buzz_count: sc.buzz_count,
      help_prompt: "",
      created_at: sc.created_at,
    }));

    const mergedClips = [
      ...transferredClipItems,
      ...current.clips.filter(
        (c) => !claimedClips.some((sc) => sc.clip_id === c.clip_id),
      ),
    ];

    const claimGift: PendingGiftItem = {
      id: `shadow-claim-${normalized}-${Date.now()}`,
      source: "SHADOW_CLAIM",
      titleTh: `รับสิทธิ์คลิปที่เพื่อนแอบช่วยดัน (${totalBuzzesTransferred} Buzz)`,
      titleEn: `Claimed Friend-Boosted Clip (${totalBuzzesTransferred} Buzzes)`,
      subtitleTh: "รับโบนัสต้อนรับ +25 แต้มเข้ามหาลัยทันที",
      subtitleEn: "Claim +25 Welcome Bonus for your university",
      points: 25,
      freeSpins: 1,
      created_at: nowIso,
      expires_at: new Date(Date.now() + GIFT_TTL_MS).toISOString(),
      claimed_at: null,
    };

    store[uid] = {
      ...current,
      clips: mergedClips.slice(0, 60),
      claimedShadowSlugs: Array.from(
        new Set([...current.claimedShadowSlugs, normalized]),
      ),
      pendingGifts: [claimGift, ...current.pendingGifts].slice(0, 60),
      updated_at: nowIso,
    };
    writeStore(store);
  }

  clearPendingShadowClaimSlug();
  return { claimedClips, totalBuzzesTransferred };
}



export interface ServerPrestigeMetaInput {
  pinnedBadgeIds?: string[];
  claimedAchievementIds?: string[];
  streakCount?: number;
  lastCheckInDate?: string | null;
  gachaHoneySpent?: number;
  storyShareDays?: string[];
  dailyQuestClaimDate?: string | null;
  serverBonusPoints?: number;
}

/**
 * Hydrates local cache from authoritative Supabase `_gsa_meta` on login / browser switch
 * so Chrome, Safari, iPhone, and iPad all show identical streak, pinned badges,
 * claimed achievements, story share days, and spendable Honey.
 */
export function hydrateLocalBackupFromServerMeta(
  uid: string,
  meta: ServerPrestigeMetaInput | null | undefined,
): void {
  if (typeof window === "undefined" || !uid || !meta) return;
  const store = readStore();
  const current = normalizeEntry(store[uid]);

  const serverPinned = Array.isArray(meta.pinnedBadgeIds)
    ? meta.pinnedBadgeIds.filter((x) => typeof x === "string" && x.trim().length > 0).slice(0, 3)
    : [];
  const nextPinned =
    serverPinned.length > 0 ? serverPinned : current.pinnedBadgeIds;

  const serverClaimed = Array.isArray(meta.claimedAchievementIds)
    ? meta.claimedAchievementIds.filter((x) => typeof x === "string" && x.trim().length > 0)
    : [];
  const nextClaimed = Array.from(
    new Set([...current.claimedAchievementIds, ...serverClaimed]),
  ).slice(0, 40);

  const serverLastCheckIn =
    typeof meta.lastCheckInDate === "string" && meta.lastCheckInDate.length === 10
      ? meta.lastCheckInDate
      : null;
  const nextLastCheckIn =
    serverLastCheckIn &&
    (!current.lastCheckInDate || serverLastCheckIn >= current.lastCheckInDate)
      ? serverLastCheckIn
      : current.lastCheckInDate;

  const nextStreak = Math.max(
    current.streakCount || 0,
    Math.max(0, Math.floor(Number(meta.streakCount ?? 0) || 0)),
  );

  const nextGachaHoneySpent = Math.max(
    current.gachaHoneySpent || 0,
    Math.max(0, Math.floor(Number(meta.gachaHoneySpent ?? 0) || 0)),
  );

  const serverQuestDate =
    typeof meta.dailyQuestClaimDate === "string" && meta.dailyQuestClaimDate.length === 10
      ? meta.dailyQuestClaimDate
      : null;
  const nextQuestDate =
    serverQuestDate &&
    (!current.dailyQuestClaimDate || serverQuestDate >= current.dailyQuestClaimDate)
      ? serverQuestDate
      : current.dailyQuestClaimDate;

  // Purge any legacy fake `local-...` ghost clips from storage
  const cleanClips = current.clips.filter(
    (c) => Boolean(c.clip_id) && !c.clip_id.startsWith("local-"),
  );

  store[uid] = {
    ...current,
    clips: cleanClips,
    pinnedBadgeIds: nextPinned,
    claimedAchievementIds: nextClaimed,
    streakCount: nextStreak,
    lastCheckInDate: nextLastCheckIn,
    gachaHoneySpent: nextGachaHoneySpent,
    dailyQuestClaimDate: nextQuestDate,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);

  if (typeof meta.serverBonusPoints === "number" && meta.serverBonusPoints > 0) {
    setSyncedBonusBaseline(uid, meta.serverBonusPoints);
  }

  if (Array.isArray(meta.storyShareDays) && meta.storyShareDays.length > 0) {
    try {
      const existingRaw = JSON.parse(
        window.localStorage.getItem(`${STORY_SHARE_DAYS_KEY}:${uid}`) ?? "[]",
      ) as unknown;
      const existing = Array.isArray(existingRaw)
        ? existingRaw.filter((x): x is string => typeof x === "string")
        : [];
      const mergedDays = Array.from(
        new Set([...existing, ...meta.storyShareDays]),
      )
        .sort()
        .slice(-30);
      window.localStorage.setItem(
        `${STORY_SHARE_DAYS_KEY}:${uid}`,
        JSON.stringify(mergedDays),
      );
      const today = getBangkokDateString();
      if (mergedDays.includes(today)) {
        window.localStorage.setItem(`${STORY_SHARE_BONUS_KEY}:${uid}`, today);
      }
    } catch {
      // ignore storage errors
    }
  }
}

let bonusSyncInFlight = false;
let initialGrossSyncedUid: string | null = null;
let lastMetaDigestByUid: Record<string, string> = {};

/** Pushes local bonus points & habit metadata to Supabase (one universal state across every browser). */
export async function syncLocalBonusPointsToServer(uid: string): Promise<void> {
  if (typeof window === "undefined" || !uid || bonusSyncInFlight) return;
  const pending = getLocalPendingBonusPoints(uid);
  const gross = getLocalGrossBonusPoints(uid);
  const backup = readLocalBackup(uid);

  let storyDays: string[] = [];
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(`${STORY_SHARE_DAYS_KEY}:${uid}`) ?? "[]",
    ) as unknown;
    if (Array.isArray(raw)) {
      storyDays = raw.filter((x): x is string => typeof x === "string").slice(-30);
    }
  } catch {
    storyDays = [];
  }

  const metaPayload = {
    streakCount: backup.streakCount || 0,
    lastCheckInDate: backup.lastCheckInDate || undefined,
    claimedAchievementIds: backup.claimedAchievementIds,
    gachaHoneySpent: backup.gachaHoneySpent || 0,
    storyShareDays: storyDays,
    dailyQuestClaimDate: backup.dailyQuestClaimDate || undefined,
    ...(backup.pinnedBadgeIds.length > 0
      ? { pinnedBadgeIds: backup.pinnedBadgeIds }
      : {}),
  };

  const digest = JSON.stringify(metaPayload);
  const hasMetaUpdate =
    lastMetaDigestByUid[uid] !== digest &&
    (metaPayload.streakCount > 0 ||
      Boolean(metaPayload.lastCheckInDate) ||
      metaPayload.claimedAchievementIds.length > 0 ||
      metaPayload.gachaHoneySpent > 0 ||
      metaPayload.storyShareDays.length > 0 ||
      Boolean(metaPayload.dailyQuestClaimDate) ||
      Boolean(metaPayload.pinnedBadgeIds));

  const needsInitialSync = gross > 0 && initialGrossSyncedUid !== uid;
  if (pending <= 0 && !needsInitialSync && !hasMetaUpdate) return;
  bonusSyncInFlight = true;
  try {
    const res = await fetch("/api/points/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        delta: Math.min(pending, 5000),
        totalBonusPoints: gross,
        ...metaPayload,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      syncedBonusPoints?: number;
    };
    if (json.ok) {
      initialGrossSyncedUid = uid;
      lastMetaDigestByUid[uid] = digest;
      if (gross > 0 || Number(json.syncedBonusPoints ?? 0) > 0) {
        setSyncedBonusBaseline(
          uid,
          Math.max(
            gross - Math.max(0, pending - 5000),
            Number(json.syncedBonusPoints ?? 0),
          ),
        );
      }
    }
  } catch {
    // keep local until next attempt
  } finally {
    bonusSyncInFlight = false;
  }
}

const LOCAL_REACTIONS_KEY = "gsa_buzz_bee_reactions_v1";

export function readLocalReactions(uid: string): Record<string, string> {
  if (typeof window === "undefined" || !uid) return {};
  try {
    return JSON.parse(window.localStorage.getItem(`${LOCAL_REACTIONS_KEY}:${uid}`) ?? "{}");
  } catch {
    return {};
  }
}

export function writeLocalReaction(uid: string, clipId: string, reaction: string | null): void {
  if (typeof window === "undefined" || !uid) return;
  try {
    const cur = readLocalReactions(uid);
    if (reaction) cur[clipId] = reaction;
    else delete cur[clipId];
    window.localStorage.setItem(`${LOCAL_REACTIONS_KEY}:${uid}`, JSON.stringify(cur));
  } catch {
    // ignore
  }
}

/** +2 Uni Pts for a first-time Bee reaction on a clip, capped at 5 per Bangkok day. */
export function awardBeeReactionPoints(uid: string, myUniversity?: string | null): number {
  if (!uid) return 0;
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const today = getBangkokDateString();
  const capKey = `gsa_buzz_bee_cap_v1:${uid}`;
  let used = 0;
  try {
    const raw = JSON.parse(window.localStorage.getItem(capKey) ?? "{}") as { d?: string; n?: number };
    used = raw.d === today ? Number(raw.n ?? 0) : 0;
    if (used >= 5) return 0;
    window.localStorage.setItem(capKey, JSON.stringify({ d: today, n: used + 1 }));
  } catch {
    return 0;
  }
  const uni = (myUniversity ?? "").trim();
  const prevUni = uni ? Number(current.universityBonusPoints[uni] ?? 0) : 0;
  store[uid] = {
    ...current,
    cheerBonusPoints: (current.cheerBonusPoints || 0) + 2,
    universityBonusPoints: uni
      ? { ...current.universityBonusPoints, [uni]: prevUni + 2 }
      : current.universityBonusPoints,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  return 2;
}

const STORY_SHARE_BONUS_KEY = "gsa_buzz_story_share_v1";
const STORY_SHARE_DAYS_KEY = "gsa_buzz_story_share_days_v1";
const EQUIPPED_FRAME_KEY = "gsa_buzz_equipped_frame_v1";
export const STORY_SHARE_DAILY_POINTS = 10;

export function hasClaimedStoryShareToday(uid: string): boolean {
  if (typeof window === "undefined" || !uid) return false;
  try {
    return (
      window.localStorage.getItem(`${STORY_SHARE_BONUS_KEY}:${uid}`) ===
      getBangkokDateString()
    );
  } catch {
    return false;
  }
}

export function getStoryShareDayCount(uid: string): number {
  if (typeof window === "undefined" || !uid) return 0;
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(`${STORY_SHARE_DAYS_KEY}:${uid}`) ?? "[]",
    ) as unknown;
    const days = Array.isArray(raw) ? raw.filter((x) => typeof x === "string") : [];
    return days.length || (hasClaimedStoryShareToday(uid) ? 1 : 0);
  } catch {
    return hasClaimedStoryShareToday(uid) ? 1 : 0;
  }
}

export function hasEverSharedStory(uid: string): boolean {
  return getStoryShareDayCount(uid) > 0;
}

export function getLocalEquippedFrame(uid: string): string {
  if (typeof window === "undefined" || !uid) return "none";
  try {
    return window.localStorage.getItem(`${EQUIPPED_FRAME_KEY}:${uid}`) || "none";
  } catch {
    return "none";
  }
}

export function setLocalEquippedFrame(uid: string, frameId: string): void {
  if (typeof window === "undefined" || !uid) return;
  try {
    window.localStorage.setItem(`${EQUIPPED_FRAME_KEY}:${uid}`, frameId);
  } catch {
    // ignore
  }
}

/** Awards +10 University Points once per Bangkok day when sharing/saving an IG Story card & tracks days toward Story Halo frame (2 days). */
export function recordStoryShareBonus(
  uid: string,
  myUniversity?: string | null,
): { awarded: boolean; points: number; unlockedStoryFrame: boolean; totalDays: number } {
  if (typeof window === "undefined" || !uid) {
    return { awarded: false, points: 0, unlockedStoryFrame: false, totalDays: 0 };
  }
  const today = getBangkokDateString();
  let days: string[] = [];
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(`${STORY_SHARE_DAYS_KEY}:${uid}`) ?? "[]",
    ) as unknown;
    if (Array.isArray(raw)) {
      days = raw.filter((x): x is string => typeof x === "string");
    }
  } catch {
    days = [];
  }
  const prevCount = days.length;
  if (!days.includes(today)) {
    days.push(today);
    try {
      window.localStorage.setItem(
        `${STORY_SHARE_DAYS_KEY}:${uid}`,
        JSON.stringify(days.slice(-30)),
      );
    } catch {
      // ignore
    }
  }
  const unlockedStoryFrame = prevCount < 2 && days.length >= 2;

  if (hasClaimedStoryShareToday(uid)) {
    return { awarded: false, points: 0, unlockedStoryFrame, totalDays: days.length };
  }
  try {
    window.localStorage.setItem(`${STORY_SHARE_BONUS_KEY}:${uid}`, today);
  } catch {
    return { awarded: false, points: 0, unlockedStoryFrame, totalDays: days.length };
  }
  const store = readStore();
  const current = normalizeEntry(store[uid]);
  const uni = (myUniversity ?? "").trim();
  const prevUni = uni ? Number(current.universityBonusPoints[uni] ?? 0) : 0;
  store[uid] = {
    ...current,
    cheerBonusPoints: (current.cheerBonusPoints || 0) + STORY_SHARE_DAILY_POINTS,
    universityBonusPoints: uni
      ? {
          ...current.universityBonusPoints,
          [uni]: prevUni + STORY_SHARE_DAILY_POINTS,
        }
      : current.universityBonusPoints,
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
  return {
    awarded: true,
    points: STORY_SHARE_DAILY_POINTS,
    unlockedStoryFrame,
    totalDays: days.length,
  };
}

const PENDING_RALLY_UNI_KEY = "gsa_buzz_pending_rally_uni_v1";

export function savePendingRallyUni(uniAbbrOrName: string): void {
  if (typeof window === "undefined") return;
  const clean = uniAbbrOrName.trim();
  if (!clean) return;
  try {
    window.localStorage.setItem(PENDING_RALLY_UNI_KEY, clean.slice(0, 120));
  } catch {
    // ignore storage errors
  }
}

export function getPendingRallyUni(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PENDING_RALLY_UNI_KEY);
    return raw && raw.trim().length >= 2 ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function clearPendingRallyUni(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PENDING_RALLY_UNI_KEY);
  } catch {
    // ignore
  }
}


