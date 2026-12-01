import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { normalizeGsaId } from "@/lib/buzz";

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    return null;
  }

  return createSupabaseClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Verifies whether an API request or signed-in GSA user is permitted to run
 * admin actions (Hall of Fame backfill / weekly finalization).
 *
 * Accepts either:
 * 1. Matching `x-admin-secret` header or `Authorization: Bearer <ADMIN_API_SECRET>`
 * 2. Signed-in user whose `gsa_id` is listed in `ADMIN_GSA_IDS` (comma-separated)
 */
export function isAuthorizedAdmin(options: {
  headerSecret?: string | null;
  bearerToken?: string | null;
  userGsaId?: string | null;
  userEmail?: string | null;
}): boolean {
  const expectedSecret = (process.env.ADMIN_API_SECRET ?? "").trim();
  if (expectedSecret.length > 0) {
    if (
      options.headerSecret?.trim() === expectedSecret ||
      options.bearerToken?.trim() === expectedSecret
    ) {
      return true;
    }
  }

  const adminGsaRaw = (process.env.ADMIN_GSA_IDS ?? "").trim();
  if (adminGsaRaw.length > 0 && options.userGsaId) {
    const normalizedUser = normalizeGsaId(options.userGsaId);
    const allowlist = adminGsaRaw
      .split(",")
      .map((s) => normalizeGsaId(s))
      .filter(Boolean);
    if (allowlist.includes(normalizedUser)) {
      return true;
    }
  }

  const adminEmailsRaw = (process.env.ADMIN_EMAILS ?? "").trim();
  if (adminEmailsRaw.length > 0 && options.userEmail) {
    const normalizedEmail = options.userEmail.trim().toLowerCase();
    const emailAllowlist = adminEmailsRaw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (emailAllowlist.includes(normalizedEmail)) {
      return true;
    }
  }

  return false;
}
