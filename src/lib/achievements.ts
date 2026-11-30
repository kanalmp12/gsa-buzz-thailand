import {
  BUZZER_MILESTONES,
  TOTAL_CAMPAIGN_WEEKS,
  type AchievementCategory,
  type AchievementRarity,
  type BuzzerHiveStatus,
  type ClipItem,
  type UserProfile,
  type WalletSummary,
} from "@/types/buzz";

export interface AchievementDefinition {
  id: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  iconKey:
    | "zap"
    | "honey"
    | "crown"
    | "globe"
    | "archive"
    | "sparkles"
    | "trophy"
    | "shield"
    | "flame"
    | "radio"
    | "compass"
    | "award";
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
  target: number;
  unitTh: string;
  unitEn: string;
  evaluate: (ctx: AchievementEvalContext) => number;
}

export interface AchievementEvalContext {
  profile: UserProfile;
  wallet: WalletSummary;
  myClips: ClipItem[];
  weeklySupportCount: number;
  kudosReceivedCount?: number;
  feedbackSubmittedCount?: number;
}

export interface EvaluatedAchievement extends AchievementDefinition {
  progress: number;
  unlocked: boolean;
  progressPct: number;
}

export function computeBuzzerHiveStatus(
  totalBuzzes: number,
  currentWeek: number,
): BuzzerHiveStatus {
  const safeTotal = Math.max(0, Math.floor(totalBuzzes));
  const nextMilestone =
    BUZZER_MILESTONES.find((m) => m > safeTotal) ??
    BUZZER_MILESTONES[BUZZER_MILESTONES.length - 1];

  const prevMilestone =
    [...BUZZER_MILESTONES].reverse().find((m) => m <= safeTotal) ?? 0;

  const span = Math.max(1, nextMilestone - prevMilestone);
  const progressInTier = Math.max(0, safeTotal - prevMilestone);
  const progressPct =
    safeTotal >= BUZZER_MILESTONES[BUZZER_MILESTONES.length - 1]
      ? 100
      : Math.min(100, Math.round((progressInTier / span) * 100));

  const milestonesReached = BUZZER_MILESTONES.filter((m) => safeTotal >= m);

  return {
    total_buzzes: safeTotal,
    current_milestone: prevMilestone,
    next_milestone: nextMilestone,
    progress_pct: progressPct,
    milestones_reached: milestonesReached,
    current_campaign_week: currentWeek,
    total_campaign_weeks: TOTAL_CAMPAIGN_WEEKS,
  };
}

/**
 * 16 Creative, Rare & Exciting Achievements for GSA Buzz Batch 2 Profiles
 */
