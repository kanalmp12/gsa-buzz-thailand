"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  CURRENT_CAMPAIGN_WEEK,
  DAILY_BUZZ_CAP,
  GSA_ID_REGEX,
  MAX_HELP_PROMPT_LENGTH,
  MIN_WATCH_DURATION_SEC,
  detectPlatform,
  getBangkokDateString,
  getBangkokWeekId,
  isValidVideoUrl,
  normalizeGsaId,
} from "@/lib/buzz";
import {
  checkVerificationRateLimit,
  clearVerificationFailures,
  evaluateGoogleIdentityAffinity,
  matchesOfficialRosterName,
  recordVerificationFailure,
  verifyOfficialGsaStatusServer,
} from "@/lib/gsa-roster-server";
import {
  extractGoogleAvatarUrl,
  fetchAllPublicUsers,
  syncCurrentUserGoogleAvatar,
} from "@/lib/public-users";
import { sanitizeSocialLinks } from "@/lib/social";
import {
  attachExistingGsaMeta,
  extractGsaUserMeta,
  mergeGsaUserMetaIntoSocialLinks,
} from "@/lib/gsa-meta";
import { validateVerifiedUniversity } from "@/lib/universities";
import { syncOwnSupportStatsToPublicMeta } from "@/lib/sync-self-stats";
import type {
  ActionResult,
  ActivateSpotlightResult,
  AwardHoneyResult,
  ClipItem,
  ConfirmBuzzResult,
  DirectoryClipItem,
  HoneyRewardTier,
  SocialLinkItem,
  SupportSource,
  SystemFeedbackItem,
  SystemFeedbackType,
  UserProfile,
  WaveClipItem,
  WaveNumber,
} from "@/types/buzz";

export type VerifyGsaIdentityErrorCode =
  | "UNAUTHORIZED"
  | "INVALID_FORMAT"
  | "RATE_LIMITED"
  | "FORFEITED"
  | "MISMATCH"
  | "ALREADY_CLAIMED";

export interface VerifyGsaIdentityResult {
  ok: boolean;
  code?: VerifyGsaIdentityErrorCode;
  error?: string;
  nameMatched?: boolean;
  remainingAttempts?: number;
  data?: {
    gsaId: string;
    verifiedName: string;
    academicEmailDomain?: string;
  };
}

async function findExistingGsaClaimantUid(
  supabase: Awaited<ReturnType<typeof createClient>>,
  gsaId: string,
  excludeUid: string,
): Promise<string | null> {
  const admin = createAdminClient();
  if (admin) {
    const { data } = await admin
      .from("users")
      .select("uid")
      .eq("gsa_id", gsaId)
      .neq("uid", excludeUid)
      .maybeSingle();
    if (data?.uid) return String(data.uid);
    return null;
  }

  // RLS-safe fallback via public directory snapshot
  const pub = await fetchAllPublicUsers(supabase).catch(() => ({
    rows: [] as Array<Record<string, unknown>>,
    avatarByUid: {},
  }));
  const hit = pub.rows.find(
    (r) =>
      normalizeGsaId(String(r.gsa_id ?? "")) === gsaId &&
      String(r.uid ?? "") !== excludeUid,
  );
  return hit?.uid ? String(hit.uid) : null;
}

export async function verifyGsaIdentityAction(input: {
  gsa_id: string;
  full_name: string;
}): Promise<VerifyGsaIdentityResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      code: "UNAUTHORIZED",
      error: "กรุณาเข้าสู่ระบบด้วยบัญชี Google ก่อนยืนยันตัวตน",
    };
  }

  const limit = checkVerificationRateLimit(user.id);
  if (!limit.allowed) {
    const mins = Math.max(1, Math.ceil(limit.retryAfterSeconds / 60));
    return {
      ok: false,
      code: "RATE_LIMITED",
      remainingAttempts: 0,
      error: `ลองตรวจสอบผิดเกินกำหนดชั่วคราว กรุณารออีกประมาณ ${mins} นาทีแล้วลองใหม่`,
    };
  }

  const gsaId = normalizeGsaId(input.gsa_id ?? "");
  const submittedName = (input.full_name ?? "").trim();

  if (!GSA_ID_REGEX.test(gsaId)) {
    return {
      ok: false,
      code: "INVALID_FORMAT",
      error: "รูปแบบรหัสไม่ถูกต้อง ต้องขึ้นต้นด้วย GSATHB ตามด้วยตัวเลข 4 หลัก (เช่น GSATHB2134)",
    };
  }
  if (submittedName.length < 2 || submittedName.length > 100) {
    return {
      ok: false,
      code: "MISMATCH",
      error: "กรุณากรอกชื่อ-นามสกุลจริงภาษาไทยให้ครบตามประกาศรายชื่อรุ่น Batch 2",
    };
  }

  const lookup = await verifyOfficialGsaStatusServer(gsaId);
  if (lookup.status === "forfeited") {
    const remaining = recordVerificationFailure(user.id);
    return {
      ok: false,
      code: "FORFEITED",
      remainingAttempts: remaining,
      error:
        "รหัสนี้ถูกระบุว่าไม่ยืนยันตัวตนภายในเวลาที่กำหนดในประกาศรายชื่อ Batch 2 ไม่สามารถใช้ลงทะเบียนได้",
    };
  }
  if (lookup.status !== "active") {
    const remaining = recordVerificationFailure(user.id);
    return {
      ok: false,
      code: "MISMATCH",
      remainingAttempts: remaining,
      error:
        "ไม่พบรหัส GSA นี้ หรือชื่อ-นามสกุลจริงไม่ตรงกับประกาศรายชื่อ Batch 2 (ไม่ต้องใส่คำนำหน้า นาย/นางสาว)",
    };
  }

  if (!matchesOfficialRosterName(submittedName, lookup.entry.fullName)) {
    const remaining = recordVerificationFailure(user.id);
    return {
      ok: false,
      code: "MISMATCH",
      remainingAttempts: remaining,
      error:
        "รหัส GSA และชื่อ-นามสกุลจริงไม่ตรงกับประกาศรายชื่อ Batch 2 กรุณาเช็กตัวสะกดให้ตรง (ไม่ต้องใส่คำนำหน้า นาย/นางสาว)",
    };
  }

  // Exact official name matched! Now verify whether another account already claimed this GSA ID.
  const existingClaimantUid = await findExistingGsaClaimantUid(
    supabase,
    gsaId,
    user.id,
  );
  if (existingClaimantUid) {
    return {
      ok: false,
      code: "ALREADY_CLAIMED",
      nameMatched: true,
      error: `รหัส ${gsaId} ถูกผูกกับบัญชี Google อื่นไปแล้ว หากคุณเป็นเจ้าของตัวจริงสามารถกดแจ้งถูกสวมสิทธิ์ด้านล่างได้ทันที`,
    };
  }

  clearVerificationFailures(user.id);
  const affinity = evaluateGoogleIdentityAffinity({
    googleFullName:
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : typeof user.user_metadata?.name === "string"
          ? user.user_metadata.name
          : null,
    googleEmail: user.email,
    officialFullName: lookup.entry.fullName,
  });

  return {
    ok: true,
    data: {
      gsaId: lookup.entry.gsaId,
      verifiedName: lookup.entry.fullName,
      academicEmailDomain: affinity.academicEmailDomain,
    },
  };
}

