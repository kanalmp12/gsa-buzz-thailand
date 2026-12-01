export type AvatarFrameId =
  | "none"
  | "story-halo"
  | "bee-hive"
  | "campus-crest"
  | "streak-flame"
  | "grand-crown";

export interface AvatarFrameDef {
  id: AvatarFrameId;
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
    nameTh: "มาตรฐาน",
    nameEn: "Classic Clean",
    unlockTh: "พร้อมใช้งานทันที",
    unlockEn: "Default frame",
    animated: false,
    ringClass: "",
  },
  {
    id: "story-halo",
    nameTh: "วงแหวนแสงสตอรี่",
    nameEn: "Story Halo",
    unlockTh: "แชร์การ์ด IG Story 1 ครั้ง",
    unlockEn: "Share an IG Story card once",
    animated: true,
    ringClass: "gsa-frame-story-halo",
  },
  {
    id: "bee-hive",
    nameTh: "รังผึ้งทองเคลื่อนไหว",
    nameEn: "Golden Hive",
    unlockTh: "ช่วยเพื่อนครบ 5 คลิป",
    unlockEn: "Support 5 peer clips",
    animated: true,
    ringClass: "gsa-frame-bee-hive",
  },
  {
    id: "campus-crest",
    nameTh: "เกียรติยศมหาลัย",
    nameEn: "Campus Crest",
    unlockTh: "ชวนเพื่อน 1 ครั้ง หรือ ปลดล็อก 2 เหรียญ",
    unlockEn: "Invite 1 peer or unlock 2 badges",
    animated: true,
    ringClass: "gsa-frame-campus-crest",
  },
  {
    id: "streak-flame",
    nameTh: "เปลวไฟแอมบาสเดอร์",
    nameEn: "Streak Ember",
    unlockTh: "เช็กอินต่อเนื่อง 3 วัน หรือ ช่วยเพื่อน 10 คลิป",
    unlockEn: "3-day streak or 10 clips supported",
    animated: true,
    ringClass: "gsa-frame-streak-flame",
  },
  {
    id: "grand-crown",
    nameTh: "มงกุฎแชมป์ GSA",
    nameEn: "Grand Crown",
    unlockTh: "ช่วยเพื่อนครบ 15 คลิป หรือ ปลดล็อก 4 เหรียญ",
    unlockEn: "15 clips supported or 4 badges unlocked",
    animated: true,
    ringClass: "gsa-frame-grand-crown",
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

export function getAvatarFrameDef(id: AvatarFrameId | null | undefined): AvatarFrameDef {
  return AVATAR_FRAMES.find((f) => f.id === id) ?? AVATAR_FRAMES[0];
}

export interface AvatarFrameUnlockStats {
  totalSupports: number;
  streakCount: number;
  referralCount: number;
  storyShared: boolean;
  unlockedBadgeCount: number;
}

export function getUnlockedAvatarFrameIds(
  stats: AvatarFrameUnlockStats,
): Set<AvatarFrameId> {
  const unlocked = new Set<AvatarFrameId>(["none"]);
  if (stats.storyShared) unlocked.add("story-halo");
  if (stats.totalSupports >= 5) unlocked.add("bee-hive");
  if (stats.referralCount >= 1 || stats.unlockedBadgeCount >= 2) {
    unlocked.add("campus-crest");
  }
  if (stats.streakCount >= 3 || stats.totalSupports >= 10) {
    unlocked.add("streak-flame");
  }
  if (stats.totalSupports >= 15 || stats.unlockedBadgeCount >= 4) {
    unlocked.add("grand-crown");
  }
  return unlocked;
}
