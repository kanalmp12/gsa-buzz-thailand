import type { SupabaseClient, User } from "@supabase/supabase-js";
import { extractGsaUserMeta } from "@/lib/gsa-meta";
import { createAdminClient } from "@/lib/supabase/admin";

export interface PublicUsersSnapshot {
  rows: Array<Record<string, unknown>>;
  avatarByUid: Record<string, string | null>;
  frameByUid: Record<string, string>;
}

export function extractGoogleAvatarUrl(user: User | null | undefined): string | null {
  if (!user) return null;
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const candidates = [
    meta?.avatar_url,
    meta?.picture,
    meta?.avatarUrl,
  ];
  for (const val of candidates) {
    if (typeof val === "string" && val.trim().startsWith("http")) {
      return val.trim();
    }
  }
  return null;
}

/**
 * Keeps the authenticated user's Google OAuth avatar synced in `public.users`
 * whenever they sign in, submit a clip, leave a comment, or edit their profile.
 */
export async function syncCurrentUserGoogleAvatar(
  supabase: SupabaseClient,
  user: User | null | undefined,
): Promise<string | null> {
  const avatarUrl = extractGoogleAvatarUrl(user);
  if (!user || !avatarUrl) return avatarUrl;

  try {
    await supabase
      .from("users")
      .update({
        avatar_url: avatarUrl,
        updated_at: new Date().toISOString(),
      })
      .eq("uid", user.id);
  } catch {
    // Graceful non-blocking sync
  }
  return avatarUrl;
}

/**
 * Fetches all public ambassador user profiles across the platform WITHOUT being
 * restricted to the current user by `public.users` RLS.
 *
 * Uses SECURITY DEFINER RPC (`get_ambassador_directory_v2`) + optional admin client +
 * current-user `users` query, merging by `uid` so every Leaderboard, Podium,
 * Video Feed, Kudos Inbox, and Directory component receives real Google `avatar_url`s.
 */
export async function fetchAllPublicUsers(
  supabase: SupabaseClient,
): Promise<PublicUsersSnapshot> {
  const admin = createAdminClient();

  const [dirV2Res, adminUsersRes, ownUsersRes] = await Promise.all([
    (async () => {
      try {
        const res = await supabase.rpc("get_ambassador_directory_v2");
        if (!res.error && Array.isArray(res.data)) {
          return res.data as Array<Record<string, unknown>>;
        }
        const legacy = await supabase.rpc("get_ambassador_directory");
        if (!legacy.error && Array.isArray(legacy.data)) {
          return legacy.data as Array<Record<string, unknown>>;
        }
      } catch {
        // Ignore missing RPC
      }
      return [] as Array<Record<string, unknown>>;
    })(),
    (async () => {
      if (!admin) return [] as Array<Record<string, unknown>>;
      try {
        const res = await admin.from("users").select("*").limit(800);
        if (!res.error && Array.isArray(res.data)) {
          return res.data as Array<Record<string, unknown>>;
        }
      } catch {
        // Ignore admin query failure
      }
      return [] as Array<Record<string, unknown>>;
    })(),
    (async () => {
      try {
        const res = await supabase.from("users").select("*").limit(800);
        if (!res.error && Array.isArray(res.data)) {
          return res.data as Array<Record<string, unknown>>;
        }
      } catch {
        // Ignore RLS / network failure
      }
      return [] as Array<Record<string, unknown>>;
    })(),
  ]);

  const mergedByUid = new Map<string, Record<string, unknown>>();

  const mergeRow = (row: Record<string, unknown>) => {
    const uid = String(row.uid ?? "").trim();
    if (!uid) return;
    const prev = mergedByUid.get(uid) ?? {};
    const nextAvatar =
      typeof row.avatar_url === "string" && row.avatar_url.trim().length > 0
        ? row.avatar_url.trim()
        : typeof prev.avatar_url === "string" && prev.avatar_url.trim().length > 0
          ? prev.avatar_url.trim()
          : null;

    const prevHasFrame =
      extractGsaUserMeta(prev.social_links).equippedFrame !== "none";
    const rowHasFrame =
      extractGsaUserMeta(row.social_links).equippedFrame !== "none";
    const mergedSocialLinks = rowHasFrame
      ? row.social_links
      : prevHasFrame
        ? prev.social_links
        : Array.isArray(row.social_links) && row.social_links.length > 0
          ? row.social_links
          : prev.social_links ?? row.social_links ?? null;

    mergedByUid.set(uid, {
      ...prev,
      ...row,
      uid,
      avatar_url: nextAvatar,
      social_links: mergedSocialLinks,
      nickname: row.nickname || prev.nickname,
      gsa_id: row.gsa_id || prev.gsa_id,
      university: row.university || prev.university,
    });
  };

  // Merge in priority order (directory RPC -> direct/RLS -> admin)
  for (const r of dirV2Res) mergeRow(r);
  for (const r of ownUsersRes) mergeRow(r);
  for (const r of adminUsersRes) mergeRow(r);

  const rows = Array.from(mergedByUid.values());
  const avatarByUid: Record<string, string | null> = {};
  const frameByUid: Record<string, string> = {};
  for (const r of rows) {
    const uid = String(r.uid ?? "");
    if (!uid) continue;
    avatarByUid[uid] =
      typeof r.avatar_url === "string" && r.avatar_url.trim().length > 0
        ? r.avatar_url.trim()
        : null;
    frameByUid[uid] = extractGsaUserMeta(r.social_links).equippedFrame ?? "none";
  }

  return { rows, avatarByUid, frameByUid };
}
