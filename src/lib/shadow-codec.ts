import type {
  ClipItem,
  RivalAlertInfo,
  UniversityRankingEntry,
} from "@/types/buzz";

export interface DecodedShadowMeta {
  slug: string;
  handle: string;
  friendName: string;
  university: string;
  gsaId: string | null;
  nominatorName: string;
  note: string;
}

const SHADOW_PREFIX = "[SHADOW:v1|";

function sanitizeField(value: string): string {
  return value.replace(/[|\]]/g, " ").trim();
}

export function buildShadowClaimSlug(
  handleOrName: string,
  gsaId?: string | null,
): string {
  const cleanGsa = (gsaId ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (cleanGsa.length >= 4) {
    return cleanGsa.toLowerCase();
  }
  const cleanHandle = handleOrName
    .trim()
    .replace(/^@+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9ก-๙._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (cleanHandle.length >= 2) {
    return cleanHandle.slice(0, 40);
  }
  return `friend-${Date.now().toString(36)}`;
}

export function encodeShadowHelpPrompt(meta: DecodedShadowMeta): string {
  const parts = [
    sanitizeField(meta.slug),
    sanitizeField(meta.handle),
    sanitizeField(meta.friendName),
    sanitizeField(meta.university),
    sanitizeField(meta.gsaId ?? ""),
    sanitizeField(meta.nominatorName),
  ];
  const note = meta.note.trim();
  return `${SHADOW_PREFIX}${parts.join("|")}]${note ? ` ${note}` : ""}`;
}

export function decodeShadowHelpPrompt(
  rawPrompt: string | null | undefined,
): DecodedShadowMeta | null {
  if (!rawPrompt || !rawPrompt.startsWith(SHADOW_PREFIX)) return null;
  const closeIdx = rawPrompt.indexOf("]");
  if (closeIdx === -1) return null;

  const inner = rawPrompt.slice(SHADOW_PREFIX.length, closeIdx);
  const parts = inner.split("|");
  if (parts.length < 6) return null;

  const [slug, handle, friendName, university, gsaId, nominatorName] = parts;
  if (!slug || !friendName) return null;

  return {
    slug: slug.trim(),
    handle: handle.trim(),
    friendName: friendName.trim(),
    university: university.trim(),
    gsaId: gsaId.trim() || null,
    nominatorName: nominatorName.trim() || "GSA Friend",
    note: rawPrompt.slice(closeIdx + 1).trim(),
  };
}

export function hydrateClipShadowMeta<T extends ClipItem>(clip: T): T {
  if (clip.is_shadow_boost && clip.shadow_claim_slug) return clip;
  const meta = decodeShadowHelpPrompt(clip.help_prompt);
  if (!meta) return clip;

  return {
    ...clip,
    is_shadow_boost: true,
    shadow_claim_slug: meta.slug,
    shadow_target_handle: meta.handle,
    shadow_target_name: meta.friendName,
    shadow_target_gsa_id: meta.gsaId,
    shadow_nominator_uid: clip.creator_uid,
    shadow_nominator_name: meta.nominatorName,
    creator_name: meta.friendName,
    creator_university: meta.university || clip.creator_university,
    creator_gsa_id: meta.gsaId || clip.creator_gsa_id,
    help_prompt: meta.note || "",
  };
}

export function buildShadowCopyComment(
  buzzCount: number,
  claimUrl: string,
): string {
  const count = Math.max(1, buzzCount);
  return `แอบเอาคลิปมาช่วยดันใน GSA Buzz ให้แล้วนะ มีเพื่อนช่วยดูแล้ว ${count} คน เข้ามากดรับแต้มได้เลย 👉 ${claimUrl}`;
}

/**
 * Computes the dynamic Rival Alert between the user's university and
 * the rival directly above them (or closely chasing behind if user is #1).
 */
export function computeRivalAlert(
  universities: UniversityRankingEntry[],
  myUniversity?: string | null,
): RivalAlertInfo | null {
  if (!universities || universities.length < 2) return null;

  const cleanMyUni = (myUniversity ?? "").trim().toLowerCase();
  const myIndex = universities.findIndex(
    (u) =>
      u.is_my_university ||
      (cleanMyUni && u.university.trim().toLowerCase() === cleanMyUni),
  );

  if (myIndex === -1) return null;

  const mine = universities[myIndex];

  // If chasing someone directly above us
  if (myIndex > 0) {
    const rival = universities[myIndex - 1];
    const gap = Math.max(1, rival.weekly_buzz_more - mine.weekly_buzz_more);
    const clipsNeeded = Math.max(1, Math.ceil(gap / 15));
    return {
      mode: "CHASE",
      myUniversity: mine.university,
      myRank: mine.rank,
      myPoints: mine.weekly_buzz_more,
      rivalUniversity: rival.university,
      rivalRank: rival.rank,
      rivalPoints: rival.weekly_buzz_more,
      pointGap: gap,
      clipsNeeded,
    };
  }

  // User's university is #1 — show defend alert against #2
  const runnerUp = universities[1];
  const lead = Math.max(0, mine.weekly_buzz_more - runnerUp.weekly_buzz_more);
  return {
    mode: "DEFEND",
    myUniversity: mine.university,
    myRank: 1,
    myPoints: mine.weekly_buzz_more,
    rivalUniversity: runnerUp.university,
    rivalRank: 2,
    rivalPoints: runnerUp.weekly_buzz_more,
    pointGap: lead,
    clipsNeeded: 1,
  };
}