export async function completeOnboardingAction(input: {
  gsa_id: string;
  full_name: string;
  nickname: string;
  university: string;
  social_links?: SocialLinkItem[];
  social_handle?: string;
}): Promise<ActionResult<UserProfile>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Please sign in with Google first." };
  }

  const limit = checkVerificationRateLimit(user.id);
  if (!limit.allowed) {
    return {
      ok: false,
      error: "Too many failed verification attempts. Please wait a few minutes and try again.",
    };
  }

  const gsaId = normalizeGsaId(input.gsa_id ?? "");
  const submittedFullName = (input.full_name ?? "").trim();
  const nickname = (input.nickname ?? "").trim();
  const cleanLinks = sanitizeSocialLinks(input.social_links, input.social_handle);
  const primaryHandle = cleanLinks[0]?.handle ?? null;

  if (!GSA_ID_REGEX.test(gsaId)) {
    return {
      ok: false,
      error: "GSA ID must match GSATHB followed by 4 digits (e.g. GSATHB2134)",
    };
  }

  // SECURITY: Prevent an already-onboarded account from calling this action to overwrite/steal another GSA ID!
  const { data: existingOnboardRow } = await supabase
    .from("users")
    .select("gsa_id, social_links")
    .eq("uid", user.id)
    .maybeSingle();

  const existingBoundGsa = normalizeGsaId(
    String(existingOnboardRow?.gsa_id ?? ""),
  );
  if (existingBoundGsa && existingBoundGsa !== gsaId) {
    return {
      ok: false,
      error: `บัญชีของคุณผูกกับรหัส ${existingBoundGsa} ถาวรแล้ว ไม่สามารถเปลี่ยนไปเคลมรหัสอื่นได้`,
    };
  }

  const officialLookup = await verifyOfficialGsaStatusServer(gsaId);
  if (officialLookup.status === "forfeited") {
    recordVerificationFailure(user.id);
    return {
      ok: false,
      error:
        "รหัสนี้ถูกระบุว่าไม่ยืนยันตัวตนภายในเวลาที่กำหนดในรายชื่อ Batch 2 ไม่สามารถลงทะเบียนได้",
    };
  }
  if (officialLookup.status !== "active") {
    recordVerificationFailure(user.id);
    return {
      ok: false,
      error:
        "GSA ID not found in the official GSA Thailand Batch 2 roster (googlestudentambassador.info)",
    };
  }

  // SECURITY: Server-side 2-factor check requiring the real official Thai full name
  if (!matchesOfficialRosterName(submittedFullName, officialLookup.entry.fullName)) {
    recordVerificationFailure(user.id);
    return {
      ok: false,
      error:
        "ชื่อ-นามสกุลจริงภาษาไทยไม่ตรงกับเจ้าของรหัส GSA ในประกาศรายชื่อ Batch 2",
    };
  }

  const existingClaimantUid = await findExistingGsaClaimantUid(
    supabase,
    gsaId,
    user.id,
  );
  if (existingClaimantUid) {
    return {
      ok: false,
      error: `รหัส ${gsaId} ถูกผูกกับบัญชีอื่นไปแล้ว หากถูกสวมสิทธิ์กรุณากดปุ่มแจ้งแอดมินตรวจสอบ`,
    };
  }

  if (nickname.length < 1 || nickname.length > 40) {
    return {
      ok: false,
      error: "Nickname must be between 1 and 40 characters",
    };
  }

  // SECURITY: Strict verified-only institution check (blocks "--", typos, made-up names)
  const uniCheck = validateVerifiedUniversity(input.university, "th");
  if (!uniCheck.ok) {
    return {
      ok: false,
      error: uniCheck.error,
    };
  }

  const avatarUrl =
    typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : typeof user.user_metadata?.picture === "string"
        ? user.user_metadata.picture
        : null;

  const affinity = evaluateGoogleIdentityAffinity({
    googleFullName:
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : typeof user.user_metadata?.name === "string"
          ? user.user_metadata.name
          : null,
    googleEmail: user.email,
    officialFullName: officialLookup.entry.fullName,
  });

  const baseMeta = extractGsaUserMeta(existingOnboardRow?.social_links);
  const verifiedLinks = mergeGsaUserMetaIntoSocialLinks(cleanLinks, {
    ...baseMeta,
    memberRole: "gsa",
    identityVerifiedAt: new Date().toISOString(),
    identityMethod: affinity.identityMethod,
    academicEmailDomain: affinity.academicEmailDomain,
  });

  const { data, error } = await supabase
    .from("users")
    .upsert(
      {
        uid: user.id,
        email: user.email ?? "",
        gsa_id: gsaId,
        nickname,
        university: uniCheck.canonicalName,
        social_handle: primaryHandle,
        social_links: verifiedLinks,
        avatar_url: avatarUrl,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "uid" },
    )
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: `รหัส ${gsaId} ถูกผูกกับบัญชีอื่นไปแล้ว หากคุณเป็นเจ้าของตัวจริงกรุณากดแจ้งถูกสวมสิทธิ์`,
      };
    }
    return { ok: false, error: error.message };
  }

  clearVerificationFailures(user.id);

  revalidatePath("/");
  revalidatePath("/map");
  revalidatePath("/hub");
  revalidatePath("/community");
  revalidatePath("/dex");
  revalidatePath("/inbox");
  revalidatePath("/profile");
  revalidatePath("/tree");

  const profile = data as UserProfile;
  return {
    ok: true,
    data: {
      ...profile,
      member_role: "gsa",
      social_links: sanitizeSocialLinks(profile.social_links, profile.social_handle),
    },
  };
}

