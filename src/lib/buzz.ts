import type { Locale } from "@/lib/i18n";
import type {
  ClipItem,
  ClipVideoLink,
  PlatformType,
  TicketSlotStatus,
  TicketSummary,
  WaveNumber,
} from "@/types/buzz";

export const GSA_ID_REGEX = /^GSATHB\d{4}$/;
export const BANGKOK_TZ = "Asia/Bangkok";
export const CURRENT_CAMPAIGN_WEEK = 7;
export const BACKLOG_WEEKLY_LIMIT = 3;
export const BUZZ_MORE_STANDARD_POINTS = 10;
export const BUZZ_MORE_RETRO_POINTS = 15;
export const BUZZ_MORE_BEST_FEEDBACK_BONUS = 20;
export const BUZZ_MORE_HELPFUL_TIP_BONUS = 10;
export const SOFT_CAP_BUZZ = 5;
export const DAILY_BUZZ_CAP = 9999; // Unlimited daily grind (3x fake penalty enforces quality)
export const MAX_DAILY_SKIPS = 2;
export const MIN_WATCH_DURATION_SEC = 25;
export const SPOTLIGHT_COST_HONEY = 5;
export const VIP_PIN_GUARANTEED_BUZZES = 10;
export const BUZZ_PIN_COOLDOWN_HOURS = 24;
export const SPOTLIGHT_DURATION_MINUTES = 15;
export const MAX_HELP_PROMPT_LENGTH = 150;

export interface BuzzPinBountyTier {
  tier: "EARLY_BIRD" | "SPEED_BOOST" | "FINISHER";
  bonusPoints: number;
  totalPoints: number;
  labelTh: string;
  labelEn: string;
  shortTh: string;
  shortEn: string;
}

/**
 * Early-Bird Speed Bounty for Buzz Pin clips:
 * Rewards faster helpers with overflow points so pinned clips finish quickly and never stall.
 * - First 3 helpers (8..10 remaining): +20 pts (2x overflow!)
 * - Helpers 4..7 (4..7 remaining): +15 pts (+5 bonus)
 * - Final 3 helpers (1..3 remaining): +13 pts (+3 finisher bonus)
 */
export function getBuzzPinBountyTier(
  remainingSlots: number,
  totalQuota = VIP_PIN_GUARANTEED_BUZZES,
): BuzzPinBountyTier {
  const safeRem = Math.max(1, Math.min(totalQuota, Math.floor(remainingSlots)));
  const earlyThreshold = Math.max(1, totalQuota - 2); // e.g., 8..10 for 10-quota, 3..5 for 5-quota
  const midThreshold = Math.max(1, Math.ceil(totalQuota * 0.4)); // e.g., 4..7 for 10-quota

  if (safeRem >= earlyThreshold) {
    return {
      tier: "EARLY_BIRD",
      bonusPoints: 10,
      totalPoints: BUZZ_MORE_STANDARD_POINTS + 10,
      labelTh: "กดไว 3 คนแรก · แต้มล้น +20 PTS (2×)",
      labelEn: "Top 3 Fast · +20 PTS Overflow (2×)",
      shortTh: "กดไว +20 PTS",
      shortEn: "Fast +20 PTS",
    };
  }
  if (safeRem >= midThreshold) {
    return {
      tier: "SPEED_BOOST",
      bonusPoints: 5,
      totalPoints: BUZZ_MORE_STANDARD_POINTS + 5,
      labelTh: "โบนัส Buzz Pin · +15 PTS (+5 โบนัส)",
      labelEn: "Buzz Pin Bonus · +15 PTS (+5 bonus)",
      shortTh: "โบนัส +15 PTS",
      shortEn: "Bonus +15 PTS",
    };
  }
  return {
    tier: "FINISHER",
    bonusPoints: 3,
    totalPoints: BUZZ_MORE_STANDARD_POINTS + 3,
    labelTh: "โบนัสปิดจ็อบ · +13 PTS (+3 โบนัส)",
    labelEn: "Finisher Bonus · +13 PTS (+3 bonus)",
    shortTh: "ปิดจ็อบ +13 PTS",
    shortEn: "Finish +13 PTS",
  };
}

