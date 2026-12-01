import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  GSA_ID_REGEX,
  getBangkokDateString,
  normalizeGsaId,
} from "@/lib/buzz";
import { extractGsaUserMeta } from "@/lib/gsa-meta";
import {
  SCOUT_DAILY_BOUNTY_BONUS,
  SCOUT_UNLOCK_POINTS,
  getActiveOfficialRosterIds,
  isDailyWantedCode,
  parseGsaSlotNumber,
  pickFeaturedDailyWantedIds,
} from "@/lib/mystery-dex";
import { fetchAllPublicUsers } from "@/lib/public-users";
import { computeUnifiedScoringSnapshot } from "@/lib/scoring";
import {
  MysteryDexClient,
  type CampusSosSummary,
  type MysteryDexSlot,
  type MysteryScoutLeader,
} from "@/components/dex/MysteryDexClient";

export const dynamic = "force-dynamic";

function getBangkokDateFromIso(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "";
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(dt);
    const y = parts.find((p) => p.type === "year")?.value ?? "";
    const m = parts.find((p) => p.type === "month")?.value ?? "";
    const d = parts.find((p) => p.type === "day")?.value ?? "";
    return y && m && d ? `${y}-${m}-${d}` : "";
  } catch {
    return "";
  }
}

export default async function MysteryDexPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const bangkokDate = getBangkokDateString();
  const [publicUsers, scoringSnap] = await Promise.all([
    fetchAllPublicUsers(supabase).catch(() => ({
      rows: [],
      avatarByUid: {} as Record<string, string>,
    })),
    computeUnifiedScoringSnapshot(supabase, user.id).catch(() => null),
  ]);

  const rows = publicUsers.rows;

  // Chronological join order for Founding 100 seats
  const foundingSeatByUid = new Map<string, number>();
  [...rows]
    .filter((r) => typeof r.uid === "string" && r.uid.trim().length > 0)
    .sort((a, b) => {
      const ta = Date.parse(String(a.created_at ?? "")) || Number.MAX_SAFE_INTEGER;
      const tb = Date.parse(String(b.created_at ?? "")) || Number.MAX_SAFE_INTEGER;
      return ta - tb;
    })
    .slice(0, 100)
    .forEach((r, idx) => {
      const uid = String(r.uid ?? "");
      if (uid) foundingSeatByUid.set(uid, idx + 1);
    });

  interface JoinedUserRecord {
    uid: string;
    gsaId: string;
    nickname: string;
    university: string;
    avatarUrl: string | null;
    avatarFrame: string;
    foundingSeatNumber: number | null;
    referredBy: string | null;
    referredDate: string | null;
    createdAt: string | null;
  }

  const joinedByGsaId = new Map<string, JoinedUserRecord>();
  const unlockedTodayGsaIds = new Set<string>();

  for (const r of rows) {
    const uid = String(r.uid ?? "").trim();
    const gsaId = normalizeGsaId(String(r.gsa_id ?? ""));
    if (!uid || !gsaId || !GSA_ID_REGEX.test(gsaId)) continue;
    const meta = extractGsaUserMeta(r.social_links);
    const createdAt =
      typeof r.created_at === "string" && r.created_at ? r.created_at : null;

    if (getBangkokDateFromIso(createdAt) === bangkokDate) {
      unlockedTodayGsaIds.add(gsaId);
    }

    const rawAvatar =
      typeof r.avatar_url === "string" && r.avatar_url.trim().length > 0
        ? r.avatar_url.trim()
        : (publicUsers.avatarByUid[uid] ?? null);

    joinedByGsaId.set(gsaId, {
      uid,
      gsaId,
      nickname: String(r.nickname ?? "Ambassador").trim() || "Ambassador",
      university: String(r.university ?? "").trim(),
      avatarUrl: rawAvatar,
      avatarFrame: meta.equippedFrame ?? "none",
      foundingSeatNumber: foundingSeatByUid.get(uid) ?? null,
      referredBy: meta.referredBy ? normalizeGsaId(meta.referredBy) : null,
      referredDate: meta.referredDate ?? null,
      createdAt,
    });
  }

  // Merge active official Batch 2 codes + any already-joined official code
  // PRIVACY GUARANTEE: NEVER read or serialize unjoined real names to the client.
  const activeIdSet = new Set<string>(getActiveOfficialRosterIds());
  for (const joinedId of joinedByGsaId.keys()) {
    activeIdSet.add(joinedId);
  }
  const allRosterIds = Array.from(activeIdSet).sort(
    (a, b) => parseGsaSlotNumber(a) - parseGsaSlotNumber(b),
  );

  const unlockedGsaIds = new Set<string>(joinedByGsaId.keys());
  const dailyWantedIds = pickFeaturedDailyWantedIds(
    bangkokDate,
    unlockedGsaIds,
    unlockedTodayGsaIds,
    3,
  );
  const dailyWantedSet = new Set(dailyWantedIds);

  // Tally verified scout credits symmetrically
  const scoutStatsMap = new Map<
    string,
    {
      gsaId: string;
      uid: string;
      nickname: string;
      university: string;
      avatarUrl: string | null;
      avatarFrame: string;
      foundingSeatNumber: number | null;
      recruitCount: number;
      bountyCount: number;
      pointsEarned: number;
    }
  >();

  for (const member of joinedByGsaId.values()) {
    const refId = member.referredBy;
    if (!refId || refId === member.gsaId) continue;
    const scout = joinedByGsaId.get(refId);
    if (!scout || scout.uid === member.uid) continue;

    const isBounty = isDailyWantedCode(member.gsaId, member.referredDate);
    const pts =
      SCOUT_UNLOCK_POINTS + (isBounty ? SCOUT_DAILY_BOUNTY_BONUS : 0);

    const prev = scoutStatsMap.get(scout.uid) ?? {
      gsaId: scout.gsaId,
      uid: scout.uid,
      nickname: scout.nickname,
      university: scout.university,
      avatarUrl: scout.avatarUrl,
      avatarFrame: scout.avatarFrame,
      foundingSeatNumber: scout.foundingSeatNumber,
      recruitCount: 0,
      bountyCount: 0,
      pointsEarned: 0,
    };
    prev.recruitCount += 1;
    if (isBounty) prev.bountyCount += 1;
    prev.pointsEarned += pts;
    scoutStatsMap.set(scout.uid, prev);
  }

  const topScouts: MysteryScoutLeader[] = Array.from(scoutStatsMap.values())
    .sort(
      (a, b) =>
        b.pointsEarned - a.pointsEarned ||
        b.recruitCount - a.recruitCount ||
        a.nickname.localeCompare(b.nickname),
    )
    .slice(0, 10)
    .map((s, idx) => ({ ...s, rank: idx + 1 }));

  const myScout = scoutStatsMap.get(user.id);

  // Live Campus SOS data for competitive scarcity recruitment
  let campusSos: CampusSosSummary | null = null;
  if (scoringSnap && scoringSnap.topUniversities.length > 0) {
    const unis = scoringSnap.topUniversities;
    const myUni = unis.find((u) => u.is_my_university);
    if (myUni) {
      const aboveUni = myUni.rank > 1 ? unis[myUni.rank - 2] : null;
      const leaderUni = unis[0];
      campusSos = {
        university: myUni.university,
        rank: myUni.rank,
        points: myUni.weekly_buzz_more,
        contributors: myUni.contributor_count,
        gapToAbove: aboveUni
          ? Math.max(1, aboveUni.weekly_buzz_more - myUni.weekly_buzz_more)
          : 0,
        aboveUniversity: aboveUni?.university ?? null,
        gapToFirst:
          myUni.rank > 1
            ? Math.max(1, leaderUni.weekly_buzz_more - myUni.weekly_buzz_more)
            : 0,
        activeCampusesCount: unis.length,
      };
    }
  }

  // Build sanitized slots — locked slots contain zero personal name data
  const slots: MysteryDexSlot[] = allRosterIds.map((gsaId) => {
    const slotNumber = parseGsaSlotNumber(gsaId);
    const joined = joinedByGsaId.get(gsaId);
    const isDailyWanted = dailyWantedSet.has(gsaId);

    if (!joined) {
      return {
        gsaId,
        slotNumber,
        isUnlocked: false,
        isDailyWanted,
      };
    }

    const validScout =
      joined.referredBy && joined.referredBy !== joined.gsaId
        ? joinedByGsaId.get(joined.referredBy) ?? null
        : null;
    const isBountyUnlock = Boolean(
      validScout && isDailyWantedCode(joined.gsaId, joined.referredDate),
    );

    return {
      gsaId,
      slotNumber,
      isUnlocked: true,
      isDailyWanted,
      uid: joined.uid,
      nickname: joined.nickname,
      university: joined.university,
      avatarUrl: joined.avatarUrl,
      avatarFrame: joined.avatarFrame,
      foundingSeatNumber: joined.foundingSeatNumber,
      discoveredByGsaId: validScout?.gsaId ?? null,
      discoveredByNickname: validScout?.nickname ?? null,
      isBountyUnlock,
      unlockedToday: unlockedTodayGsaIds.has(gsaId),
    };
  });

  return (
    <MysteryDexClient
      slots={slots}
      dailyWantedIds={dailyWantedIds}
      topScouts={topScouts}
      myRecruitCount={myScout?.recruitCount ?? 0}
      myScoutPoints={myScout?.pointsEarned ?? 0}
      bangkokDate={bangkokDate}
      campusSos={campusSos}
    />
  );
}
