"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Droplets,
  Lock,
  Sparkles,
  TreePine,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  CommunityBuzzTree,
  TREE_STAGES,
  getBuzzTreeStage,
} from "@/components/shared/CommunityBuzzTree";
import { SquadReferralButton } from "@/components/shared/SquadReferralButton";
import { FrameFlairBadge, UserAvatar } from "@/components/shared/UserAvatar";
import type { AvatarFrameId } from "@/lib/avatar-frames";
import { formatUniversityCompact } from "@/lib/universities";
import type { StoryLeaderboardRow } from "@/types/buzz";

export interface BuzzTreePageClientProps {
  initialTotalBuzzes: number;
  initialMyPoured?: number;
  topWaterers: Array<{
    uid: string;
    nickname: string;
    university: string;
    avatar_url: string | null;
    avatar_frame?: string | null;
    buzzCount: number;
  }>;
  topUniversities: Array<{
    rank: number;
    university: string;
    points: number;
    contributors: number;
  }>;
}

const LOCAL_POURED_KEY_PREFIX = "gsa_buzz_tree_poured_v1:";
const TREE_WATERER_SNAP_PREFIX = "gsa_buzz_tree_waterer_snap_v1:";
const TREE_UNI_SNAP_PREFIX = "gsa_buzz_tree_uni_snap_v1:";

interface SimpleRankSnap {
  ranks: Record<string, number>;
  lastDeltas: Record<string, number>;
}

function readSimpleRankSnap(key: string): SimpleRankSnap | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SimpleRankSnap>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      ranks: parsed.ranks ?? {},
      lastDeltas: parsed.lastDeltas ?? {},
    };
  } catch {
    return null;
  }
}

function writeSimpleRankSnap(key: string, snap: SimpleRankSnap): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(snap));
  } catch {
    // ignore storage errors
  }
}