export function isBountyClip(clip: Pick<ClipItem, "buzz_count">): boolean {
  return Number(clip.buzz_count ?? 0) <= 2;
}

export function isRetroClip(
  clip: Pick<ClipItem, "mission_week" | "is_retro" | "is_retro_bonus">,
  currentCampaignWeek = CURRENT_CAMPAIGN_WEEK,
): boolean {
  if (typeof clip.is_retro_bonus === "boolean") return clip.is_retro_bonus;
  if (typeof clip.mission_week === "number") {
    return clip.mission_week < currentCampaignWeek;
  }
  return Boolean(clip.is_retro);
}

export const QUICK_KUDOS_CHIPS: Record<Locale, readonly string[]> = {
  th: [
    "3 วิแรกเปิดน่าสนใจมาก ดูจบเพลินเลยครับ",
    "ข้อมูลชัด เข้าใจง่าย จังหวะตัดต่อกำลังดี",
    "ตามไปกดถูกใจกับคอมเมนต์ให้แล้วนะครับ",
    "เสียงพูดกับซับไตเติลชัดมาก ดูง่ายสุดๆ",
    "ไอเดียเล่าเรื่องน่าสนใจ ลองเพิ่ม CTA ท้ายคลิปจะปังขึ้นอีก",
  ],
  en: [
    "Strong first 3 seconds, watched all the way through",
    "Clear breakdown and crisp pacing throughout",
    "Dropped a like and comment on the post",
    "Clean framing, audio, and easy-to-read captions",
    "Great storytelling angle — strong hook for this mission",
  ],
};

export const HELP_PROMPT_SUGGESTIONS: Record<Locale, readonly string[]> = {
  th: [
    "เช็ก 3 วิแรก น่าหยุดดูพอไหม",
    "จังหวะตัดต่อเร็วหรือช้าไปไหม",
    "เสียงพูดกับซับไตเติลอ่านง่ายไหม",
    "Hook กับ CTA ท้ายคลิปโอเคไหม",
  ],
  en: [
    "Does the first 3 seconds hook you?",
    "How is the editing pace and flow?",
    "Are voiceover and captions easy to follow?",
    "Any tips to make the ending CTA stronger?",
  ],
};

export function getClipWave(buzzCount: number): WaveNumber {
  if (buzzCount >= 30) return 4;
  if (buzzCount >= 15) return 3;
  if (buzzCount >= 5) return 2;
  return 1;
}

export interface WaveMeta {
  wave: WaveNumber;
  label: string;
  shortLabel: string;
  rangeLabel: string;
  nextThreshold: number | null;
  progressBase: number;
  badgeBg: string;
  badgeText: string;
  borderTint: string;
}