/**
 * Express onboarding for non-GSA Campus Supporters ("กองเชียร์กู้ศักดิ์ศรีมหาลัย"):
 * - Requires Google sign-in, nickname, and a REAL verified university from the 408-school catalog.
 * - Leaves `gsa_id` NULL (never touches any of the 553 GSA Batch 2 slots).
 * - Supporters CANNOT submit clips, but CAN watch & Buzz GSA clips (+5 pts) to push their university/province!
 */
export async function completeSupporterOnboardingAction(input: {
  nickname: string;
  university: string;
}): Promise<ActionResult<UserProfile>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "กรุณาเข้าสู่ระบบด้วยบัญชี Google ก่อนใช้งาน" };
  }

  const nickname = (input.nickname ?? "").trim();
  if (nickname.length < 1 || nickname.length > 40) {
    return { ok: false, error: "กรุณากรอกชื่อเล่นความยาว 1–40 ตัวอักษร" };
  }

  const uniCheck = validateVerifiedUniversity(input.university, "th");
  if (!uniCheck.ok) {
    return { ok: false, error: uniCheck.error };
  }

  const { data: existingRow } = await supabase
    .from("users")
    .select("gsa_id, social_links")
    .eq("uid", user.id)
    .maybeSingle();

  const existingGsa = normalizeGsaId(String(existingRow?.gsa_id ?? ""));
  const isAlreadyGsa = GSA_ID_REGEX.test(existingGsa);

  const avatarUrl = extractGoogleAvatarUrl(user);
  const baseMeta = extractGsaUserMeta(existingRow?.social_links);
  const cleanExistingLinks = sanitizeSocialLinks(existingRow?.social_links, null);
  const mergedLinks = mergeGsaUserMetaIntoSocialLinks(cleanExistingLinks, {
    ...baseMeta,
    memberRole: isAlreadyGsa ? "gsa" : "supporter",
  });

  const payload: Record<string, unknown> = {
    uid: user.id,
    email: user.email ?? "",
    nickname,
    university: uniCheck.canonicalName,
    social_links: mergedLinks,
    avatar_url: avatarUrl,
    updated_at: new Date().toISOString(),
  };
  if (isAlreadyGsa) {
    payload.gsa_id = existingGsa;
  }

  const { data, error } = await supabase
    .from("users")
    .upsert(payload, { onConflict: "uid" })
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/map");
  revalidatePath("/hub");
  revalidatePath("/community");
  revalidatePath("/profile");

  const profile = data as UserProfile;
  return {
    ok: true,
    data: {
      ...profile,
      member_role: isAlreadyGsa ? "gsa" : "supporter",
      social_links: sanitizeSocialLinks(profile.social_links, profile.social_handle),
    },
  };
}

export async function reportGsaDisputeAction(input: {
  gsa_id: string;
  full_name: string;
  contact_info: string;
  note?: string;
}): Promise<ActionResult<{ ticketId: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "กรุณาเข้าสู่ระบบด้วยบัญชี Google ก่อนแจ้งเรื่อง" };
  }

  const gsaId = normalizeGsaId(input.gsa_id ?? "");
  const fullName = (input.full_name ?? "").trim();
  const contactInfo = (input.contact_info ?? "").trim().slice(0, 140);
  const note = (input.note ?? "").trim().slice(0, 500);

  if (!GSA_ID_REGEX.test(gsaId)) {
    return { ok: false, error: "รูปแบบรหัส GSA ไม่ถูกต้อง" };
  }
  const officialLookup = await verifyOfficialGsaStatusServer(gsaId);
  if (
    officialLookup.status !== "active" ||
    !matchesOfficialRosterName(fullName, officialLookup.entry.fullName)
  ) {
    return {
      ok: false,
      error: "กรุณากรอกรหัส GSA และชื่อ-นามสกุลจริงภาษาไทยให้ตรงกับประกาศรายชื่อ Batch 2",
    };
  }
  if (contactInfo.length < 3) {
    return {
      ok: false,
      error: "กรุณาระบุช่องทางติดต่อกลับ (เช่น LINE ID หรือ IG) เพื่อให้แอดมินยืนยันตัวตน",
    };
  }

  // Ensure caller row exists in public.users for FK constraint on system_feedback
  await supabase.from("users").upsert(
    {
      uid: user.id,
      email: user.email ?? "",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "uid" },
  );

  const title = `[GSA_DISPUTE:${gsaId}] แจ้งถูกสวมสิทธิ์รหัส ${gsaId}`.slice(0, 120);
  const details = [
    `รหัสที่ถูกสวมสิทธิ์: ${gsaId}`,
    `ชื่อทางการที่ยืนยันตรงรายชื่อ: ${officialLookup.entry.fullName}`,
    `บัญชี Google ผู้แจ้ง: ${user.email ?? "(no email)"} (UID: ${user.id})`,
    `ช่องทางติดต่อกลับ: ${contactInfo}`,
    note ? `รายละเอียดเพิ่มเติม: ${note}` : "",
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 1480);

  const admin = createAdminClient();
  const writer = admin ?? supabase;
  const { data, error } = await writer
    .from("system_feedback")
    .insert({
      user_uid: user.id,
      gsa_id: gsaId,
      nickname: officialLookup.entry.fullName.slice(0, 40),
      university: "DISPUTE_PENDING",
      category: "BUG",
      title,
      details,
      page_context: "onboarding:gsa-dispute",
    })
    .select("feedback_id")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, data: { ticketId: String(data.feedback_id) } };
}

