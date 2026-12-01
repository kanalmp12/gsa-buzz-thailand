import { OFFICIAL_GSA_ROSTER } from "@/data/official-gsa-roster";
import { normalizeGsaId } from "@/lib/buzz";
import { isForfeitedOfficialName } from "@/lib/gsa-roster";
import { parseGsaSlotNumber } from "@/lib/mystery-dex";

/**
 * SERVER-ONLY Mystery Dex roster utilities.
 * Never import this file from any "use client" module so official full names
 * never leak into client JavaScript bundles.
 */

let cachedActiveIds: string[] | null = null;
export function getActiveOfficialRosterIds(): string[] {
  if (cachedActiveIds) return cachedActiveIds;
  cachedActiveIds = Object.entries(OFFICIAL_GSA_ROSTER)
    .filter(([, rawName]) => !isForfeitedOfficialName(rawName))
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

  if (picked.length < limit) {
    for (const id of candidates) {
      if (picked.length >= limit) break;
      if (!picked.includes(id)) picked.push(id);
    }
  }

  return picked;
}