export function getWaveMeta(wave: WaveNumber, locale: Locale = "th"): WaveMeta {
  switch (wave) {
    case 1:
      return {
        wave: 1,
        label: locale === "th" ? "Wave 1 · คลื่นช่วยชีวิต" : "Wave 1 · Rescue Wave",
        shortLabel: locale === "th" ? "Wave 1 ช่วยชีวิต" : "Wave 1 Rescue",
        rangeLabel: "0–4 Buzz",
        nextThreshold: 5,
        progressBase: 0,
        badgeBg: "var(--md-sys-color-primary-container)",
        badgeText: "var(--md-sys-color-on-primary-container)",
        borderTint: "color-mix(in srgb, var(--md-sys-color-primary) 22%, transparent)",
      };
    case 2:
      return {
        wave: 2,
        label: locale === "th" ? "Wave 2 · คลื่นติดเครื่อง" : "Wave 2 · Momentum",
        shortLabel: locale === "th" ? "Wave 2 ติดเครื่อง" : "Wave 2 Momentum",
        rangeLabel: "5–14 Buzz",
        nextThreshold: 15,
        progressBase: 5,
        badgeBg: "var(--md-sys-color-secondary-container)",
        badgeText: "var(--md-sys-color-secondary)",
        borderTint: "color-mix(in srgb, var(--md-sys-color-secondary) 22%, transparent)",
      };
    case 3:
      return {
        wave: 3,
        label: locale === "th" ? "Wave 3 · คลื่นไวรัล" : "Wave 3 · Viral Surge",
        shortLabel: locale === "th" ? "Wave 3 ไวรัล" : "Wave 3 Viral",
        rangeLabel: "15–29 Buzz",
        nextThreshold: 30,
        progressBase: 15,
        badgeBg: "var(--md-sys-color-error-container)",
        badgeText: "var(--md-sys-color-error)",
        borderTint: "color-mix(in srgb, var(--md-sys-color-error) 22%, transparent)",
      };
    case 4:
      return {
        wave: 4,
        label: locale === "th" ? "Wave 4 · Hall of Buzz" : "Wave 4 · Hall of Buzz",
        shortLabel: "Wave 4 Hall of Buzz",
        rangeLabel: "30+ Buzz",
        nextThreshold: null,
        progressBase: 30,
        badgeBg: "var(--md-sys-color-tertiary-container)",
        badgeText: "var(--md-sys-color-on-tertiary-container)",
        borderTint: "color-mix(in srgb, var(--md-sys-color-tertiary) 45%, transparent)",
      };
  }
}

export function isSameUniversity(
  uniA: string | null | undefined,
  uniB: string | null | undefined,
): boolean {
  const a = (uniA ?? "").trim().toLowerCase();
  const b = (uniB ?? "").trim().toLowerCase();
  return a.length > 0 && b.length > 0 && a === b;
}

/**
 * Calculates total time the page was in the visible state using the
 * PerformanceTimeline VisibilityStateEntry API, with fallback to performance.now()
 * for browsers that do not yet expose `visibility-state` entries.
 */
export function getTotalForegroundTimeMs(): number {
  if (typeof performance === "undefined") return 0;

  const entries = performance.getEntriesByType("visibility-state");
  if (entries.length === 0) {
    return performance.now();
  }

  let totalForegroundTime = 0;
  for (let i = 0; i < entries.length; i++) {
    if (entries[i].name === "visible") {
      const start = entries[i].startTime;
      const end =
        i + 1 < entries.length ? entries[i + 1].startTime : performance.now();
      totalForegroundTime += Math.max(0, end - start);
    }
  }

  return totalForegroundTime;
}

/**
 * Computes elapsed watch duration since a watch session began (`startedPerfMs`),
 * querying `visibility-state` entries from PerformanceTimeline to track
 * visible vs. background (external video tab) time without relying on throttled timers.
 */
export function getWatchElapsedStats(startedPerfMs: number): {
  totalSec: number;
  foregroundSec: number;
  awaySec: number;
} {
  if (typeof performance === "undefined") {
    return { totalSec: 0, foregroundSec: 0, awaySec: 0 };
  }

  const now = performance.now();
  const totalMs = Math.max(0, now - startedPerfMs);
  const entries = performance.getEntriesByType("visibility-state");

  if (entries.length === 0) {
    const totalSec = Math.floor(totalMs / 1000);
    return { totalSec, foregroundSec: totalSec, awaySec: 0 };
  }

  let foregroundMs = 0;
  for (let i = 0; i < entries.length; i++) {
    const segStart = Math.max(entries[i].startTime, startedPerfMs);
    const segEnd = i + 1 < entries.length ? entries[i + 1].startTime : now;
    if (segEnd <= segStart) continue;
    if (entries[i].name === "visible") {
      foregroundMs += segEnd - segStart;
    }
  }

  const awayMs = Math.max(0, totalMs - foregroundMs);
  return {
    totalSec: Math.floor(totalMs / 1000),
    foregroundSec: Math.floor(foregroundMs / 1000),
    awaySec: Math.floor(awayMs / 1000),
  };
}

