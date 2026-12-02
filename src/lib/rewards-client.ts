import type { PendingGiftItem } from "@/types/buzz";
import type { GachaPullLog } from "@/lib/reward-model";

type ServerGift = Pick<PendingGiftItem, "id" | "source" | "points" | "created_at" | "expires_at" | "claimed_at"> & {
  free_spins: number;
  details: Partial<Pick<PendingGiftItem, "titleTh" | "titleEn" | "subtitleTh" | "subtitleEn">>;
};

export interface RewardStatus {
  gifts: ServerGift[];
  lastCheckIn: string | null;
  streakCount: number;
  freeSpins: number;
  boostRemaining: number;
  vipTickets: number;
  gachaBadgeIds: string[];
  dailyBoxClaimed: boolean;
  today: string;
  dailySupportCount: number;
  kindnessDone: boolean;
  storyClaimedToday: boolean;
  recentTicker: GachaPullLog[];
  achievementMetrics?: {
    dethronedKingCount: number;
    retroRescuedCount: number;
    feedbackSubmittedCount: number;
    referralCount: number;
    gachaBadgeIds: string[];
  };
}

type RewardActions = {
  check_in: { checkedIn: boolean; pointsAwarded: number };
  daily_quest: { queued: boolean; points: number };
  claim_gifts: { claimedCount: number; totalPoints: number; totalFreeSpins: number };
  spin: { prizeId: string; badgeId: string | null; honeyCost: number; usedFreeSpin: boolean; pointsAwarded: number };
  pour_tree: { poured: number; added: number };
  story_share: { pointsAwarded: number };
  referral: { pointsAwarded: number };
  achievements: object;
  use_vip: object;
};

export function formatRewardGift(gift: ServerGift): PendingGiftItem {
  return {
    id: gift.id,
    source: gift.source,
    points: gift.points,
    freeSpins: gift.free_spins,
    created_at: gift.created_at,
    expires_at: gift.expires_at,
    claimed_at: gift.claimed_at,
    titleTh: gift.details.titleTh ?? "กล่องภารกิจรายวันครบ 3/3",
    titleEn: gift.details.titleEn ?? "Daily Quests Completed (3/3)",
    subtitleTh: gift.details.subtitleTh ?? "เปิดรับรางวัลภายใน 24 ชม.",
    subtitleEn: gift.details.subtitleEn ?? "Claim within 24 hours",
  };
}

async function parseRewardResponse<T>(response: Response): Promise<T> {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "REWARDS_UNAVAILABLE");
  return data;
}

export async function getRewardStatus(): Promise<RewardStatus> {
  return parseRewardResponse(await fetch("/api/rewards", { cache: "no-store" }));
}

export async function runRewardAction<T extends keyof RewardActions>(
  action: T,
  value?: string,
): Promise<RewardStatus & RewardActions[T]> {
  return parseRewardResponse(await fetch("/api/rewards", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...(action === "referral" ? { referral: value } : { requestId: value }) }),
  }));
}

export async function saveAppearance(preferences: { equippedFrame?: string; pinnedBadgeIds?: string[] }): Promise<void> {
  const result = await fetch("/api/points/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(preferences),
  });
  if (!result.ok) throw new Error("APPEARANCE_NOT_SAVED");
}