export function BuzzTreePageClient({
  initialTotalBuzzes,
  initialMyPoured = 0,
  topWaterers,
  topUniversities,
}: BuzzTreePageClientProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { profile, prestige, equippedFrame, wallet, openStoryModal, showToast } =
    useAppShell();

  const [myPoured, setMyPoured] = useState<number>(() =>
    Math.max(initialMyPoured, prestige.treeFertilizerPoured ?? 0),
  );
  const [addedLocally, setAddedLocally] = useState(0);
  const [pourBurstKey, setPourBurstKey] = useState(0);
  const [lastPouredDelta, setLastPouredDelta] = useState(0);
  const [isPouring, setIsPouring] = useState(false);

  // Independent 5s tap-to-reveal ▲/▼ arrow states for Top Waterers vs Top Campuses
  const [watererDeltas, setWatererDeltas] = useState<Record<string, number>>({});
  const [campusDeltas, setCampusDeltas] = useState<Record<string, number>>({});
  const [showWatererArrows, setShowWatererArrows] = useState(false);
  const [showCampusArrows, setShowCampusArrows] = useState(false);
  const [watererQuietHint, setWatererQuietHint] = useState(false);
  const [campusQuietHint, setCampusQuietHint] = useState(false);

  const watererArrowTimerRef = useRef<number | null>(null);
  const campusArrowTimerRef = useRef<number | null>(null);
  const watererQuietTimerRef = useRef<number | null>(null);
  const campusQuietTimerRef = useRef<number | null>(null);

  const revealWatererArrows = useCallback((hasDeltas: boolean, showHint = true) => {
    if (watererArrowTimerRef.current !== null) {
      window.clearTimeout(watererArrowTimerRef.current);
      watererArrowTimerRef.current = null;
    }
    if (watererQuietTimerRef.current !== null) {
      window.clearTimeout(watererQuietTimerRef.current);
      watererQuietTimerRef.current = null;
    }
    if (hasDeltas) {
      setWatererQuietHint(false);
      setShowWatererArrows(true);
      watererArrowTimerRef.current = window.setTimeout(() => {
        setShowWatererArrows(false);
        watererArrowTimerRef.current = null;
      }, 5000);
    } else if (showHint) {
      setShowWatererArrows(false);
      setWatererQuietHint(true);
      watererQuietTimerRef.current = window.setTimeout(() => {
        setWatererQuietHint(false);
        watererQuietTimerRef.current = null;
      }, 2500);
    }
  }, []);

  const revealCampusArrows = useCallback((hasDeltas: boolean, showHint = true) => {
    if (campusArrowTimerRef.current !== null) {
      window.clearTimeout(campusArrowTimerRef.current);
      campusArrowTimerRef.current = null;
    }
    if (campusQuietTimerRef.current !== null) {
      window.clearTimeout(campusQuietTimerRef.current);
      campusQuietTimerRef.current = null;
    }
    if (hasDeltas) {
      setCampusQuietHint(false);
      setShowCampusArrows(true);
      campusArrowTimerRef.current = window.setTimeout(() => {
        setShowCampusArrows(false);
        campusArrowTimerRef.current = null;
      }, 5000);
    } else if (showHint) {
      setShowCampusArrows(false);
      setCampusQuietHint(true);
      campusQuietTimerRef.current = window.setTimeout(() => {
        setCampusQuietHint(false);
        campusQuietTimerRef.current = null;
      }, 2500);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (watererArrowTimerRef.current !== null) window.clearTimeout(watererArrowTimerRef.current);
      if (campusArrowTimerRef.current !== null) window.clearTimeout(campusArrowTimerRef.current);
      if (watererQuietTimerRef.current !== null) window.clearTimeout(watererQuietTimerRef.current);
      if (campusQuietTimerRef.current !== null) window.clearTimeout(campusQuietTimerRef.current);
    };
  }, []);

  // Hydrate monotonic local poured amount so reload never loses poured fertilizer
  useEffect(() => {
    try {
      const saved = Number(
        window.localStorage.getItem(`${LOCAL_POURED_KEY_PREFIX}${profile.uid}`) || 0,
      );
      const best = Math.max(
        saved || 0,
        initialMyPoured,
        prestige.treeFertilizerPoured ?? 0,
      );
      setMyPoured(best);
    } catch {
      // ignore
    }
  }, [profile.uid, initialMyPoured, prestige.treeFertilizerPoured]);

  // Every point earned across GSA Buzz fills the user's Fertilizer Tank!
  const totalEarnedPower = Math.max(
    wallet.weekly_buzz_more,
    wallet.season_buzz_more,
    (profile.total_supports_all_time ?? 0) * 10,
  );
  const pendingFertilizer = Math.max(0, totalEarnedPower - myPoured);
  const totalTreePower = Math.max(initialTotalBuzzes + addedLocally, myPoured);
  const currentStage = getBuzzTreeStage(totalTreePower);

  // Live reactive Top 10 Fertilizer Contributors leaderboard (moves immediately when you pour!)
  const liveWaterers = useMemo(() => {
    const map = new Map<
      string,
      {
        uid: string;
        nickname: string;
        university: string;
        avatar_url: string | null;
        avatar_frame?: string | null;
        buzzCount: number;
      }
    >();
    for (const w of topWaterers) {
      map.set(w.uid, { ...w });
    }
    const existingMe = map.get(profile.uid);
    const myDisplayScore = Math.max(existingMe?.buzzCount ?? 0, myPoured);
    if (myDisplayScore > 0) {
      map.set(profile.uid, {
        uid: profile.uid,
        nickname:
          profile.nickname || profile.email.split("@")[0] || "Ambassador",
        university: profile.university || "GSA Thailand",
        avatar_url: profile.avatar_url,
        avatar_frame: equippedFrame,
        buzzCount: myDisplayScore,
      });
    }
    return Array.from(map.values())
      .sort((a, b) => b.buzzCount - a.buzzCount)
      .slice(0, 10);
  }, [topWaterers, profile, equippedFrame, myPoured]);

  // Independent rank snapshot tracking for Top Waterers & Top Campuses
  useEffect(() => {
    if (!profile.uid || liveWaterers.length === 0) return;
    const key = `${TREE_WATERER_SNAP_PREFIX}${profile.uid}`;
    const prev = readSimpleRankSnap(key);
    const currRanks: Record<string, number> = Object.fromEntries(
      liveWaterers.map((w, idx) => [w.uid, idx + 1]),
    );
    if (!prev) {
      writeSimpleRankSnap(key, { ranks: currRanks, lastDeltas: {} });
      return;
    }
    const nextDeltas: Record<string, number> = {};
    let changed = false;
    for (const [uid, rank] of Object.entries(currRanks)) {
      const oldRank = prev.ranks[uid];
      if (typeof oldRank === "number" && oldRank !== rank) {
        nextDeltas[uid] = oldRank - rank;
        changed = true;
      }
    }
    const saved = changed ? nextDeltas : prev.lastDeltas;
    writeSimpleRankSnap(key, { ranks: currRanks, lastDeltas: saved });
    setWatererDeltas(saved);
    if (Object.keys(saved).length > 0) {
      revealWatererArrows(true, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.uid]);

  useEffect(() => {
    if (!profile.uid || topUniversities.length === 0) return;
    const key = `${TREE_UNI_SNAP_PREFIX}${profile.uid}`;
    const prev = readSimpleRankSnap(key);
    const currRanks: Record<string, number> = Object.fromEntries(
      topUniversities.map((u) => [u.university, u.rank]),
    );
    if (!prev) {
      writeSimpleRankSnap(key, { ranks: currRanks, lastDeltas: {} });
      return;
    }
    const nextDeltas: Record<string, number> = {};
    let changed = false;
    for (const [uni, rank] of Object.entries(currRanks)) {
      const oldRank = prev.ranks[uni];
      if (typeof oldRank === "number" && oldRank !== rank) {
        nextDeltas[uni] = oldRank - rank;
        changed = true;
      }
    }
    const saved = changed ? nextDeltas : prev.lastDeltas;
    writeSimpleRankSnap(key, { ranks: currRanks, lastDeltas: saved });
    setCampusDeltas(saved);
    if (Object.keys(saved).length > 0) {
      revealCampusArrows(true, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.uid]);

  const handlePourFertilizer = async () => {
    if (pendingFertilizer <= 0 || isPouring) return;
    setIsPouring(true);

    const delta = pendingFertilizer;
    const prevStage = getBuzzTreeStage(totalTreePower);
    const prevRankIdx = liveWaterers.findIndex((w) => w.uid === profile.uid);
    const prevRank = prevRankIdx >= 0 ? prevRankIdx + 1 : liveWaterers.length + 1;
    const prevRanksByUid: Record<string, number> = Object.fromEntries(
      liveWaterers.map((w, idx) => [w.uid, idx + 1]),
    );

    const nextMyPoured = myPoured + delta;
    const nextTreeTotal = totalTreePower + delta;
    const nextStage = getBuzzTreeStage(nextTreeTotal);

    setMyPoured(nextMyPoured);
    setAddedLocally((prev) => prev + delta);
    setLastPouredDelta(delta);
    setPourBurstKey((k) => k + 1);

    try {
      window.localStorage.setItem(
        `${LOCAL_POURED_KEY_PREFIX}${profile.uid}`,
        String(nextMyPoured),
      );
    } catch {
      // ignore
    }

    // Compute projected new rank for instant overtake celebration + live ▲/▼ arrows
    const nextRanked = [...liveWaterers.filter((w) => w.uid !== profile.uid), {
      uid: profile.uid,
      nickname: profile.nickname || profile.email.split("@")[0] || "Ambassador",
      university: profile.university || "GSA Thailand",
      avatar_url: profile.avatar_url,
      avatar_frame: equippedFrame,
      buzzCount: nextMyPoured,
    }]
      .sort((a, b) => b.buzzCount - a.buzzCount)
      .slice(0, 10);
    const nextRank = nextRanked.findIndex((w) => w.uid === profile.uid) + 1;

    const livePourDeltas: Record<string, number> = {};
    const nextRanksByUid: Record<string, number> = {};
    nextRanked.forEach((w, idx) => {
      const r = idx + 1;
      nextRanksByUid[w.uid] = r;
      const before = prevRanksByUid[w.uid];
      if (typeof before === "number" && before !== r) {
        livePourDeltas[w.uid] = before - r;
      }
    });
    if (Object.keys(livePourDeltas).length > 0) {
      setWatererDeltas(livePourDeltas);
      writeSimpleRankSnap(`${TREE_WATERER_SNAP_PREFIX}${profile.uid}`, {
        ranks: nextRanksByUid,
        lastDeltas: livePourDeltas,
      });
      revealWatererArrows(true, false);
    }

    if (nextStage.level > prevStage.level) {
      showToast(
        isTh
          ? `ต้นไม้โตเป็นขั้นที่ ${nextStage.level} (${nextStage.nameTh}) แล้ว! (+${delta.toLocaleString()} ปุ๋ย)`
          : `Buzz Tree evolved to Stage ${nextStage.level} (${nextStage.nameEn})!`,
        "success",
      );
    } else if (nextRank > 0 && nextRank < prevRank) {
      showToast(
        isTh
          ? `ใส่ปุ๋ย +${delta.toLocaleString()} พลัง! คุณแซงขึ้นอันดับ #${nextRank} นักใส่ปุ๋ยประจำรุ่นแล้ว`
          : `Poured +${delta.toLocaleString()} power — climbed to #${nextRank} contributor!`,
        "success",
      );
    } else {
      const target = nextStage.nextAt ?? 10000;
      const remaining = Math.max(0, target - nextTreeTotal);
      showToast(
        isTh
          ? remaining > 0
            ? `ใส่ปุ๋ย +${delta.toLocaleString()} พลังสำเร็จ · อีก ${remaining.toLocaleString()} จะถึง ${target.toLocaleString()} แล้ว!`
            : `ใส่ปุ๋ย +${delta.toLocaleString()} พลังสำเร็จ!`
          : `Poured +${delta.toLocaleString()} fertilizer power!`,
        "success",
      );
    }

    try {
      await fetch("/api/points/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ treeFertilizerPoured: nextMyPoured }),
      });
    } catch {
      // Local backup retains poured count
    } finally {
      window.setTimeout(() => setIsPouring(false), 450);
    }
  };

  const handleShareTreeWithTop10 = () => {
    const stageGoal = currentStage.nextAt ?? 10000;
    const remaining = Math.max(0, stageGoal - totalTreePower);
    const storyRows: StoryLeaderboardRow[] = liveWaterers.slice(0, 10).map((w, i) => ({
      rank: i + 1,
      name: w.nickname,
      subtitle: formatUniversityCompact(w.university, locale) || w.university,
      score: w.buzzCount,
      avatarUrl: w.avatar_url,
      isHighlight: w.uid === profile.uid,
    }));

    openStoryModal({
      kind: "LEADERBOARD",
      eyebrow: `BUZZ TREE · STAGE ${currentStage.level}/7`,
      headline: isTh
        ? `${totalTreePower.toLocaleString()} / ${stageGoal.toLocaleString()} พลังปุ๋ย`
        : `${totalTreePower.toLocaleString()} / ${stageGoal.toLocaleString()} Power`,
      subline: isTh
        ? remaining > 0
          ? `${currentStage.nameTh} · อีก ${remaining.toLocaleString()} จะโตขั้นที่ ${Math.min(7, currentStage.level + 1)}!`
          : `${currentStage.nameTh} · ฉันช่วยใส่ปุ๋ยไปแล้ว ${myPoured.toLocaleString()} พลัง`
        : `${currentStage.nameEn} · ${remaining.toLocaleString()} more to evolve!`,
      name: profile.nickname || profile.email.split("@")[0] || "GSA Ambassador",
      university: profile.university || "GSA Thailand",
      gsaId: profile.gsa_id,
      avatarUrl: profile.avatar_url,
      leaderboardRows: storyRows.length >= 2 ? storyRows : undefined,
      communityMembersCount: Math.max(prestige.totalMemberCount, liveWaterers.length),
      communityCampusesCount: topUniversities.length,
    });
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Clean Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <TreePine
              className="h-5 w-5 text-[#188038] stroke-[2]"
              aria-hidden="true"
            />
            <h1 className="thai-safe text-xl font-bold tracking-[-0.02em] text-[#0F172A] sm:text-2xl">
              {isTh ? "ต้นไม้พลัง Buzz Tree" : "Thailand Buzz Tree"}
            </h1>
            <span className="tabular-nums rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-xs font-bold text-[#137333]">
              Lv.{currentStage.level}/7
            </span>
          </div>
          <p className="thai-safe mt-1 text-xs text-[#64748B] sm:text-sm">
            {isTh
              ? "ทุกคะแนนที่คุณทำได้ใน GSA Buzz จะกลายเป็นปุ๋ย — กดใส่ปุ๋ยให้ต้นไม้โตไปด้วยกันทีละขั้น!"
              : "Every point you earn fills your fertilizer tank — pour it in to grow our tree stage by stage."}
          </p>
        </div>

        <Link
          href="/hub"
          className="taste-btn thai-safe inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
        >
          <Sparkles
            className="h-4 w-4 text-[#188038] stroke-[2]"
            aria-hidden="true"
          />
          <span>{isTh ? "ไปช่วยเพื่อนเก็บปุ๋ยเพิ่ม" : "Earn more fertilizer"}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </header>

      {/* Centerpiece Living Buzz Tree with Interactive Fertilizer Pour */}
      <CommunityBuzzTree
        totalBuzzes={totalTreePower}
        myBuzzCount={myPoured}
        userName={profile.nickname || profile.email.split("@")[0]}
        userUniversity={profile.university || undefined}
        userGsaId={profile.gsa_id || undefined}
        userAvatarUrl={profile.avatar_url}
        variant="full"
        pendingFertilizer={pendingFertilizer}
        lastPouredDelta={lastPouredDelta}
        pourBurstKey={pourBurstKey}
        isPouring={isPouring}
        onPourFertilizer={() => void handlePourFertilizer()}
        onShareStory={handleShareTreeWithTop10}
      />

      {/* Progressive Stage-by-Stage Growth Roadmap (Only shows current & immediate next goal — never 10,000!) */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="thai-safe text-sm font-bold text-[#0F172A]">
            {isTh
              ? "เส้นทางเติบโตทีละขั้น"
              : "Step-by-Step Growth"}
          </h2>
          <span className="tabular-nums text-xs font-semibold text-[#188038]">
            {isTh
              ? `ขั้นปัจจุบัน Lv.${currentStage.level} · เป้า ${(currentStage.nextAt ?? 10000).toLocaleString()}`
              : `Current Lv.${currentStage.level} · Goal ${(currentStage.nextAt ?? 10000).toLocaleString()}`}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {TREE_STAGES.filter(
            (st) => st.level <= Math.min(TREE_STAGES.length, currentStage.level + 1),
          ).map((st) => {
            const target = st.nextAt ?? 10000;
            const unlocked = totalTreePower >= st.min;
            const completed = totalTreePower >= target;
            const isCurrent = currentStage.level === st.level;
            return (
              <div
                key={st.level}
                className={`flex items-start justify-between gap-2 rounded-xl border p-3 transition-colors ${
                  isCurrent
                    ? "border-[#34A853] bg-[#F0FDF4]"
                    : completed
                      ? "border-[#BBF7D0] bg-[#FAFCFB]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] opacity-80"
                }`}
              >
                <div className="min-w-0">
                  <p className="tabular-nums text-[11px] font-semibold text-[#64748B]">
                    Lv.{st.level} ·{" "}
                    {isTh
                      ? `เป้า ${target.toLocaleString()} พลัง`
                      : `Goal ${target.toLocaleString()}`}
                  </p>
                  <p className="thai-safe truncate text-xs font-bold text-[#0F172A]">
                    {isTh ? st.nameTh : st.nameEn}
                  </p>
                </div>
                {completed ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#188038]"
                    aria-hidden="true"
                  />
                ) : unlocked ? (
                  <span className="shrink-0 rounded-full bg-[#188038] px-2 py-0.5 text-[10px] font-bold text-white">
                    {isTh ? "กำลังไต่" : "Active"}
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#64748B]">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    <span>{isTh ? "ขั้นถัดไป" : "Next"}</span>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Two-column Community Contributors: Top Fertilizer Contributors + Top Campuses */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section
          onClick={() =>
            revealWatererArrows(Object.keys(watererDeltas).length > 0)
          }
          title={
            isTh
              ? "แตะตารางนี้เพื่อดูลูกศรอันดับขึ้น/ลงล่าสุด (5 วินาที)"
              : "Tap this table to peek at recent rank-shift arrows (5s)"
          }
          className="flex touch-manipulation cursor-pointer flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="thai-safe inline-flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Droplets
                className="h-4 w-4 text-[#188038]"
                aria-hidden="true"
              />
              <span>
                {isTh ? "นักใส่ปุ๋ยประจำรุ่น (Top 10)" : "Top Fertilizer Contributors"}
              </span>
            </h2>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                revealWatererArrows(Object.keys(watererDeltas).length > 0);
              }}
              className="tabular-nums touch-manipulation cursor-pointer rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#475569] hover:bg-[#F1F5F9]"
            >
              {watererQuietHint
                ? isTh
                  ? "อันดับคงที่ล่าสุด"
                  : "No recent shifts"
                : isTh
                  ? "ดูอันดับขยับ ▲▼"
                  : "Shifts ▲▼"}
            </button>
          </div>

          {liveWaterers.length === 0 ? (
            <p className="thai-safe text-xs text-[#64748B]">
              {isTh
                ? "กดใส่ปุ๋ยด้านบนเพื่อเป็นคนแรกบนตารางนักใส่ปุ๋ยประจำรุ่น!"
                : "Pour your first fertilizer above to lead the contributor board!"}
            </p>
          ) : (
            <ul className="flex flex-col gap-2" role="list">
              {liveWaterers.map((w, idx) => {
                const isSelf = w.uid === profile.uid;
                const frameId = isSelf
                  ? equippedFrame
                  : ((w.avatar_frame as AvatarFrameId | undefined) ?? "none");
                const delta = watererDeltas[w.uid] ?? 0;
                return (
                  <li
                    key={w.uid}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                      isSelf
                        ? "border-[#34A853]/50 bg-[#F0FDF4]"
                        : "border-[#F1F5F9] bg-[#F8FAFC]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex min-w-[28px] flex-col items-center gap-0.5">
                        <span className="tabular-nums text-xs font-bold text-[#64748B]">
                          #{idx + 1}
                        </span>
                        {showWatererArrows && delta !== 0 ? (
                          <span
                            className={`gsa-card-rise tabular-nums rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none ${
                              delta > 0
                                ? "bg-[#E6F4EA] text-[#137333]"
                                : "bg-[#FCE8E6] text-[#C5221F]"
                            }`}
                          >
                            {delta > 0 ? `▲ +${delta}` : `▼ ${delta}`}
                          </span>
                        ) : null}
                      </div>
                      <UserAvatar
                        src={w.avatar_url}
                        name={w.nickname}
                        size="sm"
                        frame={frameId}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="thai-safe truncate text-xs font-bold text-[#0F172A]">
                            {w.nickname}
                          </p>
                          <FrameFlairBadge
                            frame={frameId}
                            seatNumber={isSelf ? prestige.foundingSeatNumber : null}
                            locale={locale}
                          />
                        </div>
                        <p className="thai-safe truncate text-[11px] text-[#64748B]">
                          {formatUniversityCompact(w.university, locale) ||
                            w.university}
                        </p>
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-xs font-bold text-[#137333]">
                      +{w.buzzCount.toLocaleString()}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          onClick={() =>
            revealCampusArrows(Object.keys(campusDeltas).length > 0)
          }
          title={
            isTh
              ? "แตะตารางนี้เพื่อดูลูกศรอันดับขึ้น/ลงล่าสุด (5 วินาที)"
              : "Tap this table to peek at recent rank-shift arrows (5s)"
          }
          className="flex touch-manipulation cursor-pointer flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="thai-safe inline-flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Building2
                className="h-4 w-4 text-[#1A73E8]"
                aria-hidden="true"
              />
              <span>
                {isTh ? "มหาลัยที่ช่วยกันมากสุด" : "Top Contributing Campuses"}
              </span>
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  revealCampusArrows(Object.keys(campusDeltas).length > 0);
                }}
                className="thai-safe touch-manipulation cursor-pointer rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#475569] hover:bg-[#F1F5F9]"
              >
                {campusQuietHint
                  ? isTh
                    ? "อันดับคงที่ล่าสุด"
                    : "No recent shifts"
                  : isTh
                    ? "ดูอันดับขยับ ▲▼"
                    : "Shifts ▲▼"}
              </button>
              <Link
                href="/community"
                onClick={(e) => e.stopPropagation()}
                className="thai-safe text-xs font-semibold text-[#1A73E8] hover:underline"
              >
                {isTh ? "ดูทั้งหมด →" : "All →"}
              </Link>
            </div>
          </div>

          {topUniversities.length === 0 ? (
            <p className="thai-safe text-xs text-[#64748B]">
              {isTh ? "กำลังรวบรวมคะแนนมหาวิทยาลัย" : "Gathering campus totals"}
            </p>
          ) : (
            <ul className="flex flex-col gap-2" role="list">
              {topUniversities.map((u) => {
                const delta = campusDeltas[u.university] ?? 0;
                return (
                  <li
                    key={u.university}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-[#0F172A] ring-1 ring-[#E2E8F0]">
                          {u.rank}
                        </span>
                        {showCampusArrows && delta !== 0 ? (
                          <span
                            className={`gsa-card-rise tabular-nums rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none ${
                              delta > 0
                                ? "bg-[#E6F4EA] text-[#137333]"
                                : "bg-[#FCE8E6] text-[#C5221F]"
                            }`}
                          >
                            {delta > 0 ? `▲ +${delta}` : `▼ ${delta}`}
                          </span>
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="thai-safe truncate text-xs font-semibold text-[#0F172A]">
                          {formatUniversityCompact(u.university, locale) ||
                            u.university}
                        </p>
                        <p className="tabular-nums text-[11px] text-[#64748B]">
                          {u.contributors} {isTh ? "คนช่วยกัน" : "contributors"}
                        </p>
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 text-xs font-bold text-[#1A73E8]">
                      {u.points.toLocaleString()} pts
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="pt-2" onClick={(e) => e.stopPropagation()}>
            <SquadReferralButton variant="banner" />
          </div>
        </section>
      </div>
    </div>
  );
}