export const GSA_ACHIEVEMENTS: AchievementDefinition[] = [
  // 1. First Spark
  {
    id: "first_buzz_spark",
    category: "BUZZER",
    rarity: "COMMON",
    iconKey: "zap",
    titleTh: "ผึ้งงานออกบินครั้งแรก",
    titleEn: "First Flight Worker Bee",
    descTh: "ดูคลิปเพื่อนครบ 25 วินาทีและส่ง Buzz ครั้งแรกสำเร็จ",
    descEn: "Complete your very first 25-second watch and Buzz support.",
    target: 1,
    unitTh: "ครั้ง",
    unitEn: "Buzz",
    evaluate: ({ profile, weeklySupportCount }) =>
      Math.max(profile.total_supports_all_time ?? 0, weeklySupportCount),
  },
  // 2. Daily Overclock (6/6 in a single day)
  {
    id: "daily_six_overclock",
    category: "BUZZER",
    rarity: "RARE",
    iconKey: "flame",
    titleTh: "เครื่องยนต์ผึ้งเทอร์โบ 6/6",
    titleEn: "6/6 Daily Hive Overclock",
    descTh: "เก็บโควตาช่วยเพื่อนครบเพดานสูงสุด 6 Buzz ภายในวันเดียว",
    descEn: "Hit the maximum daily cap of 6 Buzz supports in a single day.",
    target: 6,
    unitTh: "Buzz/วัน",
    unitEn: "Daily Buzz",
    evaluate: ({ wallet }) => wallet.daily_buzz_count,
  },
  // 3. Weekly Triple Ticket Master
  {
    id: "triple_ticket_unlock",
    category: "BUZZER",
    rarity: "RARE",
    iconKey: "shield",
    titleTh: "ผู้ไขกุญแจตั๋วทองครบ 3 ใบ",
    titleEn: "Triple Ticket Keymaster",
    descTh: "สะสมครบ 6 Buzz ในสัปดาห์เดียวเพื่อปลดล็อกตั๋วภารกิจครบทั้ง 3 ใบ",
    descEn: "Earn 6 weekly Buzzes to unlock all 3 current-week mission tickets.",
    target: 6,
    unitTh: "Buzz/สัปดาห์",
    unitEn: "Weekly Buzz",
    evaluate: ({ weeklySupportCount }) => weeklySupportCount,
  },
  // 4. Time Traveler (Backlog Vault Pioneer)
  {
    id: "backlog_time_traveler",
    category: "EXPLORER",
    rarity: "RARE",
    iconKey: "archive",
    titleTh: "นักเดินทางข้ามเวลาคลังย้อนหลัง",
    titleEn: "Backlog Vault Time-Traveler",
    descTh: "ส่งคลิปภารกิจย้อนหลัง (Backlog Vault) เพื่อรับป้ายโบนัส 1.5x Buzz More",
    descEn: "Submit a past-week clip into the Backlog Vault with 1.5x Retro Bonus.",
    target: 1,
    unitTh: "คลิปย้อนหลัง",
    unitEn: "Retro Clip",
    evaluate: ({ myClips, wallet }) => {
      const retroCount = myClips.filter(
        (c) =>
          typeof c.mission_week === "number" &&
          c.mission_week < wallet.current_campaign_week,
      ).length;
      return Math.max(retroCount, wallet.backlog_submitted_this_week);
    },
  },
  // 5. Backlog Vault Maximalist (3/3 retro clips in a week)
  {
    id: "backlog_vault_sweeper",
    category: "EXPLORER",
    rarity: "EPIC",
    iconKey: "compass",
    titleTh: "จอมขุดกรุสมบัติ 11 สัปดาห์",
    titleEn: "11-Week Vault Archaeologist",
    descTh: "ใช้สิทธิ์ตั๋วย้อนหลังครบทั้ง 3 ใบในสัปดาห์เดียว",
    descEn: "Use all 3 Backlog Vault tickets in a single campaign week.",
    target: 3,
    unitTh: "ตั๋วย้อนหลัง",
    unitEn: "Backlog Tickets",
    evaluate: ({ wallet }) => wallet.backlog_submitted_this_week,
  },
  // 6. Cross-Platform Omnipresence (Multi-link clip)
  {
    id: "omni_platform_creator",
    category: "CREATOR",
    rarity: "RARE",
    iconKey: "globe",
    titleTh: "ผู้ครองจักรวาล 3 แพลตฟอร์ม",
    titleEn: "Tri-Platform Omnipresence",
    descTh: "แนบลิงก์คลิปภารกิจเดียวครบทั้ง TikTok, Reels และ Shorts (3 ลิงก์ขึ้นไป)",
    descEn: "Attach 3 or more platform mirror links to a single mission clip.",
    target: 3,
    unitTh: "แพลตฟอร์ม/คลิป",
    unitEn: "Platforms",
    evaluate: ({ myClips }) =>
      myClips.reduce(
        (max, c) => Math.max(max, Array.isArray(c.video_links) ? c.video_links.length : 1),
        0,
      ),
  },
  // 7. Wave 2 Momentum Surfer
  {
    id: "wave_2_surfer",
    category: "CREATOR",
    rarity: "RARE",
    iconKey: "radio",
    titleTh: "นักโต้คลื่นติดเครื่อง (Wave 2)",
    titleEn: "Wave 2 Momentum Surfer",
    descTh: "มีคลิปภารกิจที่ทะลุคลื่นช่วยชีวิต (ครบ 5 Buzz ขึ้นไป) เข้าสู่ Wave 2",
    descEn: "Push one of your mission clips past Wave 1 into Wave 2 (5+ Buzz).",
    target: 5,
    unitTh: "Buzz ในคลิป",
    unitEn: "Clip Buzz",
    evaluate: ({ myClips }) =>
      myClips.reduce((max, c) => Math.max(max, c.buzz_count ?? 0), 0),
  },
  // 8. Wave 3 Viral Storm
  {
    id: "wave_3_stormbringer",
    category: "CREATOR",
    rarity: "EPIC",
    iconKey: "flame",
    titleTh: "พายุไวรัลข้ามสถาบัน (Wave 3)",
    titleEn: "Wave 3 Viral Stormbringer",
    descTh: "มีคลิปภารกิจที่ได้รับพลังซัพพอร์ตทะลุ 15 Buzz เข้าสู่คลื่นไวรัล Wave 3",
    descEn: "Reach 15+ Buzz on a single clip to enter Wave 3 Viral Surge.",
    target: 15,
    unitTh: "Buzz ในคลิป",
    unitEn: "Clip Buzz",
    evaluate: ({ myClips }) =>
      myClips.reduce((max, c) => Math.max(max, c.buzz_count ?? 0), 0),
  },
  // 9. Wave 4 Hall of Buzz Immortal
  {
    id: "wave_4_immortal",
    category: "LEGEND",
    rarity: "MYTHIC",
    iconKey: "crown",
    titleTh: "ตำนานอมตะแห่ง Hall of Buzz (30+)",
    titleEn: "Hall of Buzz Immortal (Wave 4)",
    descTh: "มีคลิปภารกิจทะลุ 30 Buzz ขึ้นแท่นระดับสูงสุด Wave 4 Hall of Buzz",
    descEn: "Achieve 30+ Buzz on a single clip to enter the mythic Wave 4 Hall of Buzz.",
    target: 30,
    unitTh: "Buzz ในคลิป",
    unitEn: "Clip Buzz",
    evaluate: ({ myClips }) =>
      myClips.reduce((max, c) => Math.max(max, c.buzz_count ?? 0), 0),
  },
  // 10. Honey Alchemist (First Honey earned)
  {
    id: "honey_taster",
    category: "HONEY_MASTER",
    rarity: "COMMON",
    iconKey: "honey",
    titleTh: "นักชิมน้ำผึ้งหยดแรก",
    titleEn: "First Drop of Golden Honey",
    descTh: "เขียนคอมเมนต์โดนใจเจ้าของคลิปจนได้รับมอบ Honey ครั้งแรก",
    descEn: "Receive your first creator-verified Honey reward from a thoughtful comment.",
    target: 1,
    unitTh: "Honey",
    unitEn: "Honey",
    evaluate: ({ wallet }) =>
      Math.max(wallet.weekly_honey_earned, wallet.honey_spendable),
  },
  // 11. Spotlight Alchemist (5 Spendable Honey ready or burned)
  {
    id: "spotlight_alchemist",
    category: "HONEY_MASTER",
    rarity: "EPIC",
    iconKey: "sparkles",
    titleTh: "นักเล่นแร่แปรธาตุลำแสง Spotlight",
    titleEn: "15-Minute Spotlight Alchemist",
    descTh: "สะสม Honey พร้อมใช้ครบ 5 แต้ม หรือเปิดใช้งาน Spotlight ปักหมุดคลิป 15 นาที",
    descEn: "Accumulate 5 spendable Honey or activate a 15-Minute Spotlight pin.",
    target: 5,
    unitTh: "Honey",
    unitEn: "Honey",
    evaluate: ({ wallet, myClips }) => {
      const hasSpotlightClip = myClips.some((c) => Boolean(c.spotlight_expires_at));
      return hasSpotlightClip
        ? 5
        : Math.max(wallet.honey_spendable, wallet.weekly_honey_earned);
    },
  },
  // 12. Weekly Boss Contender (15+ Weekly Honey)
  {
    id: "weekly_boss_challenger",
    category: "HONEY_MASTER",
    rarity: "EPIC",
    iconKey: "trophy",
    titleTh: "ผู้ท้าชิงบัลลังก์ Weekly Boss",
    titleEn: "Weekly Boss Throne Challenger",
    descTh: "ทำคะแนนความช่วยเหลือคุณภาพสูงจนได้รับ 15 Honey ขึ้นไปภายในสัปดาห์เดียว",
    descEn: "Earn 15+ creator-verified Honey within a single campaign week.",
    target: 15,
    unitTh: "Honey/สัปดาห์",
    unitEn: "Weekly Honey",
    evaluate: ({ wallet }) => wallet.weekly_honey_earned,
  },
  // 13. University War Flagbearer (150+ Weekly Buzz More)
  {
    id: "uni_flagbearer_150",
    category: "EXPLORER",
    rarity: "RARE",
    iconKey: "award",
    titleTh: "ผู้ถือธงนำทัพมหาวิทยาลัย",
    titleEn: "University War Flagbearer",
    descTh: "ปั๊มแต้ม Buzz More ให้มหาวิทยาลัยครบ 150 คะแนนภายในสัปดาห์เดียว",
    descEn: "Contribute 150+ Buzz More points to your university in a single week.",
    target: 150,
    unitTh: "แต้มสัปดาห์นี้",
    unitEn: "Weekly Pts",
    evaluate: ({ wallet }) => wallet.weekly_buzz_more,
  },
  // 14. Grand Season Titan (500+ Season Buzz More)
  {
    id: "season_grand_titan_500",
    category: "LEGEND",
    rarity: "EPIC",
    iconKey: "trophy",
    titleTh: "ขุนพลศึกชิงแชมป์ 11 สัปดาห์ (500 pts)",
    titleEn: "11-Week Season Titan (500 pts)",
    descTh: "สะสมคะแนน Season Buzz More รวมทะลุ 500 คะแนนให้สถาบัน",
    descEn: "Accumulate 500+ cumulative Season Buzz More points for your university.",
    target: 500,
    unitTh: "แต้มรวมซีซัน",
    unitEn: "Season Pts",
    evaluate: ({ wallet }) => wallet.season_buzz_more,
  },
  // 15. Century Hive Centurion (50+ All-time Buzz supports)
  {
    id: "hive_centurion_50",
    category: "LEGEND",
    rarity: "MYTHIC",
    iconKey: "crown",
    titleTh: "พญาผึ้งผู้พิทักษ์ 50 คลิป",
    titleEn: "Guardian of 50 Hive Missions",
    descTh: "ยืนหยัดช่วยดูและคอมเมนต์คลิปเพื่อนสะสมครบ 50 ครั้งตลอดแคมเปญ",
    descEn: "Complete 50 verified 25-second peer supports across the campaign.",
    target: 50,
    unitTh: "Buzz สะสม",
    unitEn: "Total Buzz",
    evaluate: ({ profile, weeklySupportCount }) =>
      Math.max(profile.total_supports_all_time ?? 0, weeklySupportCount),
  },
  // 16. System Architect / Bug Hunter
  {
    id: "system_bug_hunter",
    category: "EXPLORER",
    rarity: "EPIC",
    iconKey: "sparkles",
    titleTh: "นักล่าบัคและสถาปนิกแห่งรังผึ้ง",
    titleEn: "Hive Architect & Bug Hunter",
    descTh: "ร่วมส่งข้อเสนอแนะหรือแจ้งบัคระบบเพื่อพัฒนา GSA Buzz และลุ้นรับแต้มพิเศษจากแอดมิน",
    descEn: "Submit a bug report or feature idea to help improve GSA Buzz.",
    target: 1,
    unitTh: "รายงาน",
    unitEn: "Report",
    evaluate: ({ feedbackSubmittedCount }) => feedbackSubmittedCount ?? 0,
  },
];

