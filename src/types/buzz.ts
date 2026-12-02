export type PlatformType = "TIKTOK" | "REELS" | "SHORTS" | "OTHER";

export type SocialPlatform =
  | "tiktok"
  | "instagram"
  | "youtube"
  | "facebook"
  | "x"
  | "linkedin"
  | "other";

export type SupportSource = "QUEUE" | "DIRECTORY";

export type HoneyRewardType =
  | "NONE"
  | "BEST_FEEDBACK"
  | "HELPFUL_TIP"
  | "THANK_YOU";

export type HoneyRewardTier = "BEST_FEEDBACK" | "HELPFUL_TIP";

export type WaveNumber = 1 | 2 | 3 | 4;

export type MemberRole = "gsa" | "supporter" | "pending";

export interface SocialLinkItem {
  platform: SocialPlatform;
  handle: string;
  url: string;
}

export interface ClipVideoLink {
  platform: PlatformType;
  url: string;
  normalized_url?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  gsa_id: string | null;
  member_role?: MemberRole;
  nickname: string | null;
  university: string | null;
  social_handle: string | null;
  social_links: SocialLinkItem[];
  cheered_today_uids?: string[];
  avatar_url: string | null;
  equipped_frame?: string | null;
  avatar_frame?: string | null;
  total_supports_all_time: number;
  daily_streak_count?: number;
  last_check_in_date?: string | null;
  founding_seat_number?: number | null;
  verified_recruit_count?: number;
  is_throne_sovereign?: boolean;
  story_share_days?: string[];
  unlocked_badge_count?: number;
  pinned_badge_ids?: string[];
  claimed_achievement_ids?: string[];
  daily_quest_claim_date?: string | null;
  gacha_honey_spent?: number;
  referred_by?: string | null;
  daily_buzz_count?: number;
  last_buzz_date?: string | null;
  weekly_buzz_earned?: number;
  weekly_honey_earned?: number;
  honey_spendable?: number;
  weekly_buzz_more?: number;
  season_buzz_more?: number;
  territory_power_poured?: number;
  created_at: string;
  updated_at: string;
}

export interface WalletSummary {
  week_id: string;
  bangkok_date: string;
  current_campaign_week: number;
  daily_buzz_count: number;
  daily_buzz_limit: number;
  weekly_buzz_earned: number;
  weekly_honey_earned: number;
  honey_spendable: number;
  same_uni_honey_this_week: number;
  weekly_buzz_more: number;
  season_buzz_more: number;
  backlog_submitted_this_week: number;
  backlog_limit: number;
  backlog_unlocked_tickets?: number;
  backlog_unlocked: boolean;
}

export interface ClipItem {
  clip_id: string;
  creator_uid: string;
  creator_name: string;
  creator_gsa_id: string;
  creator_university: string;
  creator_avatar_url?: string | null;
  creator_frame?: string | null;
  week_id: string;
  mission_week?: number;
  submitted_week?: number;
  is_retro?: boolean;
  is_retro_bonus?: boolean;
  mission_number: 1 | 2 | 3;
  platform: PlatformType;
  video_url: string;
  normalized_url: string;
  video_links: ClipVideoLink[];
  buzz_count: number;
  help_prompt?: string;
  best_feedback_remaining?: number;
  helpful_tip_remaining?: number;
  spotlight_expires_at?: string | null;
  created_at: string;
  is_shadow_boost?: boolean;
  shadow_claim_slug?: string;
  shadow_target_handle?: string;
  shadow_target_name?: string;
  shadow_target_gsa_id?: string | null;
  shadow_nominator_uid?: string;
  shadow_nominator_name?: string;
}

export interface WaveClipItem extends ClipItem {
  wave_number: WaveNumber;
  is_supported_by_me: boolean;
  is_own_clip: boolean;
}

export interface SpotlightClipItem extends ClipItem {
  reward_vip_remaining?: number | null;
  is_supported_by_me: boolean;
  is_own_clip: boolean;
}

export interface DirectoryClipItem extends ClipItem {
  is_supported_by_me: boolean;
}

