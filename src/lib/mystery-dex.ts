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