export function formatSpotlightRemaining(
  expiresAt: string | null | undefined,
): { active: boolean; formatted: string; remainingSec: number } {
  if (!expiresAt) {
    return { active: false, formatted: "00:00", remainingSec: 0 };
  }
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) {
    return { active: false, formatted: "00:00", remainingSec: 0 };
  }
  const remainingSec = Math.ceil(diffMs / 1000);
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return {
    active: true,
    formatted: `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`,
    remainingSec,
  };
}

function getBangkokWallDate(date = new Date()): Date {
  return new Date(date.getTime() + 7 * 60 * 60 * 1000);
}

export function getBangkokDateString(date = new Date()): string {
  const bkk = getBangkokWallDate(date);
  const y = bkk.getUTCFullYear();
  const m = String(bkk.getUTCMonth() + 1).padStart(2, "0");
  const d = String(bkk.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Computes ISO week ID matching PostgreSQL `to_char(now() AT TIME ZONE 'Asia/Bangkok', 'IYYY-"W"IW')`.
 */
export function getBangkokWeekId(date = new Date()): string {
  const bkk = getBangkokWallDate(date);
  const utc = new Date(Date.UTC(bkk.getUTCFullYear(), bkk.getUTCMonth(), bkk.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const isoYear = utc.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${isoYear}-W${String(weekNo).padStart(2, "0")}`;
}

export interface WeekCountdown {
  weekId: string;
  weekNumber: number;
  days: number;
  hours: number;
  minutes: number;
  formatted: string;
  formattedTh: string;
}

export function getBangkokWeekCountdown(date = new Date()): WeekCountdown {
  const weekId = getBangkokWeekId(date);
  const weekNumber = Number.parseInt(weekId.split("-W")[1] ?? "1", 10);

  const bkk = getBangkokWallDate(date);
  const dayOfWeek = bkk.getUTCDay();
  const daysUntilNextMonday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;

  const nextMondayBkk = Date.UTC(
    bkk.getUTCFullYear(),
    bkk.getUTCMonth(),
    bkk.getUTCDate() + daysUntilNextMonday,
    0,
    0,
    0,
    0,
  );

  const diffMs = Math.max(0, nextMondayBkk - bkk.getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  const formatted = days > 0 ? `${days}d ${hours}h` : `${hours}h ${minutes}m`;
  const formattedTh = days > 0 ? `${days} วัน ${hours} ชม.` : `${hours} ชม. ${minutes} นาที`;
  return { weekId, weekNumber, days, hours, minutes, formatted, formattedTh };
}

export function normalizeGsaId(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function isValidVideoUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function detectPlatform(raw: string): PlatformType {
  try {
    const host = new URL(raw.trim()).hostname.toLowerCase();
    if (host.includes("tiktok.com")) return "TIKTOK";
    if (host.includes("instagram.com")) return "REELS";
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "SHORTS";
    return "OTHER";
  } catch {
    return "OTHER";
  }
}

export function detectKnownPlatform(
  raw: string,
): Exclude<PlatformType, "OTHER"> | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  try {
    const normalized = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const host = new URL(normalized).hostname.toLowerCase();
    if (host.includes("tiktok.com")) return "TIKTOK";
    if (host.includes("instagram.com") || host.includes("instagr.am")) {
      return "REELS";
    }
    if (host.includes("youtube.com") || host.includes("youtu.be")) {
      return "SHORTS";
    }
    return null;
  } catch {
    return null;
  }
}

export function platformLabel(platform: PlatformType): string {
  switch (platform) {
    case "TIKTOK":
      return "TikTok";
    case "REELS":
      return "IG Reels";
    case "SHORTS":
      return "YT Shorts";
    default:
      return "Video";
  }
}

export function getClipVideoLinks(clip: ClipItem): ClipVideoLink[] {
  if (Array.isArray(clip.video_links) && clip.video_links.length > 0) {
    return clip.video_links.filter((item) => Boolean(item?.url));
  }
  return [{ platform: clip.platform, url: clip.video_url }];
}

export function computeTicketSummary(
  weekId: string,
  weeklySupportCount: number,
  submittedClips: ClipItem[],
  currentCampaignWeek = CURRENT_CAMPAIGN_WEEK,
): TicketSummary {
  const currentWeekClips = submittedClips.filter(
    (clip) => (clip.mission_week ?? currentCampaignWeek) === currentCampaignWeek,
  );
  const unlockedCount =
    1 + (weeklySupportCount >= 3 ? 1 : 0) + (weeklySupportCount >= 6 ? 1 : 0);
  const submittedCount = currentWeekClips.length;

  const byMission = new Map<number, ClipItem>();
  for (const clip of currentWeekClips) {
    byMission.set(clip.mission_number, clip);
  }

  const thresholds: Array<{ missionNumber: 1 | 2 | 3; requiredSupports: number }> = [
    { missionNumber: 1, requiredSupports: 0 },
    { missionNumber: 2, requiredSupports: 3 },
    { missionNumber: 3, requiredSupports: 6 },
  ];

  let availableUnused = Math.max(0, unlockedCount - submittedCount);

  const slots = thresholds.map(({ missionNumber, requiredSupports }): TicketSlotStatus => {
    const existing = byMission.get(missionNumber) ?? null;
    if (existing) {
      return { missionNumber, requiredSupports, state: "used", clip: existing };
    }
    if (weeklySupportCount >= requiredSupports && availableUnused > 0) {
      availableUnused -= 1;
      return { missionNumber, requiredSupports, state: "unlocked", clip: null };
    }
    return { missionNumber, requiredSupports, state: "locked", clip: null };
  }) as [TicketSlotStatus, TicketSlotStatus, TicketSlotStatus];

  const nextUnlockSupportsNeeded =
    weeklySupportCount < 3
      ? 3 - weeklySupportCount
      : weeklySupportCount < 6
        ? 6 - weeklySupportCount
        : 0;

  return {
    weekId,
    weeklySupportCount,
    unlockedCount,
    submittedCount,
    remainingUnlockedCount: Math.max(0, unlockedCount - submittedCount),
    nextUnlockSupportsNeeded,
    slots,
  };
}

export interface BacklogTicketSummary {
  weeklySupportCount: number;
  unlockedCount: number;
  submittedCount: number;
  remainingUnlockedCount: number;
  nextUnlockSupportsNeeded: number;
  ticketThresholds: [0, 2, 4];
}

/**
 * Fair Backlog Vault 3-Ticket Rule (Weeks 1 to currentCampaignWeek - 1):
 * - Backlog Ticket #1: Unlocked immediately for FREE (0 Buzz) so every account can seed past clips right away!
 * - Backlog Ticket #2: Unlocked at 2 weekly Buzz supports
 * - Backlog Ticket #3: Unlocked at 4 weekly Buzz supports
 */
export function computeBacklogTicketSummary(
  weeklySupportCount: number,
  backlogSubmittedThisWeek: number,
): BacklogTicketSummary {
  const unlockedCount =
    1 + (weeklySupportCount >= 2 ? 1 : 0) + (weeklySupportCount >= 4 ? 1 : 0);
  const submittedCount = Math.max(0, backlogSubmittedThisWeek);
  const remainingUnlockedCount = Math.max(0, unlockedCount - submittedCount);
  const nextUnlockSupportsNeeded =
    weeklySupportCount < 2
      ? 2 - weeklySupportCount
      : weeklySupportCount < 4
        ? 4 - weeklySupportCount
        : 0;

  return {
    weeklySupportCount,
    unlockedCount,
    submittedCount,
    remainingUnlockedCount,
    nextUnlockSupportsNeeded,
    ticketThresholds: [0, 2, 4],
  };
}

export function formatRelativeBangkok(iso: string, locale: Locale = "th"): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (locale === "th") {
    if (diffSec < 60) return "เมื่อสักครู่";
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `${mins} นาทีที่แล้ว`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} ชม. ที่แล้ว`;
    const days = Math.floor(hrs / 24);
    return `${days} วันที่แล้ว`;
  }

  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function getInitials(name: string | null | undefined): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return "GS";
  return Array.from(trimmed).slice(0, 2).join("").toUpperCase();
}
