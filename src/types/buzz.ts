export type PlatformType = "TIKTOK" | "REELS" | "SHORTS" | "OTHER";

export type SocialPlatform =
  | "tiktok"
  | "instagram"
  | "youtube"
  | "facebook"
  | "x"
  | "linkedin"
  | "other";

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
  nickname: string | null;
  university: string | null;
  social_handle: string | null;
  social_links: SocialLinkItem[];
  avatar_url: string | null;
  total_supports_all_time: number;
  created_at: string;
  updated_at: string;
}

export interface ClipItem {
  clip_id: string;
  creator_uid: string;
  creator_name: string;
  creator_gsa_id: string;
  creator_university: string;
  week_id: string;
  mission_number: 1 | 2 | 3;
  platform: PlatformType;
  video_url: string;
  normalized_url: string;
  video_links: ClipVideoLink[];
  buzz_count: number;
  created_at: string;
}

export interface SupportKudosItem {
  support_id: string;
  clip_id: string;
  supporter_uid: string;
  supporter_name: string;
  supporter_gsa_id: string;
  creator_uid: string;
  week_id: string;
  kudos_message: string;
  created_at: string;
  mission_number?: 1 | 2 | 3;
  platform?: PlatformType;
  video_url?: string;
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
  weekly_support_count: number;
  is_self: boolean;
}

export interface DirectoryMember {
  uid: string;
  gsa_id: string;
  nickname: string;
  university: string;
  social_handle: string | null;
  social_links: SocialLinkItem[];
  avatar_url: string | null;
  total_supports_all_time: number;
}

export interface LandingStats {
  week_id: string;
  total_buzzes: number;
  total_clips: number;
  ambassador_count: number;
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

export interface ActionResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}