export interface SupportKudosItem {
  creator_read_at?: string | null;
  support_id: string;
  clip_id: string;
  supporter_uid: string;
  supporter_name: string;
  supporter_gsa_id: string;
  supporter_university?: string | null;
  supporter_avatar_url?: string | null;
  supporter_frame?: string | null;
  creator_uid: string;
  week_id: string;
  kudos_message: string;
  source?: SupportSource;
  watch_duration_sec?: number;
  reward_type?: HoneyRewardType;
  honey_awarded?: number;
  buzz_more_base?: number;
  buzz_more_bonus?: number;
  is_retro_support?: boolean;
  is_flagged_fake?: boolean;
  rewarded_at?: string | null;
  created_at: string;
  mission_number?: 1 | 2 | 3;
  mission_week?: number;
  platform?: PlatformType;
  video_url?: string;
  help_prompt?: string;
  best_feedback_remaining?: number;
  helpful_tip_remaining?: number;
}

export interface ReceivedCheerItem {
  id: string;
  sender_uid: string;
  sender_name: string;
  sender_gsa_id: string;
  sender_university: string;
  sender_avatar_url: string | null;
  sender_frame?: string | null;
  bangkok_date: string;
  points_awarded: number;
}

export interface LeaderboardEntry {
  rank: number;
  uid: string;
  gsa_id: string;
  nickname: string;
  university: string;
  social_handle: string | null;
  social_links: SocialLinkItem[];
  avatar_url: string | null;
  avatar_frame?: string | null;
  founding_seat_number?: number | null;
  pinned_badge_ids?: string[];
  weekly_honey_earned: number;
  weekly_buzz_more: number;
  weekly_support_count: number;
  streak_count?: number;
  is_self: boolean;
}

export interface UniversityContributorAvatar {
  uid: string;
  nickname: string;
  avatar_url: string | null;
  avatar_frame?: string | null;
  founding_seat_number?: number | null;
}

export interface UniversityRankingEntry {
  rank: number;
  university: string;
  abbr_en?: string;
  territory_id?: string;
  weekly_buzz_more: number;
  campus_power_score?: number;
  avg_points_per_member?: number;
  total_honey: number;
  contributor_count: number;
  gsa_count?: number;
  supporter_count?: number;
  gsa_power?: number;
  supporter_power?: number;
  top_contributor_avatars?: UniversityContributorAvatar[];
  is_my_university: boolean;
}

export interface TerritoryContender {
  abbrEn: string;
  abbrTh: string;
  university: string;
  totalPower: number;
  gsaPower: number;
  supporterPower: number;
  pouredPower?: number;
  effectivePressure?: number;
  isInvader?: boolean;
  fromTerritoryId?: string | null;
  hopDistance?: number;
  gsaCount: number;
  supporterCount: number;
  colorHex: string;
}

export interface TerritoryContributor {
  uid: string;
  nickname: string;
  gsaId: string;
  isSupporter: boolean;
  university: string;
  abbrEn: string;
  colorHex: string;
  avatarUrl: string | null;
  avatarFrame?: string | null;
  points: number;
  supportCount: number;
  pouredPower: number;
}

export interface TerritoryHotspot {
  territoryId: string;
  nameTh: string;
  nameEn: string;
  status: "contested" | "overrun";
  defenderAbbr: string;
  defenderColorHex: string;
  invaderAbbr: string;
  invaderColorHex: string;
  invaderSharePct: number;
  gapToFlip: number;
}

export interface TerritoryNodeSnapshot {
  id: string;
  kind: "province" | "outpost";
  nameTh: string;
  nameEn: string;
  region: string;
  status: "home" | "contested" | "overrun" | "influence" | "unclaimed";
  owner: TerritoryContender | null;
  homeOwner?: TerritoryContender | null;
  runnerUp: TerritoryContender | null;
  dominantShare: number;
  challengerShare: number;
  blendedColorHex: string;
  invaderFromId?: string | null;
  gapToFlip: number;
  contenders: TerritoryContender[];
  topContributors: TerritoryContributor[];
  totalContributorsCount: number;
  totalPower: number;
  gsaCount: number;
  supporterCount: number;
  influencedFromId?: string | null;
}

export interface TerritoryMapSnapshot {
  provinces: TerritoryNodeSnapshot[];
  outposts: TerritoryNodeSnapshot[];
  claimedProvincesCount: number;
  influencedProvincesCount: number;
  contestedProvincesCount: number;
  overrunProvincesCount: number;
  activeOutpostsCount: number;
  totalSupportersCount: number;
  totalGsaCount: number;
  hotspots: TerritoryHotspot[];
}

