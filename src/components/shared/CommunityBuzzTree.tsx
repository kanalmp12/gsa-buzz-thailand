"use client";

import { useMemo } from "react";
import { Droplets, Share2, Sparkles, TreePine } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import type { StoryCardPayload } from "@/types/buzz";

export const BUZZ_TREE_GOAL = 10_000;

interface TreeStage {
  level: number;
  min: number;
  nextAt: number | null;
  nameTh: string;
  nameEn: string;
  descTh: string;
  descEn: string;
}

export const TREE_STAGES: readonly TreeStage[] = [
  {
    level: 1,
    min: 0,
    nextAt: 100,
    nameTh: "เมล็ดพันธุ์ GSA",
    nameEn: "GSA Seedling",
    descTh: "เพิ่งแตกยอดอ่อน ช่วยกันใส่ปุ๋ยให้ทะลุ 100 เพื่อโตเป็นขั้น 2!",
    descEn: "Freshly sprouted — reach 100 power together to unlock Stage 2",
  },
  {
    level: 2,
    min: 100,
    nextAt: 250,
    nameTh: "ต้นกล้าพลังผึ้ง",
    nameEn: "Buzz Sprout",
    descTh: "ใบเริ่มผลิ ผึ้งแอมบาสเดอร์เริ่มบินมารวมตัว",
    descEn: "First leaves unfurling as ambassadors gather around",
  },
  {
    level: 3,
    min: 250,
    nextAt: 500,
    nameTh: "ต้นอ่อนแตกกิ่ง",
    nameEn: "Growing Sapling",
    descTh: "กิ่งก้านเริ่มแข็งแรง ชุมชน GSA Thailand กำลังคึกคัก",
    descEn: "Strong branches spreading across Thailand campuses",
  },
  {
    level: 4,
    min: 500,
    nextAt: 1000,
    nameTh: "ต้นไม้ผลิดอกทอง",
    nameEn: "Golden Blossom",
    descTh: "ดอกน้ำผึ้งสีทองเริ่มบานสะพรั่งเต็มต้น",
    descEn: "Golden honey blossoms opening across the canopy",
  },
  {
    level: 5,
    min: 1000,
    nextAt: 2500,
    nameTh: "ต้นไม้รังผึ้งทอง",
    nameEn: "Honeycomb Grove",
    descTh: "รังผึ้งทองคำและฝูงผึ้งช่วยกันดันฟีดทั้งประเทศ",
    descEn: "Golden honeycombs thriving with active ambassadors",
  },
  {
    level: 6,
    min: 2500,
    nextAt: 5000,
    nameTh: "พฤกษาแอมบาสเดอร์",
    nameEn: "Grand Ambassador Tree",
    descTh: "เรือนยอดแผ่ไพศาล กำลังก้าวสู่ระดับตำนานของรุ่น",
    descEn: "Towering crown nearing our legendary cohort stage",
  },
  {
    level: 7,
    min: 5000,
    nextAt: 10000,
    nameTh: "ต้นไม้ยักษ์ GSA 10K",
    nameEn: "World Tree 10K",
    descTh: "ตำนาน Batch 2 Thailand รวมพลังดันฟีดระดับประเทศ",
    descEn: "Legendary Batch 2 Thailand World Tree",
  },
];

export function getBuzzTreeStage(totalPower: number): TreeStage {
  const safe = Math.max(0, totalPower);
  for (let i = TREE_STAGES.length - 1; i >= 0; i -= 1) {
    if (safe >= TREE_STAGES[i].min) return TREE_STAGES[i];
  }
  return TREE_STAGES[0];
}

/**
 * Handcrafted editorial flat-vector living SVG tree that physically grows
 * across 7 stages from 0 -> 10,000 community Buzzes.
 */
