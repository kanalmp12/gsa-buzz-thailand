"use client";

import {
  CURRENT_CAMPAIGN_WEEK,
  computeBacklogTicketSummary,
} from "@/lib/buzz";
import type { ClipItem, WalletSummary } from "@/types/buzz";

export const LOCAL_BACKUP_STORAGE_KEY = "gsa_buzz_backup_v1";

export interface LocalBuzzEntry {
  clip_id: string;
  kudos_message: string;
  week_id: string;
  bangkok_date: string;
  buzz_more_awarded: number;
  created_at: string;
}

export interface UserLocalBackup {
  clips: ClipItem[];
  supports: LocalBuzzEntry[];
  updated_at: string;
}

type BackupStore = Record<string, UserLocalBackup>;

function readStore(): BackupStore {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_BACKUP_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as BackupStore;
  } catch {
    return {};
  }
}

function writeStore(store: BackupStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_BACKUP_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota or private-mode errors gracefully.
  }
}

export function readLocalBackup(uid: string): UserLocalBackup {
  if (!uid) {
    return { clips: [], supports: [], updated_at: "" };
  }
  const store = readStore();
  const entry = store[uid];
  if (!entry) {
    return { clips: [], supports: [], updated_at: "" };
  }
  return {
    clips: Array.isArray(entry.clips) ? entry.clips : [],
    supports: Array.isArray(entry.supports) ? entry.supports : [],
    updated_at: typeof entry.updated_at === "string" ? entry.updated_at : "",
  };
}

export function saveLocalClip(uid: string, clip: ClipItem): void {
  if (!uid || !clip?.clip_id) return;
  const store = readStore();
  const current = readLocalBackup(uid);
  const filtered = current.clips.filter((c) => c.clip_id !== clip.clip_id);
  store[uid] = {
    ...current,
    clips: [clip, ...filtered].slice(0, 60),
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
}

export function saveLocalBuzz(uid: string, entry: LocalBuzzEntry): void {
  if (!uid || !entry?.clip_id) return;
  const store = readStore();
  const current = readLocalBackup(uid);
  const filtered = current.supports.filter((s) => s.clip_id !== entry.clip_id);
  store[uid] = {
    ...current,
    supports: [entry, ...filtered].slice(0, 120),
    updated_at: new Date().toISOString(),
  };
  writeStore(store);
}

export function getLocalSupportedClipIds(uid: string): Set<string> {
  const backup = readLocalBackup(uid);
  return new Set(backup.supports.map((s) => s.clip_id));
}

export function mergeClipsWithLocalBackup(
  uid: string,
  serverClips: ClipItem[],
): ClipItem[] {
  const backup = readLocalBackup(uid);
  if (backup.clips.length === 0) return serverClips;

  const byId = new Map<string, ClipItem>();
  for (const clip of serverClips) {
    byId.set(clip.clip_id, clip);
  }

  for (const localClip of backup.clips) {
    const existing = byId.get(localClip.clip_id);
    if (!existing) {
      // Avoid duplicating if the server already has the same week + mission + URL
      const sameLogical = serverClips.some(
        (sc) =>
          sc.week_id === localClip.week_id &&
          sc.mission_number === localClip.mission_number &&
          sc.video_url === localClip.video_url,
      );
      if (!sameLogical) {
        byId.set(localClip.clip_id, localClip);
      }
    } else {
      // Preserve local help_prompt or mission_week if legacy DB didn't store them
      byId.set(localClip.clip_id, {
        ...existing,
        help_prompt: existing.help_prompt || localClip.help_prompt,
        mission_week: existing.mission_week ?? localClip.mission_week,
      });
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export function mergeWalletWithLocalBackup(
  uid: string,
  weekId: string,
  serverWallet: WalletSummary,
  serverWeeklySupportCount: number,
  mergedMyClips: ClipItem[],
): { wallet: WalletSummary; weeklySupportCount: number } {
  const backup = readLocalBackup(uid);
  if (backup.supports.length === 0 && backup.clips.length === 0) {
    return {
      wallet: serverWallet,
      weeklySupportCount: serverWeeklySupportCount,
    };
  }

  const weekSupports = backup.supports.filter((s) => s.week_id === weekId);
  const todaySupports = weekSupports.filter(
    (s) => s.bangkok_date === serverWallet.bangkok_date,
  );
  const localWeekBuzzMore = weekSupports.reduce(
    (sum, s) => sum + (Number(s.buzz_more_awarded) || 10),
    0,
  );
  const localAllBuzzMore = backup.supports.reduce(
    (sum, s) => sum + (Number(s.buzz_more_awarded) || 10),
    0,
  );

  const weeklySupportCount = Math.max(
    serverWeeklySupportCount,
    serverWallet.weekly_buzz_earned,
    weekSupports.length,
  );

  const campaignWeek =
    serverWallet.current_campaign_week || CURRENT_CAMPAIGN_WEEK;
  const mergedBacklogSubmitted = Math.max(
    serverWallet.backlog_submitted_this_week,
    mergedMyClips.filter(
      (c) =>
        c.week_id === weekId &&
        typeof c.mission_week === "number" &&
        c.mission_week < campaignWeek,
    ).length,
  );

  const backlogSummary = computeBacklogTicketSummary(
    weeklySupportCount,
    mergedBacklogSubmitted,
  );

  const wallet: WalletSummary = {
    ...serverWallet,
    daily_buzz_count: Math.max(
      serverWallet.daily_buzz_count,
      todaySupports.length,
    ),
    weekly_buzz_earned: weeklySupportCount,
    weekly_buzz_more: Math.max(
      serverWallet.weekly_buzz_more,
      localWeekBuzzMore,
    ),
    season_buzz_more: Math.max(
      serverWallet.season_buzz_more,
      localAllBuzzMore,
    ),
    backlog_submitted_this_week: mergedBacklogSubmitted,
    backlog_unlocked_tickets: backlogSummary.unlockedCount,
    backlog_unlocked: backlogSummary.remainingUnlockedCount > 0,
  };

  return { wallet, weeklySupportCount };
}
