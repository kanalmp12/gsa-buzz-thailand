export type AvatarFrameId =
  | "none"
  | "founding-100"
  | "throne-sovereign"
  | "squad-recruiter"
  | "story-halo"
  | "bee-hive"
  | "comment-spark"
  | "campus-crest"
  | "streak-flame"
  | "honey-royal"
  | "emerald-tree"
  | "grand-crown"
  | "legend-prism";

export type AvatarFrameTier =
  | "limited"
  | "exclusive"
  | "starter"
  | "rare"
  | "epic"
  | "legend";

export interface AvatarFrameDef {
  id: AvatarFrameId;
  tier: AvatarFrameTier;
  nameTh: string;
  nameEn: string;
  unlockTh: string;
  unlockEn: string;
  animated: boolean;
  ringClass: string;
  /** Optional tiny collector emblem rendered on md/lg/xl avatars */
  emblemText?: string;
  emblemStyle?: "obsidian-gold" | "royal-crown" | "squad-orbit";
}

export const FOUNDING_MEMBER_LIMIT = 100;
export const FOUNDING_MIN_BUZZES = 3;
export const SQUAD_RECRUITER_MIN_INVITES = 2;

export const AVATAR_FRAMES: readonly AvatarFrameDef[] = [
  {
    id: "founding-100",
    tier: "limited",
    nameTh: "รุ่นบุกเบิก 100 คนแรก",
    nameEn: "Founding 100",
    unlockTh: "สมัครใน 100 คนแรก + ช่วย Buzz จริง 3 คลิป (ปิดแจกถาวรเมื่อครบ 100 คน)",
    unlockEn: "Join among the first 100 members + 3 real Buzzes (closed forever at 100)",
    animated: true,
    ringClass: "gsa-frame-founding-100",
    emblemText: "F100",
    emblemStyle: "obsidian-gold",
  },
  {
    id: "throne-sovereign",
    tier: "exclusive",
    nameTh: "ราชันย์บัลลังก์",
    nameEn: "Throne Sovereign",
    unlockTh: "ใส่ได้เฉพาะช่วงที่มหาลัยอยู่อันดับ #1 หรือตัวเองติด Top 3 ลีคประจำสัปดาห์",
    unlockEn: "Active only while your university is #1 or you hold Top 3 Individual",
    animated: true,
    ringClass: "gsa-frame-throne-sovereign",
    emblemText: "#1",
    emblemStyle: "royal-crown",
  },
  {
    id: "squad-recruiter",
    tier: "rare",
    nameTh: "ผู้นำแก๊งรุ่น",
    nameEn: "Squad Recruiter",
    unlockTh: "ชวนเพื่อนในรุ่นเข้าสมัครผ่านลิงก์ของคุณจริงครบ 2 คน",
    unlockEn: "Bring 2 verified GSA peers via your invite link",
    animated: true,
    ringClass: "gsa-frame-squad-recruiter",
    emblemText: "2+",
    emblemStyle: "squad-orbit",
  },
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
    unlockTh: "แชร์การ์ด IG Story 1 ครั้ง",
    unlockEn: "Share an IG Story card once",
    animated: true,
    ringClass: "gsa-frame-story-halo",
  },
  {
    id: "bee-hive",
    tier: "starter",
    nameTh: "รังผึ้งทอง",
    nameEn: "Golden Hive",
    unlockTh: "ช่วยเพื่อนครบ 5 คลิป",
    unlockEn: "Support 5 peer clips",
    animated: true,
    ringClass: "gsa-frame-bee-hive",
  },
  {
    id: "comment-spark",
    tier: "rare",
    nameTh: "นักวิจารณ์ไฟแรง",
    nameEn: "Review Spark",
    unlockTh: "ช่วยเพื่อนครบ 15 คลิป",
    unlockEn: "Support 15 peer clips",
    animated: true,
    ringClass: "gsa-frame-comment-spark",
  },
  {
    id: "campus-crest",
    tier: "rare",
    nameTh: "เกียรติยศมหาลัย",
    nameEn: "Campus Crest",
    unlockTh: "ชวนเพื่อนครบ 3 คน หรือ ปลดล็อก 3 เหรียญ",
    unlockEn: "Invite 3 peers or unlock 3 badges",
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
    unlockTh: "สะสม Honey ครบ 5 หยด หรือ ช่วยเพื่อน 30 คลิป",
    unlockEn: "Earn 5 Honey or support 30 clips",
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
  return (
    AVATAR_FRAMES.find((f) => f.id === id) ??
    AVATAR_FRAMES.find((f) => f.id === "none") ??
    AVATAR_FRAMES[0]
  );
}

export interface AvatarFrameUnlockStats {
  totalSupports: number;
  streakCount: number;
  referralCount: number;
  verifiedRecruitCount?: number;
  foundingSeatNumber?: number | null;
  isThroneSovereign?: boolean;
  storyShareDays: number;
  totalHoney: number;
  unlockedBadgeCount: number;
}

export function getUnlockedAvatarFrameIds(
  stats: AvatarFrameUnlockStats,
): Set<AvatarFrameId> {
  const unlocked = new Set<AvatarFrameId>(["none"]);

  // Collector-grade Limited & Exclusive frames
  if (
    typeof stats.foundingSeatNumber === "number" &&
    stats.foundingSeatNumber >= 1 &&
    stats.foundingSeatNumber <= FOUNDING_MEMBER_LIMIT &&
    stats.totalSupports >= FOUNDING_MIN_BUZZES
  ) {
    unlocked.add("founding-100");
  }
  if (stats.isThroneSovereign) {
    unlocked.add("throne-sovereign");
  }
  if ((stats.verifiedRecruitCount ?? 0) >= SQUAD_RECRUITER_MIN_INVITES) {
    unlocked.add("squad-recruiter");
  }

  // Standard progressive frames
  if (stats.storyShareDays >= 1) unlocked.add("story-halo");
  if (stats.totalSupports >= 5) unlocked.add("bee-hive");
  if (stats.totalSupports >= 15) unlocked.add("comment-spark");
  if (
    stats.referralCount >= 3 ||
    (stats.verifiedRecruitCount ?? 0) >= 3 ||
    stats.unlockedBadgeCount >= 3
  ) {
    unlocked.add("campus-crest");
  }
  if (stats.streakCount >= 7) unlocked.add("streak-flame");
  if (stats.totalHoney >= 5 || stats.totalSupports >= 30) {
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