export interface HallOfFameEntry {
  week_number: number;
  boss_user_id: string | null;
  boss_nickname: string;
  boss_gsa_id: string;
  boss_university: string;
  boss_avatar_url: string | null;
  boss_honey_earned: number;
  top_university: string;
  top_university_buzz_more: number;
  finalized_at: string;
}

export interface SeasonGrandRankingEntry {
  rank: number;
  university: string;
  total_points: number;
  member_count: number;
  avg_points_per_member: number;
  gsa_count?: number;
  supporter_count?: number;
  is_my_university: boolean;
}

export type LeaderboardOverrideTargetType = "UNIVERSITY" | "USER";
export type LeaderboardOverrideScope = "WEEKLY" | "SEASON" | "BOTH";
export type LeaderboardOverrideMode = "SET" | "DELTA";

export interface LeaderboardOverrideItem {
  id: string;
  target_type: LeaderboardOverrideTargetType;
  target_key: string;
  display_label: string;
  scope: LeaderboardOverrideScope;
  mode: LeaderboardOverrideMode;
  points_value: number;
  honey_value: number | null;
  note: string;
  updated_by: string;
  updated_at: string;
}

export interface ThreeTierLeaderboards {
  currentCampaignWeek: number;
  weekId: string;
  lastUpdatedAt?: string | null;
  activeOverridesCount?: number;
  liveWeeklyArena: {
    topBosses: LeaderboardEntry[];
    topUniversities: UniversityRankingEntry[];
    recentBossDeltas?: Record<string, number>;
    recentUniDeltas?: Record<string, number>;
  };
  weeklyHallOfFame: HallOfFameEntry[];
  seasonGrandRanking: SeasonGrandRankingEntry[];
  recentSeasonDeltas?: Record<string, number>;
  territoryMap?: TerritoryMapSnapshot;
}

export interface DirectoryMember {
  uid: string;
  gsa_id: string;
  nickname: string;
  university: string;
  social_handle: string | null;
  social_links: SocialLinkItem[];
  avatar_url: string | null;
  avatar_frame?: string | null;
  founding_seat_number?: number | null;
  pinned_badge_ids?: string[];
  streak_count?: number;
  total_supports_all_time: number;
}

export interface UserPrestigeSummary {
  foundingSeatNumber: number | null;
  totalMemberCount: number;
  verifiedRecruitCount: number;
  isThroneSovereign: boolean;
  myUniversityRank: number | null;
  myBossRank: number | null;
  treeFertilizerPoured?: number;
  pinnedBadgeIds?: string[];
  claimedAchievementIds?: string[];
  streakCount?: number;
  lastCheckInDate?: string | null;
  gachaHoneySpent?: number;
  storyShareDays?: string[];
  dailyQuestClaimDate?: string | null;
  serverBonusPoints?: number;
}

export interface LandingActiveAvatar {
  uid: string;
  nickname: string;
  avatar_url: string | null;
  avatar_frame?: string | null;
}

export interface LandingUniversityRollCallItem {
  university: string;
  member_count: number;
}

export interface LandingStats {
  week_id: string;
  total_buzzes: number;
  total_clips: number;
  ambassador_count: number;
  active_avatars?: LandingActiveAvatar[];
  university_roll_call?: LandingUniversityRollCallItem[];
}

export type TicketState = "used" | "unlocked" | "locked";

export interface TicketSlotStatus {
  missionNumber: 1 | 2 | 3;
  requiredSupports: number;
  state: TicketState;
  clip: ClipItem | null;
}

export interface TicketSummary {
  weekId: string;
  weeklySupportCount: number;
  unlockedCount: number;
  submittedCount: number;
  remainingUnlockedCount: number;
  nextUnlockSupportsNeeded: number;
  slots: [TicketSlotStatus, TicketSlotStatus, TicketSlotStatus];
}

export interface ConfirmBuzzResult {
  clip_id: string;
  buzz_count: number;
  weekly_support_count: number;
  unlocked_tickets: number;
  daily_buzz_count: number;
  daily_buzz_limit: number;
  buzz_more_awarded: number;
  is_retro_bonus: boolean;
  weekly_buzz_more: number;
  season_buzz_more: number;
}

