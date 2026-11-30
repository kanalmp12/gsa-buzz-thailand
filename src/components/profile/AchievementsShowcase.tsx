"use client";

import { useMemo, useState } from "react";
import {
  Archive,
  Award,
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Globe2,
  Lock,
  Radio,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import {
  evaluateUserAchievements,
  getRarityBadgeStyle,
  type AchievementDefinition,
  type EvaluatedAchievement,
} from "@/lib/achievements";
import { useLocale } from "@/components/i18n/LocaleContext";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import type { AchievementCategory } from "@/types/buzz";

function AchievementSvgIcon({
  iconKey,
  unlocked,
}: {
  iconKey: AchievementDefinition["iconKey"];
  unlocked: boolean;
}) {
  const cls = unlocked
    ? "h-5 w-5 stroke-[1.9]"
    : "h-5 w-5 text-[#94A3B8] stroke-[1.75]";

  switch (iconKey) {
    case "honey":
      return <HoneyIcon className="h-5 w-5" />;
    case "crown":
      return <Crown className={cls} aria-hidden="true" />;
    case "globe":
      return <Globe2 className={cls} aria-hidden="true" />;
    case "archive":
      return <Archive className={cls} aria-hidden="true" />;
    case "sparkles":
      return <Sparkles className={cls} aria-hidden="true" />;
    case "trophy":
      return <Trophy className={cls} aria-hidden="true" />;
    case "shield":
      return <Shield className={cls} aria-hidden="true" />;
    case "flame":
      return <Flame className={cls} aria-hidden="true" />;
    case "radio":
      return <Radio className={cls} aria-hidden="true" />;
    case "compass":
      return <Compass className={cls} aria-hidden="true" />;
    case "award":
      return <Award className={cls} aria-hidden="true" />;
    default:
      return <Zap className={cls} aria-hidden="true" />;
  }
}

export function AchievementsShowcase() {
  const { locale } = useLocale();
  const { profile, wallet, myClips, weeklySupportCount } = useAppShell();
  const [categoryFilter, setCategoryFilter] = useState<
    "ALL" | AchievementCategory
  >("ALL");

  const evaluated = useMemo<EvaluatedAchievement[]>(
    () =>
      evaluateUserAchievements({
        profile,
        wallet,
        myClips,
        weeklySupportCount,
      }),
    [profile, wallet, myClips, weeklySupportCount],
  );

  const unlockedCount = useMemo(
    () => evaluated.filter((a) => a.unlocked).length,
    [evaluated],
  );

  const visibleAchievements = useMemo(
    () =>
      categoryFilter === "ALL"
        ? evaluated
        : evaluated.filter((a) => a.category === categoryFilter),
    [evaluated, categoryFilter],
  );

  const categories: {
    id: "ALL" | AchievementCategory;
    labelTh: string;
    labelEn: string;
  }[] = [
    { id: "ALL", labelTh: "ทั้งหมด (16)", labelEn: "All (16)" },
    { id: "BUZZER", labelTh: "สายช่วยดัน", labelEn: "Buzzer" },
    { id: "CREATOR", labelTh: "สายปั้นคลิป", labelEn: "Creator" },
    { id: "HONEY_MASTER", labelTh: "สายล่า Honey", labelEn: "Honey Master" },
    { id: "EXPLORER", labelTh: "นักสำรวจ & ย้อนหลัง", labelEn: "Explorer" },
    { id: "LEGEND", labelTh: "ตำนานลับ", labelEn: "Legend" },
  ];

  return (
    <section
      aria-label={locale === "th" ? "ทำเนียบความสำเร็จ" : "Achievements Showcase"}
      className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FEF7E0] text-[#B45309] ring-1 ring-[#FBBC04]/40">
            <Trophy className="h-5 w-5 stroke-[1.9]" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="thai-safe text-lg font-bold tracking-[-0.015em] text-[#0F172A]">
                {locale === "th"
                  ? "ความสำเร็จ & ตราเกียรติยศ (Achievements)"
                  : "Ambassador Achievements Showcase"}
              </h2>
              <span className="tabular-nums rounded-full bg-[#0F172A] px-2.5 py-0.5 text-xs font-bold text-[#FBBC04]">
                {unlockedCount} / {evaluated.length}
              </span>
            </div>
            <p className="thai-safe text-xs text-[#475569]">
              {locale === "th"
                ? "สะสมตราความสำเร็จหายากตลอด 11 สัปดาห์ เพื่อโชว์บนโปรไฟล์ GSA Buzz ของคุณ"
                : "Unlock rare & mythic badges across the 11-week campaign to showcase on your profile."}
            </p>
          </div>
        </div>

        {/* Overall Achievement Completion Meter */}
        <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2">
          <div className="h-2 w-24 overflow-hidden rounded-full bg-[#E2E8F0]">
            <div
              className="h-full rounded-full bg-[#1A73E8] transition-all duration-300"
              style={{
                width: `${Math.round((unlockedCount / Math.max(1, evaluated.length)) * 100)}%`,
              }}
            />
          </div>
          <span className="tabular-nums text-xs font-bold text-[#0F172A]">
            {Math.round((unlockedCount / Math.max(1, evaluated.length)) * 100)}%
          </span>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1">
        {categories.map((cat) => {
          const active = categoryFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`thai-safe inline-flex min-h-[34px] shrink-0 items-center rounded-full px-3.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-[#0F172A] text-white"
                  : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
              }`}
            >
              {locale === "th" ? cat.labelTh : cat.labelEn}
            </button>
          );
        })}
      </div>

      {/* Achievements Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {visibleAchievements.map((item) => {
          const rarityStyle = getRarityBadgeStyle(item.rarity);
          return (
            <div
              key={item.id}
              className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-all ${
                item.unlocked
                  ? item.rarity === "MYTHIC"
                    ? "border-[#FBBC04] bg-gradient-to-br from-[#FFFDF5] via-white to-[#FEF7E0]/50 shadow-[0_2px_10px_rgba(251,188,4,0.12)]"
                    : "border-[#CBD5E1] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
                  : "border-[#E2E8F0] bg-[#F8FAFC]/80 opacity-80"
              }`}
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                      item.unlocked
                        ? item.rarity === "MYTHIC"
                          ? "border-[#FBBC04] bg-[#0F172A] text-[#FBBC04]"
                          : item.rarity === "EPIC"
                            ? "border-[#FBBC04]/50 bg-[#FEF7E0] text-[#9A4A00]"
                            : "border-[#1A73E8]/30 bg-[#E8F0FE] text-[#1A73E8]"
                        : "border-[#E2E8F0] bg-white text-[#94A3B8]"
                    }`}
                  >
                    <AchievementSvgIcon
                      iconKey={item.iconKey}
                      unlocked={item.unlocked}
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${rarityStyle.bg} ${rarityStyle.text} ${rarityStyle.border}`}
                    >
                      {locale === "th"
                        ? rarityStyle.labelTh
                        : rarityStyle.labelEn}
                    </span>
                    {item.unlocked ? (
                      <CheckCircle2
                        className="h-4 w-4 text-[#188038] stroke-[2.2]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Lock
                        className="h-3.5 w-3.5 text-[#94A3B8] stroke-[1.75]"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="thai-safe text-sm font-bold text-[#0F172A]">
                    {locale === "th" ? item.titleTh : item.titleEn}
                  </h3>
                  <p className="thai-safe mt-1 text-xs leading-relaxed text-[#475569]">
                    {locale === "th" ? item.descTh : item.descEn}
                  </p>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="flex flex-col gap-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span
                    className={`font-semibold ${
                      item.unlocked ? "text-[#188038]" : "text-[#64748B]"
                    }`}
                  >
                    {item.unlocked
                      ? locale === "th"
                        ? "ปลดล็อกสำเร็จ!"
                        : "Unlocked!"
                      : locale === "th"
                        ? "ความคืบหน้า"
                        : "Progress"}
                  </span>
                  <span className="tabular-nums font-bold text-[#0F172A]">
                    {item.progress} / {item.target}{" "}
                    {locale === "th" ? item.unitTh : item.unitEn}
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      item.unlocked
                        ? "bg-[#34A853]"
                        : item.progress > 0
                          ? "bg-[#1A73E8]"
                          : "bg-transparent"
                    }`}
                    style={{ width: `${item.progressPct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