export async function requestMissingUniversityAction(input: {
  institution_name: string;
  country_or_type: string;
  note?: string;
}): Promise<ActionResult<{ ticketId: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "กรุณาเข้าสู่ระบบก่อนส่งคำขอ" };
  }

  const instName = (input.institution_name ?? "").trim().slice(0, 120);
  const countryOrType = (input.country_or_type ?? "").trim().slice(0, 80);
  const note = (input.note ?? "").trim().slice(0, 400);

  // Reject symbol-only / troll submissions even on request form
  const letterCount = instName.replace(/[^a-zA-Z\u0E00-\u0E7F]/g, "").length;
  if (instName.length < 4 || letterCount < 3) {
    return {
      ok: false,
      error: "กรุณาระบุชื่อเต็มของมหาวิทยาลัยหรือสถาบันจริงให้ชัดเจน",
    };
  }

  await supabase.from("users").upsert(
    {
      uid: user.id,
      email: user.email ?? "",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "uid" },
  );

  const title = `[UNI_REQUEST] ${instName}`.slice(0, 120);
  const details = [
    `สถาบันที่ขอเพิ่ม: ${instName}`,
    `ประเภท / ประเทศ: ${countryOrType || "ไม่ระบุ"}`,
    `บัญชี Google ผู้ขอ: ${user.email ?? "(no email)"}`,
    note ? `ลิงก์เว็บไซต์ / หมายเหตุ: ${note}` : "",
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 1480);

  const admin = createAdminClient();
  const writer = admin ?? supabase;
  const { data, error } = await writer
    .from("system_feedback")
    .insert({
      user_uid: user.id,
      category: "SUGGESTION",
      title,
      details,
      page_context: "university:request-add",
    })
    .select("feedback_id")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, data: { ticketId: String(data.feedback_id) } };
}

export async function updateProfileAction(input: {
  nickname: string;
  university: string;
  social_links?: SocialLinkItem[];
  social_handle?: string;
}): Promise<ActionResult<UserProfile>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required" };
  }

  const nickname = (input.nickname ?? "").trim();
  const cleanLinks = sanitizeSocialLinks(input.social_links, input.social_handle);
  const primaryHandle = cleanLinks[0]?.handle ?? null;

  if (nickname.length < 1 || nickname.length > 40) {
    return { ok: false, error: "Nickname must be between 1 and 40 characters" };
  }

  // SECURITY: Strict verified-only institution check (blocks "--", fake universities, typos)
  const uniCheck = validateVerifiedUniversity(input.university, "th");
  if (!uniCheck.ok) {
    return { ok: false, error: uniCheck.error };
  }

  // CRITICAL: Fetch existing social_links so updating profile NEVER wipes `_gsa_meta`
  // (bonus points, equipped frame, pinned badges, streak, synced support stats, fertilizer).
  const { data: existingUserRow } = await supabase
    .from("users")
    .select("social_links")
    .eq("uid", user.id)
    .maybeSingle();
  const preservedSocialLinks = attachExistingGsaMeta(
    cleanLinks,
    existingUserRow?.social_links,
  );

  const googleAvatar = extractGoogleAvatarUrl(user);
  const updatePayload: Record<string, unknown> = {
    nickname,
    university: uniCheck.canonicalName,
    social_handle: primaryHandle,
    social_links: preservedSocialLinks,
    updated_at: new Date().toISOString(),
  };
  if (googleAvatar) {
    updatePayload.avatar_url = googleAvatar;
  }

  const { data, error } = await supabase
    .from("users")
    .update(updatePayload)
    .eq("uid", user.id)
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/hub");
  revalidatePath("/community");
  revalidatePath("/dex");
  revalidatePath("/inbox");
  revalidatePath("/profile");
  revalidatePath("/tree");

  const profile = data as UserProfile;
  return {
    ok: true,
    data: {
      ...profile,
      avatar_url: profile.avatar_url || googleAvatar,
      social_links: sanitizeSocialLinks(profile.social_links, profile.social_handle),
    },
  };
}

