"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Droplets, Lock, Share2, TreePine } from "lucide-react";
import { M3eButton } from "@m3e/react/button";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import styles from "./BuzzTreePageClient.module.css";
import { BUZZ_TREE_GOAL } from "@/components/shared/CommunityBuzzTree";
import { SquadReferralButton } from "@/components/shared/SquadReferralButton";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { runRewardAction } from "@/lib/rewards-client";
import { useAppShell } from "@/components/shell/AppShellContext";
import { useLocale } from "@/components/i18n/LocaleContext";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import { formatUniversityCompact } from "@/lib/universities";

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

const ROADMAP = [
  { min: 0, goal: 100, th: "เมล็ดพันธุ์ GSA", en: "GSA Seedling", hintTh: "เมล็ดพันธุ์เริ่มเติบโตเมื่อทุกคนช่วยกัน", hintEn: "Every Buzz helps the seed wake up." },
  { min: 100, goal: 250, th: "ต้นกล้าพลังผึ้ง", en: "Buzz Sprout", hintTh: "ต้นกล้าแรกเริ่มแตกใบอ่อน", hintEn: "The first leaves are starting to show." },
  { min: 250, goal: 500, th: "ต้นอ่อนแตกกิ่ง", en: "Growing Sapling", hintTh: "ต้นอ่อนกำลังแตกกิ่งก้าน", hintEn: "The sapling is spreading its branches." },
  { min: 500, goal: 1_000, th: "ต้นไม้ผลิดอกทอง", en: "Golden Blossom", hintTh: "ดอกไม้สีทองเริ่มบานในสวน", hintEn: "Golden blossoms are opening across the grove." },
  { min: 1_000, goal: 2_500, th: "ต้นไม้รังผึ้งทอง", en: "Honeycomb Grove", hintTh: "รังผึ้งทองคำและฝูงผึ้งช่วยกันดันฟีดทั้งประเทศ", hintEn: "Golden honeycombs and busy bees lift creator clips across the country." },
  { min: 2_500, goal: 5_000, th: "พฤกษาแอมบาสเดอร์", en: "Grand Ambassador Tree", hintTh: "พลังจากทุกมหาลัยกำลังรวมกันเป็นผืนป่าใหญ่", hintEn: "Support from every campus is building one great forest." },
  { min: 5_000, goal: BUZZ_TREE_GOAL, th: "ต้นไม้ยักษ์ GSA 10K", en: "World Tree 10K", hintTh: "ต้นไม้ยักษ์กำลังเข้าใกล้เป้าหมายของชาว GSA", hintEn: "The World Tree is nearing the GSA community goal." },
] as const;

function BuzzTreeGameArt({ level }: { level: number }) {
  return (
    <svg viewBox="0 0 420 300" className="relative z-10 w-full max-w-[390px] select-none" aria-hidden="true">
      <ellipse cx="210" cy="254" rx="103" ry="14" fill="#245b3c" opacity="0.24" />
      <path d="M193 246c8-37 7-68 4-103l27-4c-3 40 0 72 13 109Z" fill="#9b6847" />
      <path d="m207 190-55-48m63 40 48-58m-52 20-3-54" fill="none" stroke="#9b6847" strokeWidth="14" strokeLinecap="round" />
      {level === 1 ? (
        <g>
          <path d="M210 111c-35-24-62-1-36 26 12 12 26 11 36 0m12-22c31-26 58-5 35 22-11 13-25 14-37 4" fill="#238a48" />
          <path d="M214 119v25" stroke="#9b6847" strokeWidth="5" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <circle cx="155" cy="121" r="53" fill="#26964f" />
          <circle cx="206" cy="83" r="60" fill="#31a85a" />
          <circle cx="265" cy="117" r="54" fill="#238e49" />
          <circle cx="177" cy="157" r="47" fill="#248f4a" />
          <circle cx="231" cy="154" r="49" fill="#2a9d51" />
          <ellipse cx="172" cy="104" rx="16" ry="7" fill="#54b96b" opacity="0.6" />
          <ellipse cx="239" cy="118" rx="16" ry="7" fill="#54b96b" opacity="0.6" />
          {level >= 4 ? (
            <g fill="#ffd34e" stroke="#e1a92e" strokeWidth="2">
              <circle cx="153" cy="116" r="7" /><circle cx="199" cy="91" r="7" />
              <circle cx="250" cy="123" r="7" /><circle cx="184" cy="158" r="7" />
              <circle cx="229" cy="145" r="7" />
            </g>
          ) : null}
          {level >= 5 ? <path d="m263 158 11-8 11 8v14l-11 8-11-8Z" fill="#ffbd38" stroke="#df9824" strokeWidth="3" /> : null}
          {level >= 7 ? <path d="m193 38 10-23 12 19 16-15 7 27Z" fill="#ffd34e" stroke="#e1a92e" strokeWidth="3" strokeLinejoin="round" /> : null}
        </g>
      )}
      <g transform="translate(104 121) rotate(-12)">
        <ellipse cx="11" cy="3" rx="7" ry="5" fill="#fff" opacity="0.9" />
        <ellipse cx="23" cy="3" rx="7" ry="5" fill="#fff" opacity="0.9" />
        <rect x="5" y="9" width="27" height="15" rx="7.5" fill="#ffc83d" />
        <path d="M14 10v13m9-13v13" stroke="#463319" strokeWidth="4" />
        <circle cx="34" cy="16" r="2" fill="#463319" />
      </g>
      {level >= 3 ? (
        <g transform="translate(285 89) rotate(14)">
          <ellipse cx="11" cy="3" rx="7" ry="5" fill="#fff" opacity="0.9" />
          <ellipse cx="23" cy="3" rx="7" ry="5" fill="#fff" opacity="0.9" />
          <rect x="5" y="9" width="27" height="15" rx="7.5" fill="#ffc83d" />
          <path d="M14 10v13m9-13v13" stroke="#463319" strokeWidth="4" />
          <circle cx="34" cy="16" r="2" fill="#463319" />
        </g>
      ) : null}
      {level >= 6 ? <path d="M114 224c13-18 29-18 42-2-5 21-25 27-42 2Zm163-7c14-18 30-15 40 2-8 19-27 23-40-2Z" fill="#329956" /> : null}
    </svg>
  );
}

