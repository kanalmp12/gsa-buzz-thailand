import { getBangkokDateString } from "@/lib/buzz";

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
  weight: number;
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

export function getCheckInRewardForStreak(nextStreak: number): number {
  if (nextStreak >= 7) return 50;
  if (nextStreak >= 3) return 25;
  return 10;
}

function getYesterdayBangkokDate(todayStr: string): string {
  try {
    const [year, month, day] = todayStr.split("-").map((value) => Number.parseInt(value, 10));
    const date = new Date(Date.UTC(year, (month || 1) - 1, (day || 1) - 1));
    const yyyy = date.getUTCFullYear();
    const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(date.getUTCDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  } catch {
    return "";
  }
}

export function getDailyHabitState(
  dailyBuzzCount: number,
  persistedHabit?: {
    streakCount?: number | null;
    lastCheckInDate?: string | null;
    dailyQuestClaimDate?: string | null;
  },
  rewards?: {
    today: string;
    lastCheckIn: string | null;
    streakCount: number;
    dailySupportCount: number;
    kindnessDone: boolean;
    dailyBoxClaimed: boolean;
    freeSpins: number;
    boostRemaining: number;
    vipTickets: number;
    gachaBadgeIds: string[];
    recentTicker: GachaPullLog[];
  } | null,
  persistedGachaHoneySpent = 0,
): DailyHabitState {
  const today = rewards?.today ?? getBangkokDateString();
  const yesterday = getYesterdayBangkokDate(today);
  const lastCheckInDate = rewards?.lastCheckIn ?? persistedHabit?.lastCheckInDate ?? null;
  const streakForLatestCheckIn = rewards?.streakCount ?? persistedHabit?.streakCount ?? 0;
  const checkedInToday = lastCheckInDate === today;
  const effectiveStreak =
    lastCheckInDate === today || lastCheckInDate === yesterday
      ? streakForLatestCheckIn
      : 0;
  const nextStreakIfCheckIn = checkedInToday ? effectiveStreak : effectiveStreak + 1;
  const nextCheckInReward = getCheckInRewardForStreak(nextStreakIfCheckIn);
  const effectiveDailyBuzz = rewards?.dailySupportCount ?? Math.max(0, dailyBuzzCount);
  const kindnessProgress = rewards?.kindnessDone ? 1 : 0;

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

  const completedQuestCount = quests.filter((quest) => quest.done).length;
  const allQuestsDone = completedQuestCount === quests.length;
  const dailyBoxClaimed = rewards?.dailyBoxClaimed ?? persistedHabit?.dailyQuestClaimDate === today;

  return {
    today,
    checkedInToday,
    streakCount: effectiveStreak,
    nextCheckInReward,
    quests,
    completedQuestCount,
    allQuestsDone,
    dailyBoxClaimed,
    freeGachaSpins: rewards?.freeSpins ?? 0,
    gachaBoostRemaining: rewards?.boostRemaining ?? 0,
    gachaVipFreeTickets: rewards?.vipTickets ?? 0,
    gachaUnlockedBadgeIds: rewards?.gachaBadgeIds ?? [],
    gachaHoneySpent: Math.max(0, persistedGachaHoneySpent),
    recentTicker: rewards?.recentTicker ?? [],
  };
}