export async function submitMissionClipAction(input: {
  video_urls: string[];
  mission_number: 1 | 2 | 3;
  help_prompt?: string;
  mission_week?: number;
}): Promise<ActionResult<ClipItem>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required" };
  }

  // SECURITY: Strictly allow clip submission ONLY for verified GSA Batch 2 Ambassadors.
  // Non-GSA Campus Supporters can watch & Buzz clips for their university/province, but cannot post clips.
  const { data: submitterRow } = await supabase
    .from("users")
    .select("gsa_id")
    .eq("uid", user.id)
    .maybeSingle();
  const submitterGsa = normalizeGsaId(String(submitterRow?.gsa_id ?? ""));
  if (!GSA_ID_REGEX.test(submitterGsa)) {
    return {
      ok: false,
      error:
        "บัญชีผู้สนับสนุนสามารถช่วยปั๊มใจเก็บแต้มให้จังหวัดและมหาลัยได้ แต่ไม่สามารถส่งลิงก์คลิปได้ (หากคุณเป็น GSA Batch 2 กรุณายืนยันรหัสในหน้าโปรไฟล์)",
    };
  }

  void syncCurrentUserGoogleAvatar(supabase, user);

  const cleanUrls = (input.video_urls ?? [])
    .map((u) => u.trim())
    .filter((u) => u.length > 0);
  const helpPrompt = (input.help_prompt ?? "").trim();

  if (cleanUrls.length === 0) {
    return { ok: false, error: "Please provide at least one video URL" };
  }
  if (cleanUrls.length > 4) {
    return { ok: false, error: "Maximum 4 platform links per mission" };
  }
  if (cleanUrls.some((u) => !isValidVideoUrl(u))) {
    return {
      ok: false,
      error: "Please enter valid video URLs starting with https://",
    };
  }
  if (helpPrompt.length > MAX_HELP_PROMPT_LENGTH) {
    return {
      ok: false,
      error: `Help prompt must be ${MAX_HELP_PROMPT_LENGTH} characters or fewer`,
    };
  }

  const isSchemaError = (
    err: { code?: string; message?: string } | null,
  ): boolean => {
    if (!err) return false;
    const code = err.code ?? "";
    const msg = err.message ?? "";
    return (
      code === "PGRST202" ||
      code === "42703" ||
      code === "42P01" ||
      msg.includes("Could not find the function") ||
      msg.includes("does not exist")
    );
  };

  const targetWeek = input.mission_week ?? CURRENT_CAMPAIGN_WEEK;
  const isBacklogSubmission = targetWeek < CURRENT_CAMPAIGN_WEEK;
  const videoLinksPayload = cleanUrls.map((u) => ({
    platform: detectPlatform(u),
    url: u,
    normalized_url: u.toLowerCase().replace(/\/+$/, ""),
  }));

  // 1) Try latest 4-arg RPC (migration 005: supports Backlog Vault mission_week + help_prompt)
  let rpcRes = await supabase.rpc("submit_clip_multi", {
    p_video_urls: cleanUrls,
    p_mission_number: input.mission_number,
    p_help_prompt: helpPrompt,
    p_mission_week: input.mission_week ?? null,
  });

  // For current-week clips, try older RPC signatures if 4-arg isn't migrated yet
  if (!isBacklogSubmission) {
    if (isSchemaError(rpcRes.error)) {
      rpcRes = await supabase.rpc("submit_clip_multi", {
        p_video_urls: cleanUrls,
        p_mission_number: input.mission_number,
        p_help_prompt: helpPrompt,
      });
    }
    if (isSchemaError(rpcRes.error)) {
      rpcRes = await supabase.rpc("submit_clip_multi", {
        p_video_urls: cleanUrls,
        p_mission_number: input.mission_number,
      });
    }
    if (isSchemaError(rpcRes.error)) {
      rpcRes = await supabase.rpc("submit_clip", {
        p_video_url: cleanUrls[0],
        p_mission_number: input.mission_number,
      });
    }
  }

  // 5) Direct DB persistence fallback (including Backlog W1-W6 & schema drift) so clips ALWAYS save to Supabase
  let created: ClipItem | null = null;
  if (
    isSchemaError(rpcRes.error) ||
    (isBacklogSubmission && Boolean(rpcRes.error))
  ) {
    try {
      const userRes = await supabase
        .from("users")
        .select("*")
        .eq("uid", user.id)
        .maybeSingle();
      const profileRow = (userRes.data ?? {}) as Record<string, unknown>;
      const primaryUrl = cleanUrls[0];
      const normalizedUrl = primaryUrl.toLowerCase().replace(/\/+$/, "");
      const weekId = isBacklogSubmission
        ? `BACKLOG-W${targetWeek}`
        : getBangkokWeekId();

      const baseRow = {
        creator_uid: user.id,
        creator_name: String(
          profileRow.nickname ?? user.email?.split("@")[0] ?? "Ambassador",
        ),
        creator_gsa_id: String(profileRow.gsa_id ?? "GSATHB0000"),
        creator_university: String(profileRow.university ?? "GSA Thailand"),
        week_id: weekId,
        mission_number: input.mission_number,
        platform: detectPlatform(primaryUrl),
        video_url: primaryUrl,
        normalized_url: normalizedUrl,
        buzz_count: 0,
      };

      // Try rich insert first (with video_links, help_prompt, mission_week)
      let insertRes = await supabase
        .from("clips")
        .insert({
          ...baseRow,
          video_links: videoLinksPayload,
          help_prompt: helpPrompt,
          mission_week: targetWeek,
        })
        .select("*")
        .single();

      // Fallback to base columns if extended columns are not yet migrated
      if (insertRes.error && isSchemaError(insertRes.error)) {
        insertRes = await supabase
          .from("clips")
          .insert(baseRow)
          .select("*")
          .single();
      }

      if (!insertRes.error && insertRes.data) {
        created = insertRes.data as ClipItem;
      }
    } catch {
      created = null;
    }
  } else if (!rpcRes.error && rpcRes.data) {
    created = rpcRes.data as ClipItem;
  }

  if (!created) {
    return {
      ok: false,
      error: rpcRes.error?.message ?? "Unable to save clip right now",
    };
  }

  // Ensure extended fields (video_links, help_prompt, mission_week) are persisted in Supabase
  // even when an older RPC created the row without those columns.
  try {
    const patch: Record<string, unknown> = {};
    if (helpPrompt && !created.help_prompt) patch.help_prompt = helpPrompt;
    if (!created.mission_week) patch.mission_week = targetWeek;
    if (
      cleanUrls.length > 1 &&
      (!Array.isArray(created.video_links) || created.video_links.length < cleanUrls.length)
    ) {
      patch.video_links = videoLinksPayload;
    }
    if (Object.keys(patch).length > 0) {
      await supabase
        .from("clips")
        .update(patch)
        .eq("clip_id", created.clip_id)
        .eq("creator_uid", user.id);
    }
  } catch {
    // Non-critical if extended columns are absent
  }

  // Preserve client-visible fields on return payload
  if (helpPrompt && !created.help_prompt) {
    created.help_prompt = helpPrompt;
  }
  if (!created.mission_week) {
    created.mission_week = targetWeek;
  }
  if (!Array.isArray(created.video_links) || created.video_links.length === 0) {
    created.video_links = videoLinksPayload;
  }

  revalidatePath("/");
  revalidatePath("/hub");
  revalidatePath("/profile");
  revalidatePath("/community");
  revalidatePath("/tree");

  return { ok: true, data: created };
}

