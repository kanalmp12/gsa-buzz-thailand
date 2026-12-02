"use client";

import { Droplets, Share2, Sparkles, TreePine } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import type { StoryCardPayload } from "@/types/buzz";

export const BUZZ_TREE_GOAL = 10_000;

const STAGES = [
  { min: 0, next: 100, th: "เมล็ดพันธุ์ GSA", en: "GSA Seedling" },
  { min: 100, next: 500, th: "ต้นกล้าพลังผึ้ง", en: "Buzz Sprout" },
  { min: 500, next: 1500, th: "ต้นอ่อนแตกกิ่ง", en: "Growing Sapling" },
  { min: 1500, next: 3000, th: "ต้นไม้ผลิดอกทอง", en: "Golden Blossom" },
  { min: 3000, next: 5000, th: "ต้นไม้รังผึ้งทอง", en: "Honeycomb Grove" },
  { min: 5000, next: 8000, th: "พฤกษาแอมบาสเดอร์", en: "Grand Ambassador Tree" },
  { min: 8000, next: BUZZ_TREE_GOAL, th: "ต้นไม้ยักษ์ GSA 10K", en: "World Tree 10K" },
] as const;

export function getBuzzTreeStage(totalBuzzes: number) {
  const total = Math.max(0, Math.floor(totalBuzzes));
  const index = STAGES.reduce(
    (selected, stage, stageIndex) => (total >= stage.min ? stageIndex : selected),
    0,
  );
  const stage = STAGES[index]!;
  return { level: index + 1, min: stage.min, next: stage.next, th: stage.th, en: stage.en };
}

function BuzzTreeArt({ level }: { level: number }) {
  return (
    <svg
      viewBox="0 0 220 170"
      className="h-36 w-full max-w-[220px] select-none"
      aria-hidden="true"
    >
      <ellipse cx="110" cy="151" rx="76" ry="10" fill="var(--md-sys-color-secondary-container)" />
      <path d="M102 148Q108 120 106 92h11q-2 28 4 56Z" fill="var(--md-sys-color-tertiary)" />
      <path d="M109 118 79 91m35 21 29-30m-34 10-6-29" fill="none" stroke="var(--md-sys-color-tertiary)" strokeWidth="6" strokeLinecap="round" />
      <path
        d={level < 3
          ? "M110 44C84 44 76 64 87 78c-15 5-16 27 2 32 2 18 40 19 43 1 21-4 21-29 3-35 10-19-4-32-25-32Z"
          : "M109 29c-22-3-33 13-27 30-23-3-34 16-21 32-9 20 5 35 23 30 12 18 38 16 47 1 21 5 32-12 24-30 17-16 6-36-15-34 4-19-10-32-31-29Z"}
        fill="var(--md-sys-color-secondary)"
      />
      {level >= 4 ? (
        <g fill="var(--md-sys-color-tertiary-container)" stroke="var(--md-sys-color-tertiary)" strokeWidth="2">
          <circle cx="83" cy="74" r="5" />
          <circle cx="137" cy="54" r="5" />
          <circle cx="146" cy="93" r="5" />
          <circle cx="97" cy="104" r="5" />
        </g>
      ) : null}
      {level >= 5 ? (
        <path d="m130 105 6-4 6 4v8l-6 4-6-4Z" fill="var(--md-sys-color-tertiary)" />
      ) : null}
      {level >= 7 ? (
        <path d="m100 36 5-10 6 7 7-7 5 10Z" fill="var(--md-sys-color-tertiary)" />
      ) : null}
      <g transform="translate(47 54) rotate(-12)">
        <ellipse cx="9" cy="3" rx="5" ry="3" fill="var(--md-sys-color-primary-container)" />
        <rect x="2" y="6" width="16" height="9" rx="4.5" fill="var(--md-sys-color-tertiary)" />
        <path d="M8 7v7m5-7v7" stroke="var(--md-sys-color-on-tertiary-container)" strokeWidth="2" />
      </g>
      {level >= 2 ? (
        <g transform="translate(165 61) rotate(14)">
          <ellipse cx="9" cy="3" rx="5" ry="3" fill="var(--md-sys-color-primary-container)" />
          <rect x="2" y="6" width="16" height="9" rx="4.5" fill="var(--md-sys-color-tertiary)" />
          <path d="M8 7v7m5-7v7" stroke="var(--md-sys-color-on-tertiary-container)" strokeWidth="2" />
        </g>
      ) : null}
    </svg>
  );
}

