export type AvatarFrameId =
  | "none"
  | "story-halo"
  | "bee-hive"
  | "comment-spark"
  | "campus-crest"
  | "streak-flame"
  | "honey-royal"
  | "emerald-tree"
  | "grand-crown"
  | "legend-prism";

export interface AvatarFrameDef {
  id: AvatarFrameId;
  tier: "starter" | "rare" | "epic" | "legend";
  nameTh: string;
  nameEn: string;
  unlockTh: string;
  unlockEn: string;
  animated: boolean;
  ringClass: string;
}

export const AVATAR_FRAMES: readonly AvatarFrameDef[] = [
  {
    id: "none",
    tier: "starter",
    nameTh: "มาตรฐาน",
    nameEn: "Classic Clean",
    unlockTh: "พร้อมใช้งานทันที",
    unlockEn: "Default frame",
    animated: false,
    ringClass: "",
  },
  {
    id: "story-halo",
    tier: "starter",
    nameTh: "วงแหวนแสงสตอรี่",
    nameEn: "Story Halo",
    unlockTh: "แชร์การ์ด IG Story ครบ 2 วัน",
    unlockEn: "Share IG Story on 2 days",
    animated: true,
    ringClass: "gsa-frame-story-halo",
  },
  {
    id: "bee-hive",
    tier: "starter",
    nameTh: "รังผึ้งทอง",
    nameEn: "Golden Hive",
    unlockTh: "ช่วยเพื่อนครบ 10 คลิป",
    unlockEn: "Support 10 peer clips",
    animated: true,
    ringClass: "gsa-frame-bee-hive",
  },
  {
    id: "comment-spark",
    tier: "rare",
    nameTh: "นักวิจารณ์ไฟแรง",
    nameEn: "Review Spark",
    unlockTh: "ช่วยเพื่อนครบ 20 คลิป",
    unlockEn: "Support 20 peer clips",
    animated: true,
    ringClass: "gsa-frame-comment-spark",
  },
  {
    id: "campus-crest",
    tier: "rare",
    nameTh: "เกียรติยศมหาลัย",
    nameEn: "Campus Crest",
    unlockTh: "ชวนเพื่อนครบ 3 คน หรือ ปลดล็อก 4 เหรียญ",
    unlockEn: "Invite 3 peers or unlock 4 badges",
    animated: true,
    ringClass: "gsa-frame-campus-crest",
  },
  {
    id: "streak-flame",
    tier: "rare",
    nameTh: "เปลวไฟ 7 วัน",
    nameEn: "7-Day Ember",
    unlockTh: "เช็กอินต่อเนื่องครบ 7 วัน",
    unlockEn: "Reach a 7-day check-in streak",
    animated: true,
    ringClass: "gsa-frame-streak-flame",
  },
  {
    id: "honey-royal",
    tier: "epic",
    nameTh: "น้ำผึ้งหลวง",
    nameEn: "Royal Honey",
    unlockTh: "สะสม Honey ครบ 5 หยด หรือ ช่วยเพื่อน 35 คลิป",
    unlockEn: "Earn 5 Honey or support 35 clips",
    animated: true,
    ringClass: "gsa-frame-honey-royal",
  },
  {
    id: "emerald-tree",
    tier: "epic",
    nameTh: "ผู้พิทักษ์ต้นไม้ 10K",
    nameEn: "10K Tree Guardian",
    unlockTh: "ช่วยเพื่อนรดน้ำต้นไม้ครบ 50 คลิป",
    unlockEn: "Water the Buzz Tree 50 times",
    animated: true,
    ringClass: "gsa-frame-emerald-tree",
  },
  {
    id: "grand-crown",
    tier: "legend",
    nameTh: "มงกุฎแชมป์ GSA",
    nameEn: "Grand Crown",
    unlockTh: "ช่วยเพื่อนครบ 75 คลิป หรือ ปลดล็อก 7 เหรียญ",
    unlockEn: "Support 75 clips or unlock 7 badges",
    animated: true,
    ringClass: "gsa-frame-grand-crown",
  },
  {
    id: "legend-prism",
    tier: "legend",
    nameTh: "ตำนาน Batch 2",
    nameEn: "Batch 2 Prism",
    unlockTh: "ช่วยเพื่อนครบ 100 คลิป หรือ ปลดล็อก 9 เหรียญ",
    unlockEn: "Support 100 clips or unlock 9 badges",
    animated: true,
    ringClass: "gsa-frame-legend-prism",
  },
] as const;

export const VALID_AVATAR_FRAME_IDS = new Set<string>(
  AVATAR_FRAMES.map((f) => f.id),
);

export function sanitizeAvatarFrameId(raw: unknown): AvatarFrameId {
  if (typeof raw === "string" && VALID_AVATAR_FRAME_IDS.has(raw)) {
    return raw as AvatarFrameId;
  }
  return "none";
}

export function getAvatarFrameDef(
  id: AvatarFrameId | null | undefined,
): AvatarFrameDef {
  return AVATAR_FRAMES.find((f) => f.id === id) ?? AVATAR_FRAMES[0];
}

export interface AvatarFrameUnlockStats {
  totalSupports: number;
  streakCount: number;
  referralCount: number;
  storyShareDays: number;
  totalHoney: number;
  unlockedBadgeCount: number;
}

export function getUnlockedAvatarFrameIds(
  stats: AvatarFrameUnlockStats,
): Set<AvatarFrameId> {
  const unlocked = new Set<AvatarFrameId>(["none"]);
  if (stats.storyShareDays >= 2) unlocked.add("story-halo");
  if (stats.totalSupports >= 10) unlocked.add("bee-hive");
  if (stats.totalSupports >= 20) unlocked.add("comment-spark");
  if (stats.referralCount >= 3 || stats.unlockedBadgeCount >= 4) {
    unlocked.add("campus-crest");
  }
  if (stats.streakCount >= 7) unlocked.add("streak-flame");
  if (stats.totalHoney >= 5 || stats.totalSupports >= 35) {
    unlocked.add("honey-royal");
  }
  if (stats.totalSupports >= 50) unlocked.add("emerald-tree");
  if (stats.totalSupports >= 75 || stats.unlockedBadgeCount >= 7) {
    unlocked.add("grand-crown");
  }
  if (stats.totalSupports >= 100 || stats.unlockedBadgeCount >= 9) {
    unlocked.add("legend-prism");
  }
  return unlocked;
}
