import type { SocialLinkItem } from "@/types/buzz";
import { sanitizeAvatarFrameId, type AvatarFrameId } from "@/lib/avatar-frames";

export const GSA_META_PLATFORM = "_gsa_meta";

export interface GsaPeerCommentMeta {
  id: string;
  clip_id: string;
  message: string;
  created_at: string;
}

export interface GsaCheerDayMeta {
  date: string;
  uids: string[];
}

export interface GsaUserMeta {
  platform: typeof GSA_META_PLATFORM;
  bonusPoints: number;
  syncedSupportCount?: number;
  syncedSupportPoints?: number;
  syncedHoneyEarned?: number;
  equippedFrame?: AvatarFrameId;
  pinnedBadgeIds?: string[];
  claimedAchievementIds?: string[];
  streakCount?: number;
  lastCheckInDate?: string;
  gachaHoneySpent?: number;
  storyShareDays?: string[];
  dailyQuestClaimDate?: string;
  referredBy?: string;
  referredDate?: string;
  treeFertilizerPoured?: number;
  cheersSent?: GsaCheerDayMeta[];
  memberRole?: "gsa" | "supporter";
  identityVerifiedAt?: string;
  identityMethod?: "roster_name_and_google" | "roster_name_verified";
  academicEmailDomain?: string;
  reactions: Record<string, string>;
  peerComments: GsaPeerCommentMeta[];
  updatedAt: string;
}

function sanitizeIdList(raw: unknown, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const clean = item.trim().slice(0, 64);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= maxLen) break;
  }
  return out;
}

function sanitizeDateString(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const clean = raw.trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : undefined;
}

function sanitizeCheersSent(raw: unknown): GsaCheerDayMeta[] {
  if (!Array.isArray(raw)) return [];
  const byDate = new Map<string, Set<string>>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const date = sanitizeDateString((entry as { date?: unknown }).date);
    if (!date) continue;
    const uids = sanitizeIdList((entry as { uids?: unknown }).uids, 120);
    if (uids.length === 0) continue;
    const bucket = byDate.get(date) ?? new Set<string>();
    for (const u of uids) bucket.add(u);
    byDate.set(date, bucket);
  }
  return Array.from(byDate.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 7)
    .map(([date, set]) => ({ date, uids: Array.from(set).slice(0, 120) }));
}

export function extractGsaUserMeta(rawSocialLinks: unknown): GsaUserMeta {
  const empty: GsaUserMeta = {
    platform: GSA_META_PLATFORM,
    bonusPoints: 0,
    syncedSupportCount: 0,
    syncedSupportPoints: 0,
    syncedHoneyEarned: 0,
    equippedFrame: "none",
    pinnedBadgeIds: [],
    claimedAchievementIds: [],
    streakCount: 0,
    lastCheckInDate: undefined,
    gachaHoneySpent: 0,
    storyShareDays: [],
    dailyQuestClaimDate: undefined,
    referredBy: undefined,
    referredDate: undefined,
    treeFertilizerPoured: 0,
    cheersSent: [],
    memberRole: undefined,
    identityVerifiedAt: undefined,
    identityMethod: undefined,
    academicEmailDomain: undefined,
    reactions: {},
    peerComments: [],
    updatedAt: "",
  };
  if (!Array.isArray(rawSocialLinks)) return empty;
  for (const item of rawSocialLinks) {
    if (
      item &&
      typeof item === "object" &&
      (item as { platform?: unknown }).platform === GSA_META_PLATFORM
    ) {
      const rec = item as Partial<GsaUserMeta>;
      const reactions: Record<string, string> = {};
      if (rec.reactions && typeof rec.reactions === "object") {
        for (const [k, v] of Object.entries(rec.reactions)) {
          if (typeof v === "string" && v.trim()) {
            reactions[k] = v.trim();
          }
        }
      }
      const peerComments: GsaPeerCommentMeta[] = Array.isArray(rec.peerComments)
        ? rec.peerComments
            .filter(
              (c): c is GsaPeerCommentMeta =>
                Boolean(c) &&
                typeof c === "object" &&
                typeof c.clip_id === "string" &&
                typeof c.message === "string" &&
                c.message.trim().length > 0,
            )
            .slice(0, 80)
        : [];
      const rawReferredBy =
        typeof rec.referredBy === "string" && rec.referredBy.trim().length >= 3
          ? rec.referredBy.trim().toUpperCase().slice(0, 32)
          : undefined;
      const rawIdentityMethod =
        rec.identityMethod === "roster_name_and_google" ||
        rec.identityMethod === "roster_name_verified"
          ? rec.identityMethod
          : undefined;
      const rawMemberRole =
        rec.memberRole === "gsa" || rec.memberRole === "supporter"
          ? rec.memberRole
          : undefined;
      return {
        platform: GSA_META_PLATFORM,
        bonusPoints: Math.max(0, Math.floor(Number(rec.bonusPoints ?? 0) || 0)),
        syncedSupportCount: Math.max(
          0,
          Math.floor(Number(rec.syncedSupportCount ?? 0) || 0),
        ),
        syncedSupportPoints: Math.max(
          0,
          Math.floor(Number(rec.syncedSupportPoints ?? 0) || 0),
        ),
        syncedHoneyEarned: Math.max(
          0,
          Math.floor(Number(rec.syncedHoneyEarned ?? 0) || 0),
        ),
        equippedFrame: sanitizeAvatarFrameId(rec.equippedFrame),
        pinnedBadgeIds: sanitizeIdList(rec.pinnedBadgeIds, 3),
        claimedAchievementIds: sanitizeIdList(rec.claimedAchievementIds, 40),
        streakCount: Math.max(0, Math.floor(Number(rec.streakCount ?? 0) || 0)),
        lastCheckInDate: sanitizeDateString(rec.lastCheckInDate),
        gachaHoneySpent: Math.max(
          0,
          Math.floor(Number(rec.gachaHoneySpent ?? 0) || 0),
        ),
        storyShareDays: sanitizeIdList(rec.storyShareDays, 30).filter((d) =>
          /^\d{4}-\d{2}-\d{2}$/.test(d),
        ),
        dailyQuestClaimDate: sanitizeDateString(rec.dailyQuestClaimDate),
        referredBy: rawReferredBy,
        referredDate: sanitizeDateString(rec.referredDate),
        treeFertilizerPoured: Math.max(
          0,
          Math.floor(Number(rec.treeFertilizerPoured ?? 0) || 0),
        ),
        cheersSent: sanitizeCheersSent(rec.cheersSent),
        memberRole: rawMemberRole,
        identityVerifiedAt:
          typeof rec.identityVerifiedAt === "string" &&
          rec.identityVerifiedAt.trim().length > 0
            ? rec.identityVerifiedAt.trim().slice(0, 40)
            : undefined,
        identityMethod: rawIdentityMethod,
        academicEmailDomain:
          typeof rec.academicEmailDomain === "string" &&
          rec.academicEmailDomain.trim().length > 0
            ? rec.academicEmailDomain.trim().toLowerCase().slice(0, 80)
            : undefined,
        reactions,
        peerComments,
        updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : "",
      };
    }
  }
  return empty;
}

