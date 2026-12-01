import {
  OFFICIAL_GSA_COUNT,
  OFFICIAL_GSA_ROSTER,
  OFFICIAL_GSA_SOURCE_URL,
} from "@/data/official-gsa-roster";
import { GSA_ID_REGEX, normalizeGsaId } from "@/lib/buzz";

export interface OfficialGsaEntry {
  gsaId: string;
  fullName: string;
  isForfeited: boolean;
}

export { OFFICIAL_GSA_COUNT, OFFICIAL_GSA_SOURCE_URL };

const FORFEITED_RE = /ไม่ยืนยันตัวตน|สละสิทธิ์|ถอนตัว/;

export function isForfeitedOfficialName(rawName: string | null | undefined): boolean {
  return FORFEITED_RE.test(String(rawName ?? ""));
}

/**
 * Strips Thai honorific titles, parenthetical notes, invisible unicode chars,
 * and extra spaces so real ambassadors match reliably regardless of whether
 * they include "นาย" / "นางสาว" or extra spaces.
 */
export function normalizeThaiOfficialName(raw: string | null | undefined): string {
  const cleaned = String(raw ?? "")
    .normalize("NFC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[.,·•'"`’“”!?/\\|[\]{}_–—-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Strip leading Thai honorific prefixes repeatedly if stacked (e.g., "ว่าที่ ร.ต. นาย ...")
  const withoutTitle = cleaned
    .replace(
      /^(?:ว่าที่\s*ร้อยตรีหญิง|ว่าที่\s*ร้อยตรี|ว่าที่\s*ร\s*ต\s*หญิง|ว่าที่\s*ร\s*ต|นางสาว|น\s*ส|นาย|นาง|ด\s*ช|ด\s*ญ|เด็กชาย|เด็กหญิง|mr|mrs|ms|miss)\s*/i,
      "",
    )
    .replace(/\s+/g, " ")
    .trim();

  return withoutTitle.toLowerCase();
}

/**
 * Server-side identity verification against the official Batch 2 Thai full name.
 * Requires exact normalized token match (first + last name for standard entries,
 * or exact single word for the 2 single-word roster entries).
 */
export function matchesOfficialRosterName(
  submittedFullName: string | null | undefined,
  officialFullName: string | null | undefined,
): boolean {
  const submitted = normalizeThaiOfficialName(submittedFullName);
  const official = normalizeThaiOfficialName(officialFullName);
  if (!submitted || !official || submitted.length < 2) return false;

  if (submitted === official) return true;

  // Allow matching when user omits space between first and last name (rare mobile paste)
  const subCompact = submitted.replace(/\s+/g, "");
  const offCompact = official.replace(/\s+/g, "");
  if (offCompact.length >= 4 && subCompact === offCompact) {
    return true;
  }

  return false;
}

export function lookupOfficialGsa(
  rawId: string | null | undefined,
): OfficialGsaEntry | null {
  const gsaId = normalizeGsaId(rawId ?? "");
  if (!GSA_ID_REGEX.test(gsaId)) return null;

  const fullName = OFFICIAL_GSA_ROSTER[gsaId];
  if (!fullName) return null;

  return {
    gsaId,
    fullName,
    isForfeited: isForfeitedOfficialName(fullName),
  };
}
