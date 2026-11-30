import {
  OFFICIAL_GSA_COUNT,
  OFFICIAL_GSA_ROSTER,
  OFFICIAL_GSA_SOURCE_URL,
} from "@/data/official-gsa-roster";
import { GSA_ID_REGEX, normalizeGsaId } from "@/lib/buzz";

export interface OfficialGsaEntry {
  gsaId: string;
  fullName: string;
}

export { OFFICIAL_GSA_COUNT, OFFICIAL_GSA_SOURCE_URL };

export function lookupOfficialGsa(
  rawId: string | null | undefined,
): OfficialGsaEntry | null {
  const gsaId = normalizeGsaId(rawId ?? "");
  if (!GSA_ID_REGEX.test(gsaId)) return null;

  const fullName = OFFICIAL_GSA_ROSTER[gsaId];
  if (!fullName) return null;

  return { gsaId, fullName };
}