export async function confirmBuzzAction(input: {
  clip_id: string;
  kudos_message: string;
  watch_duration_sec?: number;
  source?: SupportSource;
}): Promise<ActionResult<ConfirmBuzzResult>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required" };
  }

  void syncCurrentUserGoogleAvatar(supabase, user);

  const watchDurationSec = Math.floor(input.watch_duration_sec ?? 0);
  if (watchDurationSec < MIN_WATCH_DURATION_SEC) {
    return {
      ok: false,
      error: `Watch time incomplete: please watch for at least ${MIN_WATCH_DURATION_SEC} seconds`,
    };
  }

  const source: SupportSource =
    input.source === "DIRECTORY" ? "DIRECTORY" : "QUEUE";

  const message = (input.kudos_message ?? "").trim();
  if (message.length < 5 || message.length > 280) {
    return {
      ok: false,
      error: "Kudos note must be between 5 and 280 characters",
    };
  }

  const isSchemaError = (
    err: { code?: string; message?: string } | null,
  ): boolean => {
    if (!err) return false;
    const code = err.code ?? "";
    const msg = err.message ?? "";
    return (
      code === "PGRST202" ||
      code === "42703" ||
      code === "42P01" ||
      msg.includes("Could not find the function") ||
      msg.includes("does not exist")
    );
  };

  const isLegacyDailyCapError = (
    err: { message?: string } | null,
  ): boolean => {
    if (!err?.message) return false;
    const lower = err.message.toLowerCase();
    return (
      lower.includes("daily buzz cap") ||
      lower.includes("6/day") ||
      lower.includes("daily cap") ||
      lower.includes("come back tomorrow")
    );
  };

  let rpcRes = await supabase.rpc("confirm_buzz", {
    p_clip_id: input.clip_id,
    p_kudos_message: message,
    p_watch_duration_sec: watchDurationSec,
    p_source: source,
  });

  // Fallback to 2-arg confirm_buzz (migration 001/002) if migration 004 isn't applied yet
  if (isSchemaError(rpcRes.error)) {
    rpcRes = await supabase.rpc("confirm_buzz", {
      p_clip_id: input.clip_id,
      p_kudos_message: message,
    });
  }

  // Unlimited daily grind: bypass legacy 6/day RPC cap OR missing schema via direct supports INSERT
  if (isSchemaError(rpcRes.error) || isLegacyDailyCapError(rpcRes.error)) {
    try {
      const writer = createAdminClient() ?? supabase;
      const [userRes, clipRes, dupRes] = await Promise.all([
        writer.from("users").select("*").eq("uid", user.id).maybeSingle(),
        writer
          .from("clips")
          .select("*")
          .eq("clip_id", input.clip_id)
          .maybeSingle(),
        writer
          .from("supports")
          .select("support_id")
          .eq("supporter_uid", user.id)
          .eq("clip_id", input.clip_id)
          .maybeSingle(),
      ]);

      if (dupRes.data?.support_id) {
        return { ok: false, error: "You have already supported this clip." };
      }

      const profileRow = (userRes.data ?? {}) as Record<string, unknown>;
      const clipRow = (clipRes.data ?? null) as Record<string, unknown> | null;

      if (clipRow && String(clipRow.creator_uid) !== user.id) {
        const weekId = getBangkokWeekId();
        let insertRes = await writer.from("supports").insert({
          clip_id: input.clip_id,
          supporter_uid: user.id,
          supporter_name: String(
            profileRow.nickname ?? user.email?.split("@")[0] ?? "Ambassador",
          ),
          supporter_gsa_id: String(profileRow.gsa_id ?? "GSATHB0000"),
          supporter_university:
            typeof profileRow.university === "string"
              ? profileRow.university
              : null,
          creator_uid: String(clipRow.creator_uid),
          week_id: weekId,
          kudos_message: message,
          watch_duration_sec: watchDurationSec,
          source,
        });

        if (insertRes.error) {
          insertRes = await writer.from("supports").insert({
            clip_id: input.clip_id,
            supporter_uid: user.id,
            supporter_name: String(
              profileRow.nickname ?? user.email?.split("@")[0] ?? "Ambassador",
            ),
            supporter_gsa_id: String(profileRow.gsa_id ?? "GSATHB0000"),
            creator_uid: String(clipRow.creator_uid),
            week_id: weekId,
            kudos_message: message,
          });
        }

        if (!insertRes.error) {
          const nextCount = Number(clipRow.buzz_count ?? 0) + 1;
          await writer
            .from("clips")
            .update({ buzz_count: nextCount })
            .eq("clip_id", input.clip_id);

          const todayStr = getBangkokDateString();
          const { data: mySupportRows } = await writer
            .from("supports")
            .select("week_id, created_at, is_flagged_fake")
            .eq("supporter_uid", user.id);

          const validRows = ((mySupportRows ?? []) as Array<{
            week_id?: string | null;
            created_at?: string | null;
            is_flagged_fake?: boolean | null;
          }>).filter((r) => !r.is_flagged_fake);

          const realTodayCount = validRows.filter((r) => {
            if (!r.created_at) return false;
            return getBangkokDateString(new Date(r.created_at)) === todayStr;
          }).length;
          const realWeekCount = validRows.filter(
            (r) => String(r.week_id ?? "") === weekId,
          ).length;

          const nextDaily = Math.max(
            realTodayCount,
            Number(profileRow.daily_buzz_count ?? 0) + 1,
          );
          const nextWeekly = Math.max(
            realWeekCount,
            Number(profileRow.weekly_buzz_earned ?? 0) + 1,
          );
          const nextAllTime = Math.max(
            validRows.length,
            Number(profileRow.total_supports_all_time ?? 0) + 1,
          );
          const nextWeeklyPts = Number(profileRow.weekly_buzz_more ?? 0) + 10;
          const nextSeasonPts = Number(profileRow.season_buzz_more ?? 0) + 10;

          // Best-effort counter sync on users & weekly_stats
          try {
            await writer
              .from("users")
              .update({
                daily_buzz_count: nextDaily,
                last_buzz_date: todayStr,
                weekly_buzz_earned: nextWeekly,
                weekly_buzz_more: nextWeeklyPts,
                season_buzz_more: nextSeasonPts,
                total_supports_all_time: nextAllTime,
                updated_at: new Date().toISOString(),
              })
              .eq("uid", user.id);
          } catch {
            // Non-critical if legacy columns differ
          }

          await syncOwnSupportStatsToPublicMeta(supabase, user.id);

          revalidatePath("/");
          revalidatePath("/hub");
          revalidatePath("/community");
          revalidatePath("/inbox");
          revalidatePath("/profile");
          revalidatePath("/tree");

          return {
            ok: true,
            data: {
              clip_id: input.clip_id,
              buzz_count: nextCount,
              weekly_support_count: nextWeekly,
              unlocked_tickets: Math.min(3, 1 + Math.floor(nextWeekly / 3)),
              daily_buzz_count: nextDaily,
              daily_buzz_limit: DAILY_BUZZ_CAP,
              buzz_more_awarded: 10,
              is_retro_bonus: false,
              weekly_buzz_more: nextWeeklyPts,
              season_buzz_more: nextSeasonPts,
            },
          };
        }
      }
    } catch {
      // Fall through to standard error return
    }
  }

  const { data, error } = rpcRes;
  if (error) {
    return { ok: false, error: error.message };
  }

  await syncOwnSupportStatsToPublicMeta(supabase, user.id);

  revalidatePath("/");
  revalidatePath("/hub");
  revalidatePath("/community");
  revalidatePath("/inbox");
  revalidatePath("/profile");
  revalidatePath("/tree");

  const payload = data as Partial<ConfirmBuzzResult>;
  return {
    ok: true,
    data: {
      clip_id: String(payload.clip_id ?? input.clip_id),
      buzz_count: Number(payload.buzz_count ?? 0),
      weekly_support_count: Number(payload.weekly_support_count ?? 0),
      unlocked_tickets: Number(payload.unlocked_tickets ?? 1),
      daily_buzz_count: Number(payload.daily_buzz_count ?? 1),
      daily_buzz_limit: DAILY_BUZZ_CAP,
      buzz_more_awarded: Number(payload.buzz_more_awarded ?? 10),
      is_retro_bonus: Boolean(payload.is_retro_bonus),
      weekly_buzz_more: Number(payload.weekly_buzz_more ?? 0),
      season_buzz_more: Number(payload.season_buzz_more ?? 0),
    },
  };
}

