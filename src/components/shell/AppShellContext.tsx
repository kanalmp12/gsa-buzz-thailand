"use client";

import { createContext, useContext } from "react";
import type { AvatarFrameId } from "@/lib/avatar-frames";
import type { DailyHabitState } from "@/lib/local-backup";
import type {
  ClipItem,
  MemberRole,
  PendingGiftItem,
  ShadowBoostClip,
  StoryCardPayload,
  TicketSummary,
  UserPrestigeSummary,
  UserProfile,
  WalletSummary,
} from "@/types/buzz";

export type ToastTone = "default" | "success" | "error" | "warning" | "info";

export interface ShowToastOptions {
  description?: string;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void | Promise<void>;
  };
}

export interface AppShellContextValue {
  profile: UserProfile;
  setProfile: (next: UserProfile) => void;
  memberRole: MemberRole;
  isSupporter: boolean;
  prestige: UserPrestigeSummary;
  equippedFrame: AvatarFrameId;
  equipFrame: (frameId: AvatarFrameId) => void;
  pinnedBadgeIds: string[];
  togglePinBadge: (badgeId: string) => string[];
  clearPinnedBadges: () => void;
  myClips: ClipItem[];
  setMyClips: React.Dispatch<React.SetStateAction<ClipItem[]>>;
  weeklySupportCount: number;
  setWeeklySupportCount: React.Dispatch<React.SetStateAction<number>>;
  wallet: WalletSummary;
  setWallet: React.Dispatch<React.SetStateAction<WalletSummary>>;
  ticketSummary: TicketSummary;
  unreadKudosCount: number;
  setUnreadKudosCount: React.Dispatch<React.SetStateAction<number>>;
  habitState: DailyHabitState;
  refreshHabitState: () => void;
  performCheckIn: () => void;
  openGachaModal: () => void;
  pendingGifts: PendingGiftItem[];
  refreshPendingGifts: () => void;
  openGiftBoxModal: () => void;
  openStoryModal: (payload: StoryCardPayload) => void;
  shadowClips: ShadowBoostClip[];
  refreshShadowClips: () => void;
  openSubmitSheet: (preferredMission?: 1 | 2 | 3) => void;
  showToast: (
    message: string,
    tone?: ToastTone,
    options?: ShowToastOptions,
  ) => void;
  refreshAppData: () => void;
}

export const AppShellContext = createContext<AppShellContextValue | null>(null);

export function useAppShell(): AppShellContextValue {
  const ctx = useContext(AppShellContext);
  if (!ctx) {
    throw new Error("useAppShell must be used inside AppShellProvider");
  }
  return ctx;
}