function BuzzTreeSvg({
  stageLevel,
  progressRatio,
  compact = false,
}: {
  stageLevel: number;
  progressRatio: number;
  compact?: boolean;
}) {
  const canopyScale = 0.62 + Math.min(1, progressRatio) * 0.44 + (stageLevel - 1) * 0.04;
  const clampedScale = Math.min(1.12, canopyScale);

  return (
    <svg
      viewBox="0 0 280 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={
        compact
          ? "h-36 w-full max-w-[230px] select-none"
          : "h-48 w-full max-w-[280px] select-none sm:h-52"
      }
      aria-hidden="true"
    >
      {/* Warm sunlit meadow base (adapts cleanly to dark mode) */}
      <ellipse
        cx="140"
        cy="196"
        rx="112"
        ry="15"
        className="fill-[#E6F4EA] dark:fill-[#14532D]/45"
      />
      <ellipse
        cx="140"
        cy="195"
        rx="76"
        ry="9"
        className="fill-[#CEEAD6] dark:fill-[#166534]/55"
      />

      {/* Stage 1-2: Sprout / Sapling vs Stage 3+: Full Branching Tree */}
      {stageLevel <= 2 ? (
        <g>
          {/* Young green stem */}
          <path
            d="M140 194 C140 165, 138 142, 140 118"
            stroke="#188038"
            strokeWidth={stageLevel === 1 ? "6" : "8"}
            strokeLinecap="round"
          />
          {/* Left young leaf */}
          <path
            d="M139 144 C112 140, 102 120, 112 108 C126 112, 138 124, 139 144Z"
            fill="#34A853"
          />
          {/* Right young leaf */}
          <path
            d="M141 132 C168 128, 178 108, 168 96 C154 100, 142 112, 141 132Z"
            fill="#188038"
          />
          {stageLevel === 2 ? (
            <>
              {/* Top fresh sprout canopy */}
              <circle cx="140" cy="96" r="24" fill="#34A853" />
              <circle cx="122" cy="108" r="16" fill="#5BB974" />
              <circle cx="158" cy="108" r="16" fill="#1E8E3E" />
            </>
          ) : (
            <circle cx="140" cy="112" r="10" fill="#81C995" />
          )}
        </g>
      ) : (
        <g>
          {/* Sturdy warm wood trunk & roots */}
          <path
            d="M126 195 Q134 156 132 118 L148 118 Q146 156 154 195 Z"
            fill="#8D6E63"
          />
          <path
            d="M136 140 L108 116 M144 134 L172 112"
            stroke="#795548"
            strokeWidth="7"
            strokeLinecap="round"
          />
          {/* Lush layered canopy scaling smoothly with Buzz progress */}
          <g
            transform={`translate(140 102) scale(${clampedScale.toFixed(2)}) translate(-140 -102)`}
          >
            <circle cx="102" cy="108" r="34" fill="#1E8E3E" />
            <circle cx="178" cy="108" r="34" fill="#188038" />
            <circle cx="140" cy="74" r="42" fill="#34A853" />
            <circle cx="116" cy="86" r="28" fill="#5BB974" />
            <circle cx="164" cy="86" r="28" fill="#34A853" />
            <circle cx="140" cy="104" r="32" fill="#34A853" />

            {/* Stage 4+: Golden Honey Blossoms */}
            {stageLevel >= 4 ? (
              <g>
                <circle cx="112" cy="84" r="5" fill="#FBBC04" />
                <circle cx="166" cy="82" r="5" fill="#FBBC04" />
                <circle cx="140" cy="54" r="5.5" fill="#FDD663" />
                <circle cx="95" cy="110" r="4.5" fill="#FDD663" />
                <circle cx="184" cy="108" r="4.5" fill="#FBBC04" />
              </g>
            ) : null}

            {/* Stage 5+: Hanging Golden Honeycomb */}
            {stageLevel >= 5 ? (
              <g transform="translate(154 114)">
                <line x1="8" y1="-8" x2="8" y2="0" stroke="#795548" strokeWidth="2" />
                <polygon
                  points="8,0 16,4.5 16,13.5 8,18 0,13.5 0,4.5"
                  fill="#FBBC04"
                  stroke="#B45309"
                  strokeWidth="1.5"
                />
              </g>
            ) : null}

            {/* Stage 7 (8,000-10,000): Golden Crown Emblem at Peak */}
            {stageLevel >= 7 ? (
              <path
                d="M128 32 L133 21 L140 28 L147 21 L152 32 Z"
                fill="#FBBC04"
                stroke="#9A4A00"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            ) : null}
          </g>
        </g>
      )}

      {/* Friendly Scout Bees Orbiting the Tree (More bees appear as tree grows!) */}
      <g transform="translate(76 72) rotate(-10)">
        <ellipse cx="9" cy="5" rx="5" ry="3" fill="#E8F0FE" stroke="#1A73E8" strokeWidth="1" />
        <rect x="4" y="7" width="14" height="9" rx="4.5" fill="#FBBC04" stroke="#0F172A" strokeWidth="1.3" />
        <path d="M9 7.5 V15.5 M13 7.5 V15.5" stroke="#0F172A" strokeWidth="1.6" />
      </g>
      {stageLevel >= 2 ? (
        <g transform="translate(194 64) scale(-1 1) rotate(-12)">
          <ellipse cx="9" cy="5" rx="5" ry="3" fill="#E8F0FE" stroke="#1A73E8" strokeWidth="1" />
          <rect x="4" y="7" width="14" height="9" rx="4.5" fill="#FBBC04" stroke="#0F172A" strokeWidth="1.3" />
          <path d="M9 7.5 V15.5 M13 7.5 V15.5" stroke="#0F172A" strokeWidth="1.6" />
        </g>
      ) : null}
      {stageLevel >= 4 ? (
        <g transform="translate(56 124) rotate(8)">
          <ellipse cx="8" cy="4" rx="4.5" ry="2.6" fill="#FEF7E0" stroke="#B45309" strokeWidth="1" />
          <rect x="3" y="6" width="12" height="8" rx="4" fill="#FBBC04" stroke="#0F172A" strokeWidth="1.2" />
          <path d="M8 6.5 V13.5" stroke="#0F172A" strokeWidth="1.5" />
        </g>
      ) : null}
      {stageLevel >= 6 ? (
        <g transform="translate(212 118) scale(-1 1) rotate(6)">
          <ellipse cx="8" cy="4" rx="4.5" ry="2.6" fill="#E6F4EA" stroke="#188038" strokeWidth="1" />
          <rect x="3" y="6" width="12" height="8" rx="4" fill="#FBBC04" stroke="#0F172A" strokeWidth="1.2" />
          <path d="M8 6.5 V13.5" stroke="#0F172A" strokeWidth="1.5" />
        </g>
      ) : null}

      {/* Minimal Ambient Pollen Dots */}
      <circle cx="64" cy="96" r="2.5" fill="#FBBC04" opacity="0.7" />
      <circle cx="218" cy="88" r="2.5" fill="#34A853" opacity="0.65" />
      <circle cx="196" cy="42" r="2" fill="#1A73E8" opacity="0.55" />
    </svg>
  );
}