/**
 * Resolves a user's authoritative role across the platform:
 * - "gsa": holds a valid official `GSATHBxxxx` code (full privileges including clip submission)
 * - "supporter": completed Campus Supporter onboarding (can watch & Buzz clips for campus/province, cannot submit clips)
 * - "pending": has not finished onboarding yet
 */
export function resolveMemberRole(params: {
  gsaId?: string | null;
  rawSocialLinks?: unknown;
  university?: string | null;
  nickname?: string | null;
}): "gsa" | "supporter" | "pending" {
  const cleanGsa = String(params.gsaId ?? "").trim().toUpperCase();
  if (/^GSATHB\d{4}$/.test(cleanGsa)) return "gsa";

  const meta = extractGsaUserMeta(params.rawSocialLinks);
  const hasUni = Boolean(String(params.university ?? "").trim());
  const hasNick = Boolean(String(params.nickname ?? "").trim());
  if (meta.memberRole === "supporter" && hasUni && hasNick) {
    return "supporter";
  }
  return "pending";
}

/**
 * Merges updated GSA metadata back into `public.users.social_links` while
 * keeping all user-facing social links untouched.
 */
export function mergeGsaUserMetaIntoSocialLinks(
  rawSocialLinks: unknown,
  nextMeta: GsaUserMeta,
): unknown[] {
  const existing = Array.isArray(rawSocialLinks) ? rawSocialLinks : [];
  const withoutMeta = existing.filter(
    (item) =>
      !(
        item &&
        typeof item === "object" &&
        (item as { platform?: unknown }).platform === GSA_META_PLATFORM
      ),
  );
  return [
    ...withoutMeta,
    {
      ...nextMeta,
      platform: GSA_META_PLATFORM,
      updatedAt: new Date().toISOString(),
    },
  ];
}

/**
 * Preserves any stored `_gsa_meta` entry when a user updates their visible social links.
 */
export function attachExistingGsaMeta(
  cleanLinks: SocialLinkItem[],
  existingRawLinks: unknown,
): unknown[] {
  const meta = extractGsaUserMeta(existingRawLinks);
  const hasMeta =
    meta.bonusPoints > 0 ||
    (meta.syncedSupportCount ?? 0) > 0 ||
    (meta.syncedSupportPoints ?? 0) > 0 ||
    (meta.syncedHoneyEarned ?? 0) > 0 ||
    (meta.equippedFrame && meta.equippedFrame !== "none") ||
    (meta.pinnedBadgeIds?.length ?? 0) > 0 ||
    (meta.claimedAchievementIds?.length ?? 0) > 0 ||
    (meta.streakCount ?? 0) > 0 ||
    Boolean(meta.lastCheckInDate) ||
    (meta.gachaHoneySpent ?? 0) > 0 ||
    (meta.storyShareDays?.length ?? 0) > 0 ||
    Boolean(meta.dailyQuestClaimDate) ||
    Boolean(meta.referredBy) ||
    (meta.treeFertilizerPoured ?? 0) > 0 ||
    (meta.cheersSent?.length ?? 0) > 0 ||
    Boolean(meta.memberRole) ||
    Boolean(meta.identityVerifiedAt) ||
    Boolean(meta.identityMethod) ||
    Object.keys(meta.reactions).length > 0 ||
    meta.peerComments.length > 0;
  if (!hasMeta) return cleanLinks;
  return [...cleanLinks, meta];
}
