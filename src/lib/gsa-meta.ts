import type { SocialLinkItem } from "@/types/buzz";
import { sanitizeAvatarFrameId, type AvatarFrameId } from "@/lib/avatar-frames";

export const GSA_META_PLATFORM = "_gsa_meta";

export interface GsaPeerCommentMeta {
  id: string;
  clip_id: string;
  message: string;
  created_at: string;
}

export interface GsaUserMeta {
  platform: typeof GSA_META_PLATFORM;
  bonusPoints: number;
  syncedSupportCount?: number;
  syncedSupportPoints?: number;
  syncedHoneyEarned?: number;
  equippedFrame?: AvatarFrameId;
  referredBy?: string;
  treeFertilizerPoured?: number;
  reactions: Record<string, string>;
  peerComments: GsaPeerCommentMeta[];
  updatedAt: string;
}

export function extractGsaUserMeta(rawSocialLinks: unknown): GsaUserMeta {
  const empty: GsaUserMeta = {
    platform: GSA_META_PLATFORM,
    bonusPoints: 0,
    syncedSupportCount: 0,
    syncedSupportPoints: 0,
    syncedHoneyEarned: 0,
    equippedFrame: "none",
    referredBy: undefined,
    treeFertilizerPoured: 0,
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
        referredBy: rawReferredBy,
        treeFertilizerPoured: Math.max(
          0,
          Math.floor(Number(rec.treeFertilizerPoured ?? 0) || 0),
        ),
        reactions,
        peerComments,
        updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : "",
      };
    }
  }
  return empty;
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
    Boolean(meta.referredBy) ||
    (meta.treeFertilizerPoured ?? 0) > 0 ||
    Object.keys(meta.reactions).length > 0 ||
    meta.peerComments.length > 0;
  if (!hasMeta) return cleanLinks;
  return [...cleanLinks, meta];
}
