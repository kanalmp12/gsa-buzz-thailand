import type { Locale } from "@/lib/i18n";
import type {
  ClipItem,
  ClipVideoLink,
  PlatformType,
  TicketSlotStatus,
  TicketSummary,
} from "@/types/buzz";

export const GSA_ID_REGEX = /^GSATHB\d{4}$/;
export const BANGKOK_TZ = "Asia/Bangkok";
export const SOFT_CAP_BUZZ = 5;

export const QUICK_KUDOS_CHIPS: Record<Locale, readonly string[]> = {
  th: [
    "ตัดต่อกระชับ ดูจบเพลินมาก",
    "ข้อมูลชัด เข้าใจง่ายมากครับ",
    "ตามไปกดถูกใจกับคอมเมนต์ให้แล้ว",
    "โทนภาพกับเสียงดีมากเลยครับ",
    "ไอเดียเล่าเรื่องน่าสนใจมาก",
  ],
  en: [
    "Crisp pacing, watched all the way through",
    "Clear breakdown and helpful tips",
    "Left a like and comment on the post",
    "Clean framing and audio quality",
    "Great angle for this mission",
  ],
};

function getBangkokWallDate(date = new Date()): Date {
  return new Date(date.getTime() + 7 * 60 * 60 * 1000);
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
): TicketSummary {
  const unlockedCount =
    1 + (weeklySupportCount >= 3 ? 1 : 0) + (weeklySupportCount >= 6 ? 1 : 0);
  const submittedCount = submittedClips.length;

  const byMission = new Map<number, ClipItem>();
  for (const clip of submittedClips) {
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
