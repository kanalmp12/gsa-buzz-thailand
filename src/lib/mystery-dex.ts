import { OFFICIAL_GSA_ROSTER } from "@/data/official-gsa-roster";
import { normalizeGsaId } from "@/lib/buzz";

export const SCOUT_UNLOCK_POINTS = 30;
export const SCOUT_DAILY_BOUNTY_BONUS = 20;
export const SCOUT_DAILY_BOUNTY_TOTAL =
  SCOUT_UNLOCK_POINTS + SCOUT_DAILY_BOUNTY_BONUS;

export interface MysteryDexChapter {
  id: string;
  label: string;
  minNum: number;
  maxNum: number;
}

export const MYSTERY_DEX_CHAPTERS: readonly MysteryDexChapter[] = [
  { id: "2001-2100", label: "2001–2100", minNum: 2001, maxNum: 2100 },
  { id: "2101-2200", label: "2101–2200", minNum: 2101, maxNum: 2200 },
  { id: "2201-2300", label: "2201–2300", minNum: 2201, maxNum: 2300 },
  { id: "2301-2400", label: "2301–2400", minNum: 2301, maxNum: 2400 },
  { id: "2401-2500", label: "2401–2500", minNum: 2401, maxNum: 2500 },
  { id: "2501-2590", label: "2501–2590", minNum: 2501, maxNum: 2590 },
] as const;

/**
 * Extracts the numeric suffix (e.g. "GSATHB2042" -> 2042) for sorting and chapter bucketing.
 */
export function parseGsaSlotNumber(gsaId: string): number {
  const match = normalizeGsaId(gsaId).match(/(\d{4})$/);
  return match ? Number.parseInt(match[1], 10) : 0;
}

/**
 * Returns ONLY active official GSATHB codes (never exposing real full names!)
 * Excludes forfeited seats marked "(ไม่ยืนยันตัวตนภายในเวลาที่กำหนด)".
 */
let cachedActiveIds: string[] | null = null;
export function getActiveOfficialRosterIds(): string[] {
  if (cachedActiveIds) return cachedActiveIds;
  cachedActiveIds = Object.entries(OFFICIAL_GSA_ROSTER)
    .filter(([, rawName]) => !String(rawName).includes("ไม่ยืนยันตัวตน"))
    .map(([code]) => normalizeGsaId(code))
    .sort((a, b) => parseGsaSlotNumber(a) - parseGsaSlotNumber(b));
  return cachedActiveIds;
}

/**
 * Fast deterministic FNV-1a 32-bit hash for daily bounty ordering.
 */
function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic daily ranked candidate codes for a given Bangkok date (YYYY-MM-DD).
 * Everyone in Thailand gets the exact same daily wanted pool.
 */
export function getDailyWantedCandidateIds(
  bangkokDate: string,
  count = 18,
): string[] {
  const active = getActiveOfficialRosterIds();
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(bangkokDate)
    ? bangkokDate
    : "2026-01-01";
  return [...active]
    .sort((a, b) => {
      const ha = hashString(`gsa-mystery-wanted:${safeDate}:${a}`);
      const hb = hashString(`gsa-mystery-wanted:${safeDate}:${b}`);
      return ha - hb;
    })
    .slice(0, Math.min(count, active.length));
}

/**
 * Server-verified check: was this GSATHB ID part of the Daily Wanted Mystery pool on `bangkokDate`?
 */
export function isDailyWantedCode(
  gsaId: string | null | undefined,
  bangkokDate: string | null | undefined,
): boolean {
  if (!gsaId || !bangkokDate || !/^\d{4}-\d{2}-\d{2}$/.test(bangkokDate)) {
    return false;
  }
  const clean = normalizeGsaId(gsaId);
  if (!clean) return false;
  const pool = getDailyWantedCandidateIds(bangkokDate, 18);
  return pool.includes(clean);
}

/**
 * Picks the 3 featured Daily Wanted Mystery slots for today:
 * includes any candidate unlocked *today* (so everyone sees it light up as FOUND!)
 * plus currently locked candidates up to `limit` (3).
 */
export function pickFeaturedDailyWantedIds(
  bangkokDate: string,
  unlockedGsaIds: Set<string>,
  unlockedTodayGsaIds: Set<string>,
  limit = 3,
): string[] {
  const candidates = getDailyWantedCandidateIds(bangkokDate, 24);
  const picked: string[] = [];

  for (const id of candidates) {
    if (picked.length >= limit) break;
    if (!unlockedGsaIds.has(id) || unlockedTodayGsaIds.has(id)) {
      picked.push(id);
    }
  }

  // Fallback if nearly the entire cohort has joined
  if (picked.length < limit) {
    for (const id of candidates) {
      if (picked.length >= limit) break;
      if (!picked.includes(id)) picked.push(id);
    }
  }

  return picked;
}

/**
 * Progressive milestone goal so cohort unlock progress always feels exciting & reachable.
 */
export function getNextCohortMilestone(
  unlockedCount: number,
  totalCount: number,
): number {
  const steps = [25, 50, 75, 100, 150, 200, 250, 300, 400, 500, totalCount];
  for (const step of steps) {
    if (unlockedCount < step && step <= totalCount) {
      return step;
    }
  }
  return Math.max(1, totalCount);
}