export function BuzzTreePageClient({ initialTotalBuzzes, initialMyPoured = 0, topWaterers, topUniversities }: BuzzTreePageClientProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { profile, equippedFrame, wallet, openStoryModal, showToast } = useAppShell();
  const myBuzzCount = Math.max(wallet.weekly_buzz_earned, wallet.daily_buzz_count, profile.total_supports_all_time ?? 0);
  const [myPoured, setMyPoured] = useState(initialMyPoured);
  const [addedLocally, setAddedLocally] = useState(0);
  const [isPouring, setIsPouring] = useState(false);
  const totalEarnedPower = Math.max(
    wallet.weekly_buzz_more,
    wallet.season_buzz_more,
    (profile.total_supports_all_time ?? 0) * 10,
  );
  const pendingFertilizer = Math.max(0, totalEarnedPower - myPoured);
  const totalBuzzes = Math.max(initialTotalBuzzes + addedLocally, myBuzzCount, myPoured);
  const stageIndex = ROADMAP.reduce((selected, item, index) => (totalBuzzes >= item.min ? index : selected), 0);
  const stageInfo = ROADMAP[stageIndex]!;
  const stage = { level: stageIndex + 1, min: stageInfo.min, next: stageInfo.goal, th: stageInfo.th, en: stageInfo.en };
  const nextStage = ROADMAP[Math.min(stageIndex + 1, ROADMAP.length - 1)]!;
  const stageProgress = Math.min(100, Math.max(0, ((totalBuzzes - stage.min) / Math.max(1, stage.next - stage.min)) * 100));
  const growthToNext = Math.max(0, stage.next - totalBuzzes);
  const stageHint = isTh ? stageInfo.hintTh : stageInfo.hintEn;

  function shareTree() {
    openStoryModal({
      kind: "LEADERBOARD",
      eyebrow: `BUZZ TREE · STAGE ${stage.level}/7`,
      headline: `${totalBuzzes.toLocaleString()} / ${BUZZ_TREE_GOAL.toLocaleString()}`,
      subline: isTh
        ? `${stage.th} · ฉันช่วยส่งแล้ว ${myBuzzCount} Buzz`
        : `${stage.en} · I sent ${myBuzzCount} Buzzes`,
      name: profile.nickname || profile.email.split("@")[0] || "GSA Ambassador",
      university: profile.university || "GSA Batch 2 Thailand",
      gsaId: profile.gsa_id ?? undefined,
      avatarUrl: profile.avatar_url ?? null,
    });
  }

  useEffect(() => {
    setMyPoured(initialMyPoured);
    setAddedLocally(0);
  }, [initialMyPoured, initialTotalBuzzes]);

  async function handlePourFertilizer() {
    if (pendingFertilizer <= 0 || isPouring) return;
    setIsPouring(true);
    try {
      const result = await runRewardAction("pour_tree");
      setMyPoured(result.poured);
      setAddedLocally((current) => current + result.added);
      if (result.added > 0) {
        showToast(
          isTh ? `เติมพลังให้ต้นไม้ +${result.added.toLocaleString()} แต้มแล้ว` : `Buzz Tree grew by ${result.added.toLocaleString()} power`,
          "success",
        );
      }
    } catch {
      showToast(isTh ? "เติมปุ๋ยไม่สำเร็จ กรุณาลองอีกครั้ง" : "Could not add fertilizer. Try again.", "error");
    } finally {
      setIsPouring(false);
    }
  }

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="tree-title">
        <div className={styles.garden}>
          <header className={styles.gardenHeader}>
            <h1 id="tree-title">Buzz Tree</h1>
            <p>{isTh ? "สวนของชาว GSA" : "The GSA community garden"}</p>
          </header>
          <div className={styles.landscape} aria-hidden="true">
            <div className={styles.sun} />
            <div className={styles.hill} />
            <div className={styles.meadow} />
          </div>
          <div className={styles.treeArt}>
            <BuzzTreeGameArt level={stage.level} />
          </div>
          <div className={styles.stageLabel}>
            <TreePine size={18} aria-hidden="true" />
            <span>Lv. {stage.level} · {isTh ? stage.th : stage.en}</span>
          </div>
        </div>

        <div className={styles.controls}>
          <section className={styles.growth} aria-labelledby="tree-stage-title">
            <h2 id="tree-stage-title">{isTh ? "พลังต้นไม้รวม" : "Community tree power"}</h2>
            <div className={styles.total}>
              <strong>{totalBuzzes.toLocaleString(locale)}</strong>
              <span>/ {stage.next.toLocaleString(locale)}</span>
            </div>
            <div className={styles.progressLabel}>
              <span>{isTh ? `ขั้นที่ ${stage.level}` : `Stage ${stage.level}`}</span>
              <span>{Math.round(stageProgress)}%</span>
            </div>
            <M3eLinearProgressIndicator
              className={styles.progress}
              variant="wavy"
              value={stageProgress}
              aria-label={isTh ? "ความคืบหน้าของขั้นปัจจุบัน" : "Current growth stage progress"}
            />
            <p>
              {growthToNext > 0
                ? isTh
                  ? `อีก ${growthToNext.toLocaleString(locale)} พลังถึง${stageIndex < ROADMAP.length - 1 ? nextStage.th : "เป้าหมายสูงสุด"}`
                  : `${growthToNext.toLocaleString(locale)} power to ${stageIndex < ROADMAP.length - 1 ? nextStage.en : "the final goal"}`
                : isTh ? "ต้นไม้เติบโตถึงเป้าหมายแล้ว!" : "The tree has reached its goal!"}
            </p>
          </section>

          <section className={styles.fertilizer} aria-labelledby="tree-fertilizer-title">
            <div className={styles.inventory}>
              <div>
                <h2 id="tree-fertilizer-title">{isTh ? "ปุ๋ยของคุณ" : "Your fertilizer"}</h2>
                <p>{isTh ? "ใส่ไปแล้ว" : "Contributed"} {myPoured.toLocaleString(locale)}</p>
              </div>
              <strong aria-label={isTh ? "พลังปุ๋ยที่พร้อมใช้" : "Available fertilizer"}>
                {pendingFertilizer.toLocaleString(locale)}
              </strong>
            </div>
            {pendingFertilizer > 0 || isPouring ? (
              <M3eButton
                className={styles.feedButton}
                variant="filled"
                size="medium"
                disabled={isPouring}
                onClick={() => void handlePourFertilizer()}
              >
                <Droplets slot="icon" size={20} aria-hidden="true" />
                {isPouring ? (isTh ? "กำลังใส่ปุ๋ย…" : "Feeding…") : (isTh ? "ใส่ปุ๋ยให้ต้นไม้" : "Feed the tree")}
              </M3eButton>
            ) : (
              <Link className={styles.earnPrimary} href="/hub">
                {isTh ? "ช่วยเพื่อนเพื่อเก็บปุ๋ย" : "Help peers to earn fertilizer"}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            )}
          </section>

          <div className={styles.actions}>
            {pendingFertilizer > 0 && (
              <Link className={styles.action} href="/hub">
                <Droplets size={17} aria-hidden="true" />
                {isTh ? "เก็บปุ๋ยเพิ่ม" : "Earn fertilizer"}
              </Link>
            )}
            <button className={styles.action} type="button" onClick={shareTree}>
              <Share2 size={17} aria-hidden="true" />
              {isTh ? "แชร์ลง IG Story" : "Share to IG Story"}
            </button>
          </div>
        </div>
      </section>

      <section className={styles.roadmap} aria-labelledby="tree-roadmap-title">
        <header className={styles.sectionHeading}>
          <h2 id="tree-roadmap-title">{isTh ? "เส้นทางเติบโต" : "Growth stages"}</h2>
          <p>{stageHint}</p>
        </header>
        <ol className={styles.stages}>
          {ROADMAP.map((item, index) => {
            const current = stageIndex === index;
            const complete = totalBuzzes >= item.goal;
            const StageIcon = current ? TreePine : complete ? CheckCircle2 : Lock;
            return (
              <li key={item.min} data-state={current ? "current" : complete ? "complete" : "locked"} aria-current={current ? "step" : undefined}>
                <div className={styles.stageTop}>
                  <span>Lv. {index + 1}</span>
                  <StageIcon size={17} aria-label={current ? undefined : complete
                    ? (isTh ? "สำเร็จแล้ว" : "Completed")
                    : (isTh ? "ยังไม่ปลดล็อก" : "Locked")} aria-hidden={current || undefined} />
                </div>
                <strong>{isTh ? item.th : item.en}</strong>
                <span>{isTh ? "เป้า" : "Goal"} {item.goal.toLocaleString(locale)}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className={styles.leaders}>
        <section className={styles.leaderCard} aria-labelledby="top-waterers-title">
          <div className="flex items-center justify-between gap-3 pb-1">
            <h2 id="top-waterers-title" className="thai-safe text-base font-bold">{isTh ? "นักใส่ปุ๋ยประจำรุ่น" : "Top waterers"}</h2>
            <Link href="/community" className="thai-safe inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-[11px] font-semibold text-primary hover:underline">{isTh ? "ดูตารางอันดับ" : "View arena"}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
          </div>
          {topWaterers.length ? (
            <ol className="divide-y divide-outline-variant">
              {topWaterers.map((person, index) => (
                <li key={person.uid} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`tabular-nums w-7 shrink-0 text-xs font-bold ${index === 0 ? "text-tertiary" : "text-on-surface-variant"}`}>#{index + 1}</span>
                    <UserAvatar
                      src={person.avatar_url}
                      name={person.nickname}
                      size="sm"
                      frame={
                        person.uid === profile.uid
                          ? equippedFrame
                          : sanitizeAvatarFrameId(person.avatar_frame)
                      }
                    />
                    <span className="min-w-0">
                      <span className="thai-safe block truncate text-xs font-semibold text-on-surface">{person.nickname}</span>
                      <span className="thai-safe block truncate text-[11px] text-on-surface-variant">{formatUniversityCompact(person.university, locale) || person.university}</span>
                    </span>
                  </div>
                  <span className={styles.score}>+{person.buzzCount}</span>
                </li>
              ))}
            </ol>
          ) : <p className="thai-safe py-4 text-xs text-on-surface-variant">{isTh ? "เริ่มช่วยเพื่อนคลิปแรกเพื่อเป็นนักใส่ปุ๋ยคนแรกของต้นไม้" : "Support a clip to become this week’s first waterer."}</p>}
        </section>

        <div className="flex flex-col gap-4">
          {topUniversities.length ? (
            <section className={styles.leaderCard} aria-labelledby="top-campus-title">
              <div className="flex items-center justify-between gap-3 pb-1">
                <h2 id="top-campus-title" className="thai-safe text-base font-bold">{isTh ? "มหาลัยที่ช่วยกันมากสุด" : "Top campus contributors"}</h2>
                <Link href="/community" className="thai-safe inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-[11px] font-semibold text-primary hover:underline">{isTh ? "ดูทั้งหมด" : "See all"}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
              </div>
              <ol className="divide-y divide-outline-variant">
                {topUniversities.map((campus) => (
                  <li key={campus.university} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <span className="min-w-0"><span className="thai-safe block truncate font-semibold text-on-surface">{campus.rank} {formatUniversityCompact(campus.university, locale) || campus.university}</span><span className="text-[11px] text-on-surface-variant">{campus.contributors} {isTh ? "คนช่วยกัน" : "contributors"}</span></span>
                    <span className="tabular-nums shrink-0 font-semibold text-primary">{campus.points.toLocaleString()} pts</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          <SquadReferralButton variant="banner" />
        </div>
      </div>
    </div>
  );
}