export interface CommunityBuzzTreeProps {
  totalBuzzes: number;
  myBuzzCount?: number;
  userName?: string | null;
  userUniversity?: string | null;
  userGsaId?: string | null;
  userAvatarUrl?: string | null;
  variant?: "compact" | "full";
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
  onShareStory,
}: CommunityBuzzTreeProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const total = Math.max(0, Math.floor(totalBuzzes));
  const stageIndex = STAGES.reduce(
    (selected, stage, index) => (total >= stage.min ? index : selected),
    0,
  );
  const stage = STAGES[Math.max(0, stageIndex)]!;
  const level = Math.max(1, stageIndex + 1);
  const percent = Math.min(100, Math.round((total / BUZZ_TREE_GOAL) * 1000) / 10);
  const toNext = total >= BUZZ_TREE_GOAL ? 0 : Math.max(0, stage.next - total);

  const shareTree = () => {
    if (!onShareStory) return;
    onShareStory({
      kind: "LEADERBOARD",
      eyebrow: `BUZZ TREE · STAGE ${level}/7`,
      headline: `${total.toLocaleString()} / ${BUZZ_TREE_GOAL.toLocaleString()}`,
      subline: isTh
        ? `${stage.th} · ฉันช่วยส่งแล้ว ${myBuzzCount} Buzz`
        : `${stage.en} · I sent ${myBuzzCount} Buzzes`,
      name: userName || "GSA Ambassador",
      university: userUniversity || "GSA Batch 2 Thailand",
      gsaId: userGsaId ?? undefined,
      avatarUrl: userAvatarUrl ?? null,
    });
  };

  return (
    <section
      aria-label={isTh ? "ต้นไม้ Buzz Tree ของชุมชน" : "Community Buzz Tree"}
      className={`flex flex-col gap-4 rounded-3xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-5 ${variant === "full" ? "md:p-6" : ""}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary-container text-secondary">
            <TreePine className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="thai-safe text-sm font-semibold text-on-surface">
              {isTh ? "Buzz Tree 10,000" : "Buzz Tree 10K"}
            </h2>
            <p className="thai-safe text-xs text-on-surface-variant">
              {isTh ? "เป้าหมายรวมของชาว GSA Thailand" : "A shared goal for GSA Thailand"}
            </p>
          </div>
        </div>
        <span className="tabular-nums rounded-full bg-tertiary-container px-3 py-1 text-xs font-semibold text-on-tertiary-container">
          Lv.{level}/7
        </span>
      </div>

      <div className={`grid items-center gap-4 ${variant === "full" ? "md:grid-cols-[minmax(200px,0.8fr)_1.2fr]" : "sm:grid-cols-[180px_1fr]"}`}>
        <div className="flex flex-col items-center rounded-2xl bg-surface-container-low px-3 py-2">
          <BuzzTreeArt level={level} />
          <p className="thai-safe text-xs font-semibold text-on-surface">
            {isTh ? stage.th : stage.en}
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tabular-nums flex items-baseline gap-1.5">
              <strong className="text-2xl font-bold text-on-surface">{total.toLocaleString()}</strong>
              <span className="text-sm text-on-surface-variant">/ {BUZZ_TREE_GOAL.toLocaleString()} Buzz</span>
            </p>
            {myBuzzCount > 0 ? (
              <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-primary-container px-2.5 py-1 text-xs font-semibold text-on-primary-container">
                <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                {isTh ? `คุณช่วยแล้ว ${myBuzzCount}` : `You helped ${myBuzzCount}`}
              </span>
            ) : null}
          </div>

          <div
            role="progressbar"
            aria-label={isTh ? "ความคืบหน้า Buzz Tree" : "Buzz Tree progress"}
            aria-valuemin={0}
            aria-valuemax={BUZZ_TREE_GOAL}
            aria-valuenow={Math.min(total, BUZZ_TREE_GOAL)}
            aria-valuetext={`${percent}%`}
            className="h-3 overflow-hidden rounded-full bg-surface-container-high"
          >
            <div
              className="h-full rounded-full bg-secondary transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${Math.max(total > 0 ? 1 : 0, percent)}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span>
              {toNext > 0
                ? isTh
                  ? `อีก ${toNext.toLocaleString()} Buzz ถึงขั้นถัดไป`
                  : `${toNext.toLocaleString()} to the next stage`
                : isTh
                  ? "ถึงเป้าหมาย 10,000 Buzz แล้ว"
                  : "10,000 Buzz goal reached"}
            </span>
            <span className="tabular-nums">{percent}%</span>
          </div>

          {onShareStory ? (
            <button
              type="button"
              onClick={shareTree}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-outline-variant bg-surface-container-low px-4 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {percent < 100 ? <Share2 className="h-4 w-4 text-primary" aria-hidden="true" /> : <Sparkles className="h-4 w-4 text-tertiary" aria-hidden="true" />}
              {isTh ? "แชร์ต้นไม้ลง IG Story · รับ +10 แต้ม" : "Share to IG Story · +10 Pts"}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
