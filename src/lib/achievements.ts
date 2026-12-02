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
  uniPoints: number;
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
    | "award"
    | "megaphone"
    | "swords"
    | "smile";
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
  target: number;
  unitTh: string;
  unitEn: string;
  isMetaCount?: boolean;
  evaluate: (ctx: AchievementEvalContext) => number;
}

export interface AchievementEvalContext {
  profile: UserProfile;
  wallet: WalletSummary;
  myClips: ClipItem[];
  weeklySupportCount: number;
  kudosReceivedCount?: number;
  feedbackSubmittedCount?: number;
  retroRescuedCount?: number;
  dethronedKingCount?: number;
  referralCount?: number;
  gachaBadgeIds?: string[];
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
 * 22 Fun, Competitive-Altruism Achievements for GSA Buzz Batch 2 Profiles.
 * Every unlocked badge automatically awards bonus University Buzz More points (+15 to +50 pts).
 */
export const GSA_ACHIEVEMENTS: AchievementDefinition[] = [
  // 1. First Spark
  {
    id: "first_buzz_spark",
    category: "BUZZER",
    rarity: "COMMON",
    uniPoints: 15,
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
  // 2. Daily Overclock (6+ in a single day)
  {
    id: "daily_six_overclock",
    category: "BUZZER",
    rarity: "RARE",
    uniPoints: 25,
    iconKey: "flame",
    titleTh: "เครื่องยนต์ผึ้งเทอร์โบ 6 คลิป/วัน",
    titleEn: "6-Clip Daily Overclock",
    descTh: "ช่วยดูและส่ง Buzz ให้เพื่อนครบ 6 คลิปภายในวันเดียว",
    descEn: "Complete 6 verified Buzz supports in a single day.",
    target: 6,
    unitTh: "Buzz/วัน",
    unitEn: "Daily Buzz",
    evaluate: ({ wallet }) => wallet.daily_buzz_count,
  },
  // 3. NEW: Campus Carry (15+ Buzzes in one day)
  {
    id: "campus_carry",
    category: "BUZZER",
    rarity: "EPIC",
    uniPoints: 40,
    iconKey: "flame",
    titleTh: "แบกหลังหักเพื่อมหาลัย",
    titleEn: "Campus Carry (15+/day)",
    descTh: "ปั่นช่วยดูและส่ง Buzz ให้เพื่อนทะลุ 15 คลิปภายในวันเดียวเพื่อพามหาลัยขึ้นโพเดียม",
    descEn: "Send 15+ verified Buzz supports in a single day to carry your university.",
    target: 15,
    unitTh: "Buzz/วัน",
    unitEn: "Daily Buzz",
    evaluate: ({ wallet }) => wallet.daily_buzz_count,
  },
  // 4. NEW: King Slayer (Dethrone current King of the Day)
  {
    id: "king_slayer",
    category: "LEGEND",
    rarity: "EPIC",
    uniPoints: 40,
    iconKey: "swords",
    titleTh: "โค่นราชา",
    titleEn: "King Slayer",
    descTh: "ทำยอดช่วยเพื่อนประจำวันแซงหน้า King of the Day คนก่อนและชิงบัลลังก์สำเร็จ",
    descEn: "Dethrone the current King of the Day by surpassing their daily support count.",
    target: 1,
    unitTh: "ครั้ง",
    unitEn: "Throne",
    evaluate: ({ dethronedKingCount }) => dethronedKingCount ?? 0,
  },
  // 5. NEW: Squad Recruiter (Invite 3 GSA friends via referral)
  {
    id: "squad_recruiter",
    category: "EXPLORER",
    rarity: "MYTHIC",
    uniPoints: 50,
    iconKey: "megaphone",
    titleTh: "ผู้ปลุกระดม",
    titleEn: "Squad Recruiter",
    descTh: "ชวนเพื่อน GSA หน้าใหม่มาร่วมแบกมหาลัยผ่านลิงก์ชวนเพื่อนครบ 3 คน",
    descEn: "Invite 3 new GSA friends to join and support via your referral link.",
    target: 3,
    unitTh: "เพื่อน",
    unitEn: "Friends",
    evaluate: ({ referralCount }) => referralCount ?? 0,
  },
  // 6. NEW: Retro Archaeologist (Rescue 5 Retro W1–W6 clips)
  {
    id: "retro_archaeologist",
    category: "EXPLORER",
    rarity: "RARE",
    uniPoints: 30,
    iconKey: "compass",
    titleTh: "นักขุดคลิปโบราณ",
    titleEn: "Retro Clip Archaeologist",
    descTh: "ช่วยกู้ชีพและดันคลิปย้อนหลัง W1–W6 ครบ 5 คลิป",
    descEn: "Rescue 5 past-week Retro (W1–W6) clips in the queue.",
    target: 5,
    unitTh: "คลิปย้อนหลัง",
    unitEn: "Retro",
    evaluate: ({ retroRescuedCount, wallet }) =>
      Math.max(retroRescuedCount ?? 0, wallet.backlog_submitted_this_week),
  },
  // 7. Weekly Triple Ticket Master
  {
    id: "triple_ticket_unlock",
    category: "BUZZER",
    rarity: "RARE",
    uniPoints: 25,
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
  // 8. Time Traveler (Backlog Vault Pioneer)
  {
    id: "backlog_time_traveler",
    category: "EXPLORER",
    rarity: "RARE",
    uniPoints: 20,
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
  // 9. Backlog Vault Maximalist (3/3 retro clips in a week)
  {
    id: "backlog_vault_sweeper",
    category: "EXPLORER",
    rarity: "EPIC",
    uniPoints: 35,
    iconKey: "compass",
    titleTh: "จอมขุดกรุสมบัติ 11 สัปดาห์",
    titleEn: "11-Week Vault Sweeper",
    descTh: "ใช้สิทธิ์ตั๋วย้อนหลังครบทั้ง 3 ใบในสัปดาห์เดียว",
    descEn: "Use all 3 Backlog Vault tickets in a single campaign week.",
    target: 3,
    unitTh: "ตั๋วย้อนหลัง",
    unitEn: "Backlog Tickets",
    evaluate: ({ wallet }) => wallet.backlog_submitted_this_week,
  },
  // 10. Cross-Platform Omnipresence (Multi-link clip)
  {
    id: "omni_platform_creator",
    category: "CREATOR",
    rarity: "RARE",
    uniPoints: 25,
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
        (max, c) =>
          Math.max(max, Array.isArray(c.video_links) ? c.video_links.length : 1),
        0,
      ),
  },
  // 11. Wave 2 Momentum Surfer
  {
    id: "wave_2_surfer",
    category: "CREATOR",
    rarity: "RARE",
    uniPoints: 20,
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
  // 12. Wave 3 Viral Storm
  {
    id: "wave_3_stormbringer",
    category: "CREATOR",
    rarity: "EPIC",
    uniPoints: 35,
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
  // 13. Wave 4 Hall of Buzz Immortal
  {
    id: "wave_4_immortal",
    category: "LEGEND",
    rarity: "MYTHIC",
    uniPoints: 50,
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
  // 14. Honey Alchemist (First Honey earned)
  {
    id: "honey_taster",
    category: "HONEY_MASTER",
    rarity: "COMMON",
    uniPoints: 15,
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
  // 15. VIP Pin Alchemist (5 Spendable Honey ready or burned)
  {
    id: "spotlight_alchemist",
    category: "HONEY_MASTER",
    rarity: "EPIC",
    uniPoints: 35,
    iconKey: "sparkles",
    titleTh: "นักเล่นแร่แปรธาตุ VIP Pin",
    titleEn: "VIP 10-Buzz Pin Alchemist",
    descTh: "สะสม Honey พร้อมใช้ครบ 5 แต้ม หรือเปิดใช้งาน VIP Pin การันตี 10 Buzz",
    descEn: "Accumulate 5 spendable Honey or activate a Guaranteed 10-Buzz VIP Pin.",
    target: 5,
    unitTh: "Honey",
    unitEn: "Honey",
    evaluate: ({ wallet, myClips }) => {
      const hasSpotlightClip = myClips.some(
        (clip) => Date.parse(clip.spotlight_expires_at ?? "") > Date.now(),
      );
      return hasSpotlightClip
        ? 5
        : Math.max(wallet.honey_spendable, wallet.weekly_honey_earned);
    },
  },
  // 16. Weekly Boss Contender (15+ Weekly Honey)
  {
    id: "weekly_boss_challenger",
    category: "HONEY_MASTER",
    rarity: "EPIC",
    uniPoints: 40,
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
  // 17. University War Flagbearer (150+ Weekly Buzz More)
  {
    id: "uni_flagbearer_150",
    category: "EXPLORER",
    rarity: "RARE",
    uniPoints: 25,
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
  // 18. Grand Season Titan (500+ Season Buzz More)
  {
    id: "season_grand_titan_500",
    category: "LEGEND",
    rarity: "EPIC",
    uniPoints: 40,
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
  // 19. Century Hive Centurion (50+ All-time Buzz supports)
  {
    id: "hive_centurion_50",
    category: "LEGEND",
    rarity: "MYTHIC",
    uniPoints: 50,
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
  // 20. System Architect / Bug Hunter
  {
    id: "system_bug_hunter",
    category: "EXPLORER",
    rarity: "RARE",
    uniPoints: 25,
    iconKey: "sparkles",
    titleTh: "นักล่าบัคและสถาปนิกแห่งรังผึ้ง",
    titleEn: "Hive Architect & Bug Hunter",
    descTh: "ร่วมส่งข้อเสนอแนะหรือแจ้งบัคระบบเพื่อพัฒนา GSA Buzz",
    descEn: "Submit a bug report or feature idea to help improve GSA Buzz.",
    target: 1,
    unitTh: "รายงาน",
    unitEn: "Report",
    evaluate: ({ feedbackSubmittedCount }) => feedbackSubmittedCount ?? 0,
  },
  // 21. NEW META: Accidentally Awesome (Unlock 5 achievements)
  {
    id: "accidentally_awesome",
    category: "LEGEND",
    rarity: "RARE",
    uniPoints: 25,
    iconKey: "smile",
    titleTh: "สำเร็จแบบงงๆ",
    titleEn: "Accidentally Awesome (5 Badges)",
    descTh: "ปลดล็อกเหรียญความสำเร็จครบ 5 เหรียญแบบไม่รู้ตัว",
    descEn: "Unlock 5 achievements across GSA Buzz.",
    target: 5,
    unitTh: "เหรียญ",
    unitEn: "Badges",
    isMetaCount: true,
    evaluate: () => 0,
  },
  // 22. NEW META: Achievement Collector (Unlock 10 achievements)
  {
    id: "achievement_collector",
    category: "LEGEND",
    rarity: "MYTHIC",
    uniPoints: 50,
    iconKey: "trophy",
    titleTh: "นักสะสมความสำเร็จ",
    titleEn: "Achievement Collector (10 Badges)",
    descTh: "ปลดล็อกเหรียญความสำเร็จครบ 10 เหรียญ ขึ้นแท่นตำนานสายสะสม",
    descEn: "Unlock 10 achievements to prove your mastery.",
    target: 10,
    unitTh: "เหรียญ",
    unitEn: "Badges",
    isMetaCount: true,
    evaluate: () => 0,
  },
  // 23. GACHA LEGENDARY: Golden Bee
  {
    id: "gacha_golden_bee",
    category: "LEGEND",
    rarity: "MYTHIC",
    uniPoints: 40,
    iconKey: "crown",
    titleTh: "ผึ้งทองคำ (กาชาพิเศษ)",
    titleEn: "Golden Bee (Gacha Exclusive)",
    descTh: "สุ่มได้ตราตำนานผึ้งทองคำจากกาชารังผึ้ง ปักหมุดโชว์ได้ทุกหน้า",
    descEn: "Pulled the rare Golden Bee flex badge from Honey Gacha.",
    target: 1,
    unitTh: "ครั้ง",
    unitEn: "Pull",
    evaluate: ({ gachaBadgeIds }) =>
      gachaBadgeIds?.includes("gacha_golden_bee") ? 1 : 0,
  },
  // 24. GACHA LEGENDARY: God of Luck
  {
    id: "gacha_luck_god",
    category: "LEGEND",
    rarity: "MYTHIC",
    uniPoints: 40,
    iconKey: "sparkles",
    titleTh: "เทพเจ้าแห่งดวง (กาชาพิเศษ)",
    titleEn: "God of Luck (Gacha Exclusive)",
    descTh: "สุ่มได้ตราตำนานเทพเจ้าแห่งดวงจากกาชารังผึ้ง ปักหมุดโชว์ได้ทุกหน้า",
    descEn: "Pulled the rare God of Luck flex badge from Honey Gacha.",
    target: 1,
    unitTh: "ครั้ง",
    unitEn: "Pull",
    evaluate: ({ gachaBadgeIds }) =>
      gachaBadgeIds?.includes("gacha_luck_god") ? 1 : 0,
  },
];

export function evaluateUserAchievements(
  ctx: AchievementEvalContext,
): EvaluatedAchievement[] {
  // Pass 1: evaluate all non-meta achievements
  const baseResults = GSA_ACHIEVEMENTS.map((def) => {
    const raw = def.isMetaCount ? 0 : Math.max(0, def.evaluate(ctx));
    const unlocked = !def.isMetaCount && raw >= def.target;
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

  const nonMetaUnlockedCount = baseResults.filter(
    (item) => !item.isMetaCount && item.unlocked,
  ).length;

  // Pass 2: evaluate meta-count achievements ("สำเร็จแบบงงๆ" 5, "นักสะสมความสำเร็จ" 10)
  return baseResults.map((item) => {
    if (!item.isMetaCount) return item;
    const raw = nonMetaUnlockedCount;
    const unlocked = raw >= item.target;
    const progress = Math.min(raw, item.target);
    const progressPct = Math.min(
      100,
      Math.round((progress / Math.max(1, item.target)) * 100),
    );
    return {
      ...item,
      progress,
      unlocked,
      progressPct,
    };
  });
}

export function getAchievementById(id: string): AchievementDefinition | undefined {
  return GSA_ACHIEVEMENTS.find((a) => a.id === id);
}

/**
 * Computes top showcase badges for another ambassador from their public stats
 * (used on Leaderboard rows, Ambassador Directory cards, and Profile Modals).
 */
export function computePublicShowcaseBadges(stats: {
  totalSupports: number;
  weeklyPoints?: number;
  weeklyHoney?: number;
}): AchievementDefinition[] {
  const earned: AchievementDefinition[] = [];
  if (stats.totalSupports >= 50) {
    const b = getAchievementById("hive_centurion_50");
    if (b) earned.push(b);
  }
  if ((stats.weeklyPoints ?? 0) >= 500) {
    const b = getAchievementById("season_grand_titan_500");
    if (b) earned.push(b);
  } else if ((stats.weeklyPoints ?? 0) >= 150) {
    const b = getAchievementById("uni_flagbearer_150");
    if (b) earned.push(b);
  }
  if ((stats.weeklyHoney ?? 0) >= 1) {
    const b = getAchievementById("honey_taster");
    if (b) earned.push(b);
  }
  if (stats.totalSupports >= 6) {
    const b = getAchievementById("triple_ticket_unlock");
    if (b) earned.push(b);
  }
  if (stats.totalSupports >= 1) {
    const b = getAchievementById("first_buzz_spark");
    if (b) earned.push(b);
  }
  return earned.slice(0, 3);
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