export async function awardHoneyAction(input: {
  support_id: string;
  tier: HoneyRewardTier;
}): Promise<ActionResult<AwardHoneyResult>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required" };
  }

  const { data, error } = await supabase.rpc("award_honey", {
    p_support_id: input.support_id,
    p_tier: input.tier,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/hub");
  revalidatePath("/inbox");
  revalidatePath("/community");
  revalidatePath("/profile");

  const raw = data as Partial<AwardHoneyResult>;
  return {
    ok: true,
    data: {
      status: raw.status === "CONVERTED_THANK_YOU" ? "CONVERTED_THANK_YOU" : "AWARDED",
      support_id: String(raw.support_id ?? input.support_id),
      clip_id: String(raw.clip_id ?? ""),
      reward_type: raw.reward_type ?? input.tier,
      honey_awarded: Number(raw.honey_awarded ?? 0),
      buzz_more_bonus: Number(raw.buzz_more_bonus ?? 0),
      best_feedback_remaining: Number(raw.best_feedback_remaining ?? 0),
      helpful_tip_remaining: Number(raw.helpful_tip_remaining ?? 0),
    },
  };
}

export async function flagFakeSupportAction(input: {
  support_id: string;
}): Promise<ActionResult<{ support_id: string; is_flagged_fake: boolean }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required" };
  }

  const { data, error } = await supabase.rpc("flag_fake_support", {
    p_support_id: input.support_id,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/hub");
  revalidatePath("/inbox");

  return {
    ok: true,
    data: data as { support_id: string; is_flagged_fake: boolean },
  };
}

export async function activateSpotlightAction(input: {
  clip_id: string;
}): Promise<ActionResult<ActivateSpotlightResult>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required" };
  }

  const { data, error } = await supabase.rpc("activate_spotlight", {
    p_clip_id: input.clip_id,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/hub");
  revalidatePath("/profile");

  return { ok: true, data: data as ActivateSpotlightResult };
}

export async function fetchBuzzQueueAction(input?: {
  exclude_ids?: string[];
}): Promise<ActionResult<ClipItem[]>> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { ok: false, error: "Authentication required" };
    }

    const excludeIds = input?.exclude_ids ?? [];
    const waterfallRes = await supabase.rpc("get_waterfall_queue", {
      p_exclude_ids: excludeIds,
      p_limit: 3,
    });

    if (!waterfallRes.error && Array.isArray(waterfallRes.data)) {
      return { ok: true, data: waterfallRes.data as ClipItem[] };
    }

    const [publicUsers, legacyRes] = await Promise.all([
      fetchAllPublicUsers(supabase),
      supabase.rpc("get_buzz_queue", {
        p_exclude_ids: excludeIds,
        p_soft_cap: 5,
        p_limit: 3,
      }),
    ]);

    if (!legacyRes.error && Array.isArray(legacyRes.data)) {
      return {
        ok: true,
        data: (legacyRes.data as ClipItem[]).map((c) => ({
          ...c,
          creator_avatar_url:
            c.creator_avatar_url ||
            publicUsers.avatarByUid[c.creator_uid] ||
            null,
        })),
      };
    }

    // Fallback: basic SELECT * from clips
    let query = supabase
      .from("clips")
      .select("*")
      .neq("creator_uid", user.id)
      .order("buzz_count", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(3 + excludeIds.length);

    if (excludeIds.length > 0) {
      query = query.not("clip_id", "in", `(${excludeIds.join(",")})`);
    }

    const directRes = await query;
    const rows = (
      (directRes.error ? [] : directRes.data) ?? []
    ) as ClipItem[];
    return {
      ok: true,
      data: rows.slice(0, 3).map((c) => ({
        ...c,
        creator_avatar_url:
          c.creator_avatar_url ||
          publicUsers.avatarByUid[c.creator_uid] ||
          null,
        mission_week: c.mission_week ?? CURRENT_CAMPAIGN_WEEK,
      })),
    };
  } catch {
    return { ok: true, data: [] };
  }
}

