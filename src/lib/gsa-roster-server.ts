import { GSA_ID_REGEX, normalizeGsaId } from "@/lib/buzz";
import {
  OFFICIAL_GSA_SOURCE_URL,
  isForfeitedOfficialName,
  lookupOfficialGsa,
  matchesOfficialRosterName,
  normalizeThaiOfficialName,
  type OfficialGsaEntry,
} from "@/lib/gsa-roster";

const LIVE_CACHE_TTL_MS = 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_FAILURES = 6;

let liveRosterCache: {
  fetchedAt: number;
  entries: Map<string, string>;
} | null = null;

// Per-user sliding window tracker to block brute-force guessing of GSA IDs / names
const failedAttemptsByUser = new Map<string, number[]>();

export function checkVerificationRateLimit(userId: string): {
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const prev = (failedAttemptsByUser.get(userId) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
  );
  failedAttemptsByUser.set(userId, prev);

  if (prev.length >= RATE_LIMIT_MAX_FAILURES) {
    const oldest = prev[0] ?? now;
    const retryAfterSeconds = Math.max(
      30,
      Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000),
    );
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSeconds,
    };
  }

  return {
    allowed: true,
    remainingAttempts: Math.max(0, RATE_LIMIT_MAX_FAILURES - prev.length),
    retryAfterSeconds: 0,
  };
}

export function recordVerificationFailure(userId: string): number {
  const now = Date.now();
  const prev = (failedAttemptsByUser.get(userId) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
  );
  prev.push(now);
  failedAttemptsByUser.set(userId, prev);
  return Math.max(0, RATE_LIMIT_MAX_FAILURES - prev.length);
}

export function clearVerificationFailures(userId: string): void {
  failedAttemptsByUser.delete(userId);
}

function decodeBasicEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ");
}

async function fetchLiveRoster(): Promise<Map<string, string> | null> {
  if (
    liveRosterCache &&
    Date.now() - liveRosterCache.fetchedAt < LIVE_CACHE_TTL_MS
  ) {
    return liveRosterCache.entries;
  }

  try {
    const response = await fetch(OFFICIAL_GSA_SOURCE_URL, {
      headers: { Accept: "text/html" },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!response.ok) return null;

    const buffer = await response.arrayBuffer();
    const html = new TextDecoder("utf-8").decode(buffer);
    const rowRegex =
      /<tr>\s*<td>(GSATHB\d{4})<\/td>\s*<td>([^<]+)<\/td>\s*<\/tr>/gi;
    const entries = new Map<string, string>();

    for (const match of html.matchAll(rowRegex)) {
      const id = match[1].trim().toUpperCase();
      const name = decodeBasicEntities(match[2]).replace(/\s+/g, " ").trim();
      if (id && name) {
        entries.set(id, name);
      }
    }

    if (entries.size >= 500) {
      liveRosterCache = { fetchedAt: Date.now(), entries };
      return entries;
    }

    return null;
  } catch {
    return null;
  }
}

export type OfficialGsaLookupResult =
  | { status: "active"; entry: OfficialGsaEntry }
  | { status: "forfeited"; gsaId: string }
  | { status: "not_found" };

/**
 * Resolves an official GSA Batch 2 ID on the server and explicitly blocks
 * forfeited/unconfirmed seats ("ไม่ยืนยันตัวตนภายในเวลาที่กำหนด").
 */
export async function verifyOfficialGsaStatusServer(
  rawId: string,
): Promise<OfficialGsaLookupResult> {
  const gsaId = normalizeGsaId(rawId ?? "");
  if (!GSA_ID_REGEX.test(gsaId)) return { status: "not_found" };

  const staticHit = lookupOfficialGsa(gsaId);
  if (staticHit) {
    if (staticHit.isForfeited) {
      return { status: "forfeited", gsaId };
    }
    return { status: "active", entry: staticHit };
  }

  const liveEntries = await fetchLiveRoster();
  if (!liveEntries) return { status: "not_found" };

  const liveName = liveEntries.get(gsaId);
  if (!liveName) return { status: "not_found" };

  if (isForfeitedOfficialName(liveName)) {
    return { status: "forfeited", gsaId };
  }

  return {
    status: "active",
    entry: { gsaId, fullName: liveName, isForfeited: false },
  };
}

export async function verifyOfficialGsaServer(
  rawId: string,
): Promise<OfficialGsaEntry | null> {
  const res = await verifyOfficialGsaStatusServer(rawId);
  return res.status === "active" ? res.entry : null;
}

/**
 * Evaluates secondary trust signals from the authenticated Google account
 * (Thai display name match or verified academic email domain `.ac.th` / `.edu`)
 * for Owner security audit logs without locking out legitimate Gmail users.
 */
export function evaluateGoogleIdentityAffinity(params: {
  googleFullName?: string | null;
  googleEmail?: string | null;
  officialFullName: string;
}): {
  googleNameMatched: boolean;
  academicEmailDomain?: string;
  identityMethod: "roster_name_and_google" | "roster_name_verified";
} {
  const email = String(params.googleEmail ?? "").trim().toLowerCase();
  const domainMatch = email.match(/@([a-z0-9.-]+)$/);
  const domain = domainMatch?.[1] ?? "";
  const isAcademicDomain =
    domain.endsWith(".ac.th") ||
    domain.endsWith(".edu") ||
    domain.endsWith(".edu.au") ||
    domain.endsWith(".edu.sg") ||
    domain.endsWith(".ac.uk") ||
    domain.endsWith(".ac.jp") ||
    domain.endsWith(".ac.kr") ||
    domain.endsWith(".edu.cn") ||
    domain.endsWith(".edu.hk") ||
    domain.endsWith(".edu.tw") ||
    domain.endsWith(".edu.my");

  const googleName = String(params.googleFullName ?? "").trim();
  const normGoogle = normalizeThaiOfficialName(googleName);
  const normOfficial = normalizeThaiOfficialName(params.officialFullName);
  const officialTokens = normOfficial.split(/\s+/).filter(Boolean);

  const googleNameMatched = Boolean(
    normGoogle &&
      (matchesOfficialRosterName(googleName, params.officialFullName) ||
        (officialTokens.length >= 1 &&
          officialTokens[0].length >= 3 &&
          normGoogle.includes(officialTokens[0]))),
  );

  return {
    googleNameMatched,
    academicEmailDomain: isAcademicDomain ? domain : undefined,
    identityMethod:
      googleNameMatched || isAcademicDomain
        ? "roster_name_and_google"
        : "roster_name_verified",
  };
}

export { matchesOfficialRosterName, normalizeThaiOfficialName };