export interface CommunityBuzzTreeProps {
  totalBuzzes: number;
  myBuzzCount?: number;
  userName?: string;
  userUniversity?: string;
  userGsaId?: string;
  userAvatarUrl?: string | null;
  variant?: "compact" | "full";
  pendingFertilizer?: number;
  lastPouredDelta?: number;
  pourBurstKey?: number;
  isPouring?: boolean;
  onPourFertilizer?: () => void;
  onShareStory?: (payload: StoryCardPayload) => void;
}

export function CommunityBuzzTree({
  totalBuzzes,
  myBuzzCount = 0,
  userName,
  userUniversity,
  userGsaId,
  userAvatarUrl,
  variant = "compact",
  pendingFertilizer = 0,
  lastPouredDelta = 0,
  pourBurstKey = 0,
  isPouring = false,
  onPourFertilizer,
  onShareStory,
}: CommunityBuzzTreeProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";

  const safeTotal = Math.max(0, totalBuzzes);
  const stage = useMemo(() => getBuzzTreeStage(safeTotal), [safeTotal]);
  const stageGoal = stage.nextAt ?? BUZZ_TREE_GOAL;
  const stageSpan = Math.max(1, stageGoal - stage.min);
  const stageProgressInStep = Math.max(0, safeTotal - stage.min);
  const stagePct = Math.min(
    100,
    Math.round((stageProgressInStep / stageSpan) * 100),
  );
  const toNextStage = Math.max(0, stageGoal - safeTotal);

  const handleShareTree = () => {
    if (!onShareStory) return;
    onShareStory({
      kind: "LEADERBOARD",
      eyebrow: `BUZZ TREE · STAGE ${stage.level}/7`,
      headline: `${safeTotal.toLocaleString()} / ${stageGoal.toLocaleString()}`,
      subline: isTh
        ? toNextStage > 0
          ? `${stage.nameTh} · อีก ${toNextStage.toLocaleString()} พลังต้นไม้จะโตขั้นถัดไป!`
          : `${stage.nameTh} · ฉันใส่ปุ๋ยไปแล้ว ${myBuzzCount.toLocaleString()} พลัง`
        : `${stage.nameEn} · ${toNextStage.toLocaleString()} more to evolve!`,
      name: userName || "GSA Ambassador",
      university: userUniversity || "GSA Batch 2 Thailand",
      gsaId: userGsaId,
      avatarUrl: userAvatarUrl ?? null,
    });
  };

  if (variant === "compact") {
    return (
      <section
        aria-label={isTh ? "ต้นไม้ Buzz Tree แห่งประเทศไทย" : "Thailand Buzz Tree"}
        className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <TreePine className="h-4 w-4 text-[#188038] stroke-[2]" aria-hidden="true" />
            <h2 className="thai-safe text-sm font-semibold text-[#0F172A]">
              {isTh ? `Buzz Tree ขั้น ${stage.level}` : `Buzz Tree Lv.${stage.level}`}
            </h2>
          </div>
          <span className="tabular-nums rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-semibold text-[#137333]">
            {safeTotal.toLocaleString()} / {stageGoal.toLocaleString()}
          </span>
        </div>

        <div className="flex flex-col items-center rounded-xl bg-[#FAFCFB] px-3 py-2">
          <BuzzTreeSvg
            stageLevel={stage.level}
            progressRatio={stagePct / 100}
            compact
          />
          <p className="thai-safe text-xs font-semibold text-[#0F172A]">
            {isTh ? stage.nameTh : stage.nameEn}
          </p>
          <p className="thai-safe tabular-nums mt-0.5 text-center text-xs text-[#64748B]">
            {toNextStage > 0
              ? isTh
                ? `อีก ${toNextStage.toLocaleString()} จะถึง ${stageGoal.toLocaleString()} แล้ว ต้นไม้กำลังจะโต!`
                : `${toNextStage.toLocaleString()} more to reach ${stageGoal.toLocaleString()}!`
              : isTh
                ? "ปลดล็อกขั้นสูงสุดแล้ว!"
                : "Max stage unlocked!"}
          </p>
        </div>

        {/* Stage-Focused Progress Bar (Not 10,000) */}
        <div className="flex flex-col gap-1.5">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
            <div
              className="h-full rounded-full bg-[#34A853] transition-[width] duration-500"
              style={{ width: `${Math.max(4, stagePct)}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span className="tabular-nums font-semibold text-[#137333]">
              {stagePct}% {isTh ? `สู่ขั้น ${Math.min(7, stage.level + 1)}` : `to Lv.${Math.min(7, stage.level + 1)}`}
            </span>
            {myBuzzCount > 0 ? (
              <span className="tabular-nums font-semibold text-[#0F172A]">
                {isTh ? `คุณใส่ปุ๋ย +${myBuzzCount.toLocaleString()}` : `You +${myBuzzCount.toLocaleString()}`}
              </span>
            ) : null}
          </div>
        </div>

        {onShareStory ? (
          <button
            type="button"
            onClick={handleShareTree}
            className="taste-btn thai-safe inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
          >
            <Share2 className="h-3.5 w-3.5 text-[#188038]" aria-hidden="true" />
            <span>
              {isTh ? "แชร์ต้นไม้ลง IG Story (+10 แต้ม)" : "Share Tree to IG Story (+10 pts)"}
            </span>
          </button>
        ) : null}
      </section>
    );
  }

  return (
    <section
      aria-label={isTh ? "ต้นไม้พลัง Buzz Tree" : "Community Buzz Tree"}
      className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.08)] sm:p-6"
    >
      <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
        {/* Interactive Tree Stage with Juicy Fertilizer Shower, Shockwave Ripple & Burst Particles */}
        <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#E2E8F0]/70 bg-[#FAFCFB] p-4 md:col-span-5">
          {pourBurstKey > 0 && lastPouredDelta > 0 ? (
            <div
              key={pourBurstKey}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
            >
              {/* Falling Golden-Emerald Fertilizer Droplets */}
              <span
                className="gsa-droplet-fall absolute top-8 left-[36%] h-3 w-2 rounded-full bg-[#34A853] shadow-sm"
                style={{ animationDelay: "0ms" }}
              />
              <span
                className="gsa-droplet-fall absolute top-5 left-[50%] h-3.5 w-2.5 rounded-full bg-[#FBBC04] shadow-sm"
                style={{ animationDelay: "60ms" }}
              />
              <span
                className="gsa-droplet-fall absolute top-9 left-[62%] h-3 w-2 rounded-full bg-[#188038] shadow-sm"
                style={{ animationDelay: "120ms" }}
              />

              {/* Meadow Expanding Shockwave Ring */}
              <span className="gsa-meadow-ripple absolute bottom-12 left-1/2 h-14 w-28 -translate-x-1/2 rounded-full border-2 border-[#34A853]/70 bg-[#34A853]/15" />

              {/* Staggered Outward Sparkle & Leaf Particles */}
              {[
                { bx: "-58px", by: "-68px", color: "#FBBC04", delay: "40ms" },
                { bx: "56px", by: "-74px", color: "#34A853", delay: "70ms" },
                { bx: "-34px", by: "-92px", color: "#188038", delay: "100ms" },
                { bx: "36px", by: "-96px", color: "#F59E0B", delay: "130ms" },
                { bx: "-72px", by: "-40px", color: "#60A5FA", delay: "90ms" },
                { bx: "70px", by: "-44px", color: "#FBBC04", delay: "110ms" },
              ].map((p, idx) => (
                <span
                  key={`spark-${idx}`}
                  className="gsa-burst-spark absolute bottom-20 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full"
                  style={
                    {
                      backgroundColor: p.color,
                      animationDelay: p.delay,
                      "--bx": p.bx,
                      "--by": p.by,
                    } as React.CSSProperties
                  }
                />
              ))}

              {/* Main Rising Score Pill */}
              <div className="absolute inset-x-0 bottom-14 flex justify-center">
                <span className="gsa-fertilizer-float inline-flex items-center gap-1 rounded-full bg-[#188038] px-3.5 py-1 text-xs font-extrabold text-white shadow-lg ring-2 ring-white/80">
                  <Sparkles className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" />
                  <span>+{lastPouredDelta.toLocaleString()} ปุ๋ยพลังผึ้ง!</span>
                </span>
              </div>
            </div>
          ) : null}

          <div
            key={`tree-${pourBurstKey}`}
            className={pourBurstKey > 0 ? "gsa-tree-grow-pop" : ""}
          >
            <BuzzTreeSvg
              stageLevel={stage.level}
              progressRatio={stagePct / 100}
            />
          </div>

          <span className="thai-safe mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-3 py-1 text-xs font-semibold text-[#137333]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Lv.{stage.level}/7 · {isTh ? stage.nameTh : stage.nameEn}
            </span>
          </span>
        </div>

        <div className="flex flex-col gap-4 md:col-span-7">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="thai-safe rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-bold text-[#137333]">
                {isTh
                  ? `เป้าหมายขั้นที่ ${stage.level} → ${stageGoal.toLocaleString()} พลัง`
                  : `Stage ${stage.level} Goal → ${stageGoal.toLocaleString()}`}
              </span>
              {myBuzzCount > 0 ? (
                <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-[#F0F7FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#174EA6]">
                  <Droplets className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {isTh
                      ? `คุณใส่ปุ๋ยแล้ว ${myBuzzCount.toLocaleString()}`
                      : `You poured ${myBuzzCount.toLocaleString()}`}
                  </span>
                </span>
              ) : null}
            </div>

            <h2 className="thai-safe mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              {toNextStage > 0
                ? isTh
                  ? `อีก ${toNextStage.toLocaleString()} พลังจะถึง ${stageGoal.toLocaleString()} แล้ว ต้นไม้กำลังจะโต!`
                  : `${toNextStage.toLocaleString()} more power to hit ${stageGoal.toLocaleString()}!`
                : isTh
                  ? "ต้นไม้ GSA เติบโตครบทุกขั้นแล้ว!"
                  : "GSA Buzz Tree reached maximum growth!"}
            </h2>
            <p className="thai-safe mt-1 text-xs leading-relaxed text-[#64748B] sm:text-sm">
              {isTh ? stage.descTh : stage.descEn}
            </p>
          </div>

          {/* Focused Current-Stage Meter (Never shows discouraging /10,000 bar!) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <div className="tabular-nums flex items-baseline gap-1.5">
                <span className="text-3xl font-extrabold tracking-tight text-[#0F172A]">
                  {safeTotal.toLocaleString()}
                </span>
                <span className="text-sm font-semibold text-[#64748B]">
                  / {stageGoal.toLocaleString()} {isTh ? "พลังปุ๋ย" : "power"}
                </span>
              </div>
              <span className="tabular-nums text-sm font-bold text-[#188038]">
                {stagePct}%
              </span>
            </div>

            <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#188038] to-[#34A853] transition-[width] duration-700 ease-out"
                style={{ width: `${Math.max(4, stagePct)}%` }}
              />
            </div>

            {/* Focused Current-Stage Footer (Only shows current stage start -> goal, never 10K!) */}
            <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#64748B]">
              <span className="tabular-nums">
                {isTh
                  ? `เริ่มขั้นที่ ${stage.level}: ${stage.min.toLocaleString()}`
                  : `Stage ${stage.level} start: ${stage.min.toLocaleString()}`}
              </span>
              <span className="tabular-nums font-semibold text-[#137333]">
                {isTh
                  ? `เป้าขั้นนี้: ${stageGoal.toLocaleString()} พลัง`
                  : `Stage goal: ${stageGoal.toLocaleString()}`}
              </span>
            </div>
          </div>

          {/* Primary Interactive Action: Pour Earned Fertilizer into the Tree! */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {onPourFertilizer ? (
              <button
                type="button"
                disabled={pendingFertilizer <= 0 || isPouring}
                onClick={onPourFertilizer}
                className={`taste-btn thai-safe inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-xs font-bold transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#188038] ${
                  pendingFertilizer > 0
                    ? "gsa-pour-cta-ready bg-[#188038] text-white hover:bg-[#137333]"
                    : "cursor-not-allowed border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                }`}
              >
                <Droplets className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                <span>
                  {pendingFertilizer > 0
                    ? isTh
                      ? `กดใส่ปุ๋ยให้ต้นไม้ (+${pendingFertilizer.toLocaleString()} พลัง)`
                      : `Pour Fertilizer (+${pendingFertilizer.toLocaleString()} power)`
                    : isTh
                      ? "ใส่ปุ๋ยครบแล้ว · ไปเก็บแต้มเพิ่มในหน้าแรก"
                      : "All fertilizer poured — earn more points in Hub"}
                </span>
              </button>
            ) : null}

            {onShareStory ? (
              <button
                type="button"
                onClick={handleShareTree}
                className="taste-btn thai-safe inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isTh ? "แชร์ต้นไม้ลง IG Story" : "Share Tree Story"}
                </span>
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