export function evaluateUserAchievements(
  ctx: AchievementEvalContext,
): EvaluatedAchievement[] {
  return GSA_ACHIEVEMENTS.map((def) => {
    const raw = Math.max(0, def.evaluate(ctx));
    const unlocked = raw >= def.target;
    const progress = Math.min(raw, def.target);
    const progressPct = Math.min(
      100,
      Math.round((progress / Math.max(1, def.target)) * 100),
    );
    return {
      ...def,
      progress,
      unlocked,
      progressPct,
    };
  });
}

export function getRarityBadgeStyle(rarity: AchievementRarity): {
  labelTh: string;
  labelEn: string;
  bg: string;
  text: string;
  border: string;
} {
  switch (rarity) {
    case "COMMON":
      return {
        labelTh: "ทั่วไป",
        labelEn: "Common",
        bg: "bg-[#F1F5F9]",
        text: "text-[#475569]",
        border: "border-[#E2E8F0]",
      };
    case "RARE":
      return {
        labelTh: "หายาก",
        labelEn: "Rare",
        bg: "bg-[#E8F0FE]",
        text: "text-[#174EA6]",
        border: "border-[#1A73E8]/30",
      };
    case "EPIC":
      return {
        labelTh: "ระดับสูง",
        labelEn: "Epic",
        bg: "bg-[#FEF7E0]",
        text: "text-[#9A4A00]",
        border: "border-[#FBBC04]/50",
      };
    case "MYTHIC":
      return {
        labelTh: "ตำนานลับ",
        labelEn: "Mythic",
        bg: "bg-[#0F172A]",
        text: "text-[#FBBC04]",
        border: "border-[#FBBC04]",
      };
  }
}
