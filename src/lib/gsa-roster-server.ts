import { GSA_ID_REGEX, normalizeGsaId } from "@/lib/buzz";
import {
  OFFICIAL_GSA_SOURCE_URL,
  lookupOfficialGsa,
  type OfficialGsaEntry,
} from "@/lib/gsa-roster";

const LIVE_CACHE_TTL_MS = 60 * 60 * 1000;

let liveRosterCache: {
  fetchedAt: number;
  entries: Map<string, string>;
} | null = null;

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

export async function verifyOfficialGsaServer(
  rawId: string,
): Promise<OfficialGsaEntry | null> {
  const gsaId = normalizeGsaId(rawId ?? "");
  if (!GSA_ID_REGEX.test(gsaId)) return null;

  const staticHit = lookupOfficialGsa(gsaId);
  if (staticHit) return staticHit;

  const liveEntries = await fetchLiveRoster();
  if (!liveEntries) return null;

  const liveName = liveEntries.get(gsaId);
  if (!liveName) return null;

  return { gsaId, fullName: liveName };
}