export async function fetchWaveFeedAction(input?: {
  wave?: WaveNumber | null;
  limit?: number;
}): Promise<ActionResult<WaveClipItem[]>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required" };
  }

  const limit = input?.limit ?? 16;
  const [publicUsers, waveRpcRes] = await Promise.all([
    fetchAllPublicUsers(supabase),
    supabase.rpc("get_wave_feed", {
      p_wave: input?.wave ?? null,
      p_limit: limit,
    }),
  ]);
  const { data, error } = waveRpcRes;

  if (!error && data) {
    return {
      ok: true,
      data: ((data ?? []) as WaveClipItem[]).map((c) => ({
        ...c,
        creator_avatar_url:
          c.creator_avatar_url ||
          publicUsers.avatarByUid[c.creator_uid] ||
          null,
      })),
    };
  }

  // Fallback direct query on `clips` if `get_wave_feed` RPC hasn't been created in Supabase yet
  let query = supabase
    .from("clips")
    .select("*")
    .order("buzz_count", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (input?.wave === 1) {
    query = query.lt("buzz_count", 5);
  } else if (input?.wave === 2) {
    query = query.gte("buzz_count", 5).lt("buzz_count", 15);
  } else if (input?.wave === 3) {
    query = query.gte("buzz_count", 15).lt("buzz_count", 30);
  } else if (input?.wave === 4) {
    query = query.gte("buzz_count", 30);
  }

  const fallbackRes = await query;
  if (fallbackRes.error) {
    return { ok: false, error: fallbackRes.error.message };
  }

  const mapped: WaveClipItem[] = ((fallbackRes.data ?? []) as ClipItem[]).map(
    (c) => {
      const bz = Number(c.buzz_count ?? 0);
      const wn: WaveNumber = bz >= 30 ? 4 : bz >= 15 ? 3 : bz >= 5 ? 2 : 1;
      return {
        ...c,
        creator_avatar_url:
          c.creator_avatar_url ||
          publicUsers.avatarByUid[c.creator_uid] ||
          null,
        wave_number: wn,
        is_supported_by_me: false,
        is_own_clip: c.creator_uid === user.id,
      };
    },
  );

  return { ok: true, data: mapped };
}

export async function fetchDirectoryClipsAction(input: {
  creator_uid: string;
}): Promise<ActionResult<DirectoryClipItem[]>> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { ok: false, error: "Authentication required" };
    }

    const [publicUsers, dirRpcRes] = await Promise.all([
      fetchAllPublicUsers(supabase),
      supabase.rpc("get_directory_clips", {
        p_creator_uid: input.creator_uid,
      }),
    ]);
    const creatorAvatar = publicUsers.avatarByUid[input.creator_uid] ?? null;
    const { data, error } = dirRpcRes;

    if (!error && Array.isArray(data)) {
      return {
        ok: true,
        data: (data as DirectoryClipItem[]).map((c) => ({
          ...c,
          creator_avatar_url: c.creator_avatar_url || creatorAvatar,
        })),
      };
    }

    // Fallback: direct SELECT * from public.clips + user's supports
    const [clipsRes, mySupportsRes] = await Promise.all([
      supabase
        .from("clips")
        .select("*")
        .eq("creator_uid", input.creator_uid)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("supports")
        .select("clip_id")
        .eq("supporter_uid", user.id),
    ]);

    const supportedSet = new Set(
      ((mySupportsRes.error ? [] : mySupportsRes.data) ?? []).map((r) =>
        String((r as { clip_id?: unknown }).clip_id ?? ""),
      ),
    );

    const rawClips = (
      (clipsRes.error ? [] : clipsRes.data) ?? []
    ) as ClipItem[];

    const mapped: DirectoryClipItem[] = rawClips.map((c) => {
      const bz = Number(c.buzz_count ?? 0);
      const wn: WaveNumber = bz >= 30 ? 4 : bz >= 15 ? 3 : bz >= 5 ? 2 : 1;
      return {
        ...c,
        creator_avatar_url: c.creator_avatar_url || creatorAvatar,
        mission_week: c.mission_week ?? CURRENT_CAMPAIGN_WEEK,
        wave_number: wn,
        is_supported_by_me: supportedSet.has(c.clip_id),
      };
    });

    return { ok: true, data: mapped };
  } catch {
    return { ok: true, data: [] };
  }
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function submitSystemFeedbackAction(input: {
  category: SystemFeedbackType;
  title: string;
  details: string;
  page_context?: string;
}): Promise<ActionResult<SystemFeedbackItem>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required" };
  }

  const category: SystemFeedbackType =
    input.category === "BUG" ||
    input.category === "SUGGESTION" ||
    input.category === "UX_IDEA"
      ? input.category
      : "SUGGESTION";
  const title = (input.title ?? "").trim();
  const details = (input.details ?? "").trim();
  const pageContext = (input.page_context ?? "").trim();

  if (title.length < 3 || title.length > 120) {
    return {
      ok: false,
      error: "หัวข้อต้องมีความยาวระหว่าง 3 ถึง 120 ตัวอักษร",
    };
  }
  if (details.length < 10 || details.length > 1500) {
    return {
      ok: false,
      error: "รายละเอียดต้องมีความยาวระหว่าง 10 ถึง 1,500 ตัวอักษร",
    };
  }

  // 1) Try RPC submit_system_feedback (migration 006)
  const rpcRes = await supabase.rpc("submit_system_feedback", {
    p_category: category,
    p_title: title,
    p_details: details,
    p_page_context: pageContext || null,
  });

  if (!rpcRes.error && rpcRes.data) {
    revalidatePath("/feedback");
    revalidatePath("/profile");
    return { ok: true, data: rpcRes.data as SystemFeedbackItem };
  }

  // 2) Fallback: fetch user profile and try direct table insert or synthesize receipt if migration 006 is not run yet
  const { data: profile } = await supabase
    .from("users")
    .select("uid, gsa_id, nickname, university")
    .eq("uid", user.id)
    .maybeSingle();

  const insertRes = await supabase
    .from("system_feedback")
    .insert({
      user_uid: user.id,
      gsa_id: profile?.gsa_id ?? null,
      nickname: profile?.nickname ?? null,
      university: profile?.university ?? null,
      category,
      title,
      details,
      page_context: pageContext || null,
    })
    .select("*")
    .single();

  if (!insertRes.error && insertRes.data) {
    revalidatePath("/feedback");
    revalidatePath("/profile");
    return { ok: true, data: insertRes.data as SystemFeedbackItem };
  }

  // 3) Graceful fallback receipt if table hasn't been created in Supabase yet
  const fallbackItem: SystemFeedbackItem = {
    feedback_id: `local-${Date.now()}`,
    user_uid: user.id,
    gsa_id: profile?.gsa_id ?? null,
    nickname: profile?.nickname ?? null,
    university: profile?.university ?? null,
    category,
    title,
    details,
    page_Context: pageContext || null,
    status: "PENDING",
    bonus_honey_awarded: 0,
    bonus_buzz_more_awarded: 0,
    created_at: new Date().toISOString(),
  };

  return { ok: true, data: fallbackItem };
}

