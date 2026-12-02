"use client";

import { createContext, useContext } from "react";
import type { DailyHabitState } from "@/lib/reward-model";
import type { AvatarFrameId } from "@/lib/avatar-frames";
import type {
  ClipItem,
  MemberRole,
  PendingGiftItem,
  ShadowBoostClip,
  StoryCardPayload,
  TicketSummary,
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
  memberRole: MemberRole;
  isSupporter: boolean;
  setProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  equippedFrame: AvatarFrameId;
  equipFrame: (frame: AvatarFrameId) => void;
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
  applyRewardStatus: (status: import("@/lib/rewards-client").RewardStatus) => void;
  openGiftBoxModal: () => void;
  openStoryModal: (payload: StoryCardPayload) => void;
  shadowClips: ShadowBoostClip[];
  refreshShadowClips: () => void | Promise<void>;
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