export interface AwardHoneyResult {
  status: "AWARDED" | "CONVERTED_THANK_YOU";
  support_id: string;
  clip_id: string;
  reward_type: HoneyRewardType;
  honey_awarded: number;
  buzz_more_bonus: number;
  best_feedback_remaining: number;
  helpful_tip_remaining: number;
}

export interface ActivateSpotlightResult {
  clip_id: string;
  spotlight_expires_at: string;
  honey_spendable: number;
}

export interface ActionResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

export const TOTAL_CAMPAIGN_WEEKS = 11;

export const BUZZER_MILESTONES = [500, 1000, 3000, 5000, 10000] as const;

export type BuzzerMilestone = (typeof BUZZER_MILESTONES)[number];

export interface BuzzerHiveStatus {
  total_buzzes: number;
  current_milestone: number;
  next_milestone: BuzzerMilestone;
  progress_pct: number;
  milestones_reached: number[];
  current_campaign_week: number;
  total_campaign_weeks: number;
}

export type AchievementRarity = "COMMON" | "RARE" | "EPIC" | "MYTHIC";

export type AchievementCategory =
  | "BUZZER"
  | "CREATOR"
  | "HONEY_MASTER"
  | "EXPLORER"
  | "LEGEND";

export type SystemFeedbackType = "BUG" | "SUGGESTION" | "UX_IDEA";

export type SystemFeedbackStatus = "PENDING" | "REVIEWED" | "REWARDED";

export interface SystemFeedbackItem {
  feedback_id: string;
  user_uid: string;
  gsa_id: string | null;
  nickname: string | null;
  university: string | null;
  category: SystemFeedbackType;
  title: string;
  details: string;
  page_Context?: string | null;
  status: SystemFeedbackStatus;
  bonus_honey_awarded: number;
  bonus_buzz_more_awarded: number;
  admin_note?: string | null;
  created_at: string;
}

export interface ShadowBoostComment {
  id: string;
  supporter_name: string;
  supporter_university: string;
  supporter_avatar_url?: string | null;
  kudos_message: string;
  created_at: string;
}

export interface ShadowBoostClip {
  clip_id: string;
  claim_slug: string;
  friend_name: string;
  friend_handle: string;
  friend_university: string;
  friend_gsa_id: string | null;
  platform: PlatformType;
  video_url: string;
  normalized_url: string;
  nominator_uid: string;
  nominator_name: string;
  nominator_university: string;
  buzz_count: number;
  comments: ShadowBoostComment[];
  claimed_by_uid: string | null;
  claimed_at: string | null;
  created_at: string;
}

export type PendingGiftSource =
  | "ACHIEVEMENT"
  | "DAILY_QUEST"
  | "HONEY_REWARD"
  | "SHADOW_CLAIM";

export interface PendingGiftItem {
  id: string;
  source: PendingGiftSource;
  titleTh: string;
  titleEn: string;
  subtitleTh?: string;
  subtitleEn?: string;
  points: number;
  freeSpins: number;
  created_at: string;
  expires_at: string;
  claimed_at?: string | null;
}

export interface RivalAlertInfo {
  mode: "CHASE" | "DEFEND";
  myUniversity: string;
  myRank: number;
  myPoints: number;
  rivalUniversity: string;
  rivalRank: number;
  rivalPoints: number;
  pointGap: number;
  clipsNeeded: number;
}

export type StoryCardKind = "PROFILE" | "LEADERBOARD" | "UNIVERSITY" | "GACHA";

export interface StoryLeaderboardRow {
  rank: number;
  name: string;
  subtitle?: string;
  score: number;
  avatarUrl?: string | null;
  /** Up to 3 overlapping member avatars (for University standings) */
  memberAvatars?: Array<{
    name: string;
    avatarUrl?: string | null;
  }>;
  /** Total participants in this row (renders "+N" & "และอีก N คน" when > 3) */
  memberCount?: number;
  isHighlight?: boolean;
}

export interface StoryCardPayload {
  kind: StoryCardKind;
  eyebrow: string;
  headline: string;
  subline: string;
  name: string;
  university: string;
  gsaId?: string | null;
  avatarUrl?: string | null;
  streakCount?: number;
  badges?: string[];
  secondaryMetric?: string;
  shareUrl?: string;
  leaderboardRows?: StoryLeaderboardRow[];
  communityMembersCount?: number;
  communityCampusesCount?: number;
}


