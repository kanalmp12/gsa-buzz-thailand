"use client";

import { useEffect, useMemo, useState } from "react";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import type { ShapeName } from "@m3e/react/shape";
import {
  Archive,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crown,
  Flame,
  Globe2,
  Lock,
  Megaphone,
  Pin,
  Radio,
  Shield,
  Smile,
  Sparkles,
  Swords,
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
import { runRewardAction, saveAppearance } from "@/lib/rewards-client";
import { useAppShell } from "@/components/shell/AppShellContext";
import type { AchievementCategory, AchievementRarity } from "@/types/buzz";
import { M3eShapeMedallion } from "./M3eExpressivePrimitives";

export function AchievementSvgIcon({
  iconKey,
  unlocked,
  sizeClass = "h-5 w-5",
  monochrome = false,
}: {
  iconKey: AchievementDefinition["iconKey"];
  unlocked: boolean;
  sizeClass?: string;
  monochrome?: boolean;
}) {
  const cls = unlocked
    ? `${sizeClass} stroke-[1.9]`
    : `${sizeClass} text-disabled-content stroke-[1.75]`;

  switch (iconKey) {
    case "honey":
      return <HoneyIcon className={sizeClass} monochrome={monochrome} />;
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
    case "megaphone":
      return <Megaphone className={cls} aria-hidden="true" />;
    case "swords":
      return <Swords className={cls} aria-hidden="true" />;
    case "smile":
      return <Smile className={cls} aria-hidden="true" />;
    default:
      return <Zap className={cls} aria-hidden="true" />;
  }
}

function getRarityMedallionConfig(
  rarity: AchievementRarity,
  unlocked: boolean,
): {
  shape: ShapeName;
  hoverShape?: ShapeName;
  containerColor: string;
  color: string;
} {
  if (!unlocked) {
    return {
      shape: "circle",
      containerColor: "var(--md-sys-color-surface-container-high)",
      color: "var(--color-disabled-content)",
    };
  }

  switch (rarity) {
    case "MYTHIC":
      return {
        shape: "very-sunny",
        hoverShape: "burst",
        containerColor: "var(--md-sys-color-inverse-surface)",
        color: "var(--color-honey-emphasis)",
      };
    case "EPIC":
      return {
        shape: "12-sided-cookie",
        hoverShape: "very-sunny",
        containerColor: "var(--md-sys-color-tertiary-container)",
        color: "var(--md-sys-color-on-tertiary-container)",
      };
    case "RARE":
      return {
        shape: "8-leaf-clover",
        hoverShape: "4-leaf-clover",
        containerColor: "var(--md-sys-color-primary-container)",
        color: "var(--md-sys-color-on-primary-container)",
      };
    default:
      return {
        shape: "4-sided-cookie",
        hoverShape: "6-sided-cookie",
        containerColor: "var(--md-sys-color-secondary-container)",
        color: "var(--md-sys-color-on-secondary-container)",
      };
  }
}

export function AchievementsShowcase({
  defaultExpanded = false,
  pinnedIds,
  onPinnedIdsChange,
}: {
  defaultExpanded?: boolean;
  pinnedIds: string[];
  onPinnedIdsChange: (ids: string[]) => void;
}) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const {
    profile,
    wallet,
    habitState,
    myClips,
    weeklySupportCount,
    applyRewardStatus,
    showToast,
  } = useAppShell();

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [categoryFilter, setCategoryFilter] = useState<
    "ALL" | AchievementCategory
  >("ALL");
  const [achievementMetrics, setAchievementMetrics] = useState({
    feedbackSubmittedCount: 0,
    retroRescuedCount: 0,
    dethronedKingCount: 0,
    referralCount: 0,
    gachaBadgeIds: [] as string[],
  });

  const evaluated = useMemo<EvaluatedAchievement[]>(
    () =>
      evaluateUserAchievements({
        profile,
        wallet,
        myClips,
        weeklySupportCount,
        feedbackSubmittedCount: achievementMetrics.feedbackSubmittedCount,
        retroRescuedCount: achievementMetrics.retroRescuedCount,
        dethronedKingCount: achievementMetrics.dethronedKingCount,
        referralCount: achievementMetrics.referralCount,
        gachaBadgeIds: achievementMetrics.gachaBadgeIds,
      }),
    [profile, wallet, myClips, weeklySupportCount, achievementMetrics],
  );

  const unlockedList = useMemo(
    () => evaluated.filter((a) => a.unlocked),
    [evaluated],
  );
  const unlockedCount = unlockedList.length;
  const totalUniPtsEarned = useMemo(
    () => unlockedList.reduce((sum, a) => sum + a.uniPoints, 0),
    [unlockedList],
  );

  useEffect(() => {
    if (!profile.gsa_id) return;
    let active = true;
    void runRewardAction("achievements").then((status) => {
      if (!active) return;
      applyRewardStatus(status);
      const metrics = status.achievementMetrics;
      if (metrics) setAchievementMetrics(metrics);
    }).catch(() => {});
    return () => { active = false; };
  }, [applyRewardStatus, profile.uid, profile.gsa_id, weeklySupportCount, wallet.weekly_buzz_more, wallet.weekly_honey_earned, myClips.length]);

  // Showcase 3 Pinned Badges (or top 3 unlocked badges if user hasn't pinned yet)
  const showcaseBadges = useMemo(() => {
    const badgesById = new Map(evaluated.map((badge) => [badge.id, badge]));
    const pinnedValid = pinnedIds
      .map((id) => badgesById.get(id))
      .filter((item): item is EvaluatedAchievement => Boolean(item));
    if (pinnedValid.length >= 3) return pinnedValid.slice(0, 3);

    const rest = unlockedList.filter(
      (a) => !pinnedValid.some((p) => p.id === a.id),
    );
    return [...pinnedValid, ...rest].slice(0, 3);
  }, [pinnedIds, evaluated, unlockedList]);

  const visibleAchievements = useMemo(
    () =>
      categoryFilter === "ALL"
        ? evaluated
        : evaluated.filter((a) => a.category === categoryFilter),
    [evaluated, categoryFilter],
  );

  const handleTogglePin = async (badge: EvaluatedAchievement) => {
    if (!badge.unlocked) return;
    const wasPinned = pinnedIds.includes(badge.id);
    const next = wasPinned ? pinnedIds.filter((id) => id !== badge.id) : [...pinnedIds, badge.id].slice(-3);
    try {
      await saveAppearance({ pinnedBadgeIds: next });
    } catch {
      showToast(isTh ? "บันทึกเหรียญปักหมุดไม่สำเร็จ" : "Could not save pinned badges.", "error");
      return;
    }
    onPinnedIdsChange(next);
    showToast(
      wasPinned
        ? isTh
          ? `ถอดหมุด "${badge.titleTh}" แล้ว`
          : `Unpinned "${badge.titleEn}"`
        : isTh
          ? `ปักหมุดโชว์ "${badge.titleTh}" บนโปรไฟล์ & ตารางอันดับแล้ว (${next.length}/3)`
          : `Pinned "${badge.titleEn}" to your profile & leaderboard (${next.length}/3)`,
      "info",
    );
  };

  const categories: {
    id: "ALL" | AchievementCategory;
    labelTh: string;
    labelEn: string;
  }[] = [
    {
      id: "ALL",
      labelTh: `ทั้งหมด (${evaluated.length})`,
      labelEn: `All (${evaluated.length})`,
    },
    { id: "BUZZER", labelTh: "สายช่วยดัน", labelEn: "Buzzer" },
    { id: "CREATOR", labelTh: "สายปั้นคลิป", labelEn: "Creator" },
    { id: "HONEY_MASTER", labelTh: "สายล่า Honey", labelEn: "Honey Master" },
    { id: "EXPLORER", labelTh: "นักสำรวจ & ชวนเพื่อน", labelEn: "Explorer" },
    { id: "LEGEND", labelTh: "ตำนานลับ", labelEn: "Legend" },
  ];

  return (
    <section
      aria-label={isTh ? "ทำเนียบความสำเร็จ" : "Achievements Showcase"}
      className="flex flex-col gap-3.5 sm:gap-5"
    >
      {/* HERO MOMENT #2: Pinned Showcase Stage */}
      <div className="flex flex-col gap-3 rounded-[28px] bg-surface-container p-3.5 sm:gap-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <M3eShapeMedallion
              shape="very-sunny"
              hoverShape="12-sided-cookie"
              size={48}
              containerColor="var(--color-honey)"
              color="var(--md-sys-color-on-tertiary-container)"
            >
              <Trophy className="h-5 w-5 stroke-[2]" aria-hidden="true" />
            </M3eShapeMedallion>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="thai-safe text-lg font-bold text-on-surface sm:text-xl">
                  {isTh
                    ? "เหรียญเกียรติยศ (Pin-to-Flex)"
                    : "Achievements (Pin-to-Flex)"}
                </h2>
                <span className="tabular-nums rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-on-primary">
                  {unlockedCount} / {evaluated.length}
                </span>
                {totalUniPtsEarned > 0 ? (
                  <span className="tabular-nums rounded-full bg-secondary-container px-2.5 py-0.5 text-xs font-semibold text-on-secondary-container">
                    +{totalUniPtsEarned} Uni Pts
                  </span>
                ) : null}
              </div>
              <p className="thai-safe mt-0.5 text-xs text-on-surface-variant">
                {isTh
                  ? "ปลดล็อกทุกเหรียญรับโบนัส +15 ถึง +50 แต้มมหาลัยทันที · ปักหมุดโชว์ได้สูงสุด 3 เหรียญ"
                  : "Every unlocked badge awards +15 to +50 University Pts · Pin up to 3 badges to flex."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="m3e-morph-pill thai-safe inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-surface-container-lowest px-4 text-xs font-semibold text-on-surface hover:bg-primary-container hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>
              {expanded
                ? isTh
                  ? "ย่อเก็บคลังเหรียญ"
                  : "Collapse collection"
                : isTh
                  ? `เปิดคลังเหรียญ (${unlockedCount}/${evaluated.length})`
                  : `Browse all (${unlockedCount}/${evaluated.length})`}
            </span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Concentric Pinned Showcase Row (20px radius nested inside 28px stage) */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2 px-1 text-xs">
            <span className="thai-safe inline-flex items-center gap-1.5 font-semibold text-on-surface">
              <Pin className="h-3.5 w-3.5 text-primary stroke-[2.1]" aria-hidden="true" />
              <span>
                {isTh
                  ? "เหรียญที่ปักหมุดโชว์บนโปรไฟล์ & ตารางอันดับ (สูงสุด 3)"
                  : "Pinned Showcase Badges (Up to 3)"}
              </span>
            </span>
            <span className="tabular-nums rounded-full bg-surface-container-lowest px-2.5 py-0.5 text-[11px] font-semibold text-on-surface-variant">
              {pinnedIds.length}/3 {isTh ? "ปักหมุด" : "pinned"}
            </span>
          </div>

          {showcaseBadges.length > 0 ? (
            <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-0.5 sm:grid sm:grid-cols-3 sm:gap-2.5 sm:overflow-visible">
              {showcaseBadges.map((badge) => {
                const rarityStyle = getRarityBadgeStyle(badge.rarity);
                const isExplicitPin = pinnedIds.includes(badge.id);
                const medallion = getRarityMedallionConfig(badge.rarity, true);

                return (
                  <div
                    key={`pin-${badge.id}`}
                    className="m3e-morph-tile flex min-w-[220px] shrink-0 snap-start items-center justify-between gap-3 rounded-[20px] bg-surface-container-lowest px-3.5 py-2.5 sm:min-w-0 sm:py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <M3eShapeMedallion
                        shape={medallion.shape}
                        hoverShape={medallion.hoverShape}
                        size={42}
                        containerColor={medallion.containerColor}
                        color={medallion.color}
                      >
                        <AchievementSvgIcon
                          iconKey={badge.iconKey}
                          unlocked={true}
                          sizeClass="h-4 w-4"
                          monochrome
                        />
                      </M3eShapeMedallion>

                      <div className="min-w-0">
                        <p className="thai-safe truncate text-xs font-bold text-on-surface">
                          {isTh ? badge.titleTh : badge.titleEn}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${rarityStyle.bg} ${rarityStyle.text}`}
                          >
                            {isTh ? rarityStyle.labelTh : rarityStyle.labelEn}
                          </span>
                          <span className="tabular-nums text-[10px] font-bold text-secondary">
                            +{badge.uniPoints} pts
                          </span>
                        </div>
                      </div>
                    </div>

                    {isExplicitPin ? (
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                        <Pin className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-[20px] bg-surface-container-lowest px-4 py-3 text-xs text-on-surface-variant">
              <p className="thai-safe">
                {isTh
                  ? "ช่วยดูคลิปเพื่อน 1 คลิปแรกเพื่อปลดล็อกเหรียญแรก (+15 แต้มมหาลัย) และปักหมุดโชว์ที่นี่"
                  : "Support your first peer clip to unlock your first badge (+15 Uni Pts) and pin it here."}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Expanded Full 22-Badge Expressive Medallion Grid */}
      {expanded ? (
        <div className="flex flex-col gap-4">
          {/* BunPod Shape-Morphing Category Filter Strip */}
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1">
            {categories.map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`m3e-morph-pill thai-safe inline-flex min-h-[38px] shrink-0 items-center px-4 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    active
                      ? "rounded-[24px] bg-primary text-on-primary"
                      : "rounded-[14px] bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                  }`}
                >
                  {isTh ? cat.labelTh : cat.labelEn}
                </button>
              );
            })}
          </div>

          {/* 22-Badge Grid (Tonal Surfaces + Organic M3E Medallions) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleAchievements.map((item) => {
              const rarityStyle = getRarityBadgeStyle(item.rarity);
              const isPinned = pinnedIds.includes(item.id);
              const medallion = getRarityMedallionConfig(item.rarity, item.unlocked);
              const isInProgress = !item.unlocked && item.progress > 0;

              const cardSurface = !item.unlocked
                ? "bg-surface-container/85 opacity-85"
                : item.rarity === "MYTHIC"
                  ? "bg-tertiary-container/80 text-on-tertiary-container"
                  : "bg-surface-container-lowest";

              return (
                <div
                  key={item.id}
                  className={`m3e-morph-tile flex flex-col justify-between gap-3.5 rounded-[24px] p-4 ${cardSurface}`}
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <M3eShapeMedallion
                        shape={medallion.shape}
                        hoverShape={medallion.hoverShape}
                        size={46}
                        containerColor={medallion.containerColor}
                        color={medallion.color}
                      >
                        <AchievementSvgIcon
                          iconKey={item.iconKey}
                          unlocked={item.unlocked}
                          sizeClass="h-5 w-5"
                          monochrome
                        />
                      </M3eShapeMedallion>

                      <div className="flex flex-col items-end gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${rarityStyle.bg} ${rarityStyle.text}`}
                          >
                            {isTh ? rarityStyle.labelTh : rarityStyle.labelEn}
                          </span>
                          {item.unlocked ? (
                            <CheckCircle2
                              className="h-4 w-4 text-secondary stroke-[2.2]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Lock
                              className="h-3.5 w-3.5 text-disabled-content stroke-[1.8]"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <span className="tabular-nums rounded-full bg-secondary-container px-2 py-0.5 text-[10px] font-bold text-on-secondary-container">
                          +{item.uniPoints} Uni Pts
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="thai-safe text-sm font-bold text-on-surface">
                        {isTh ? item.titleTh : item.titleEn}
                      </h3>
                      <p className="thai-safe mt-1 text-xs leading-relaxed text-on-surface-variant">
                        {isTh ? item.descTh : item.descEn}
                      </p>
                    </div>
                  </div>

                  {/* Progress + Shape-Morphing Pin Action */}
                  <div className="flex flex-col gap-2 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={`font-semibold ${
                          item.unlocked ? "text-secondary" : "text-on-surface-variant"
                        }`}
                      >
                        {item.unlocked
                          ? isTh
                            ? "ปลดล็อกแล้ว"
                            : "Unlocked"
                          : isTh
                            ? "ความคืบหน้า"
                            : "Progress"}
                      </span>
                      <span className="tabular-nums font-bold text-on-surface">
                        {item.progress} / {item.target}{" "}
                        {isTh ? item.unitTh : item.unitEn}
                      </span>
                    </div>

                    <M3eLinearProgressIndicator
                      mode="determinate"
                      variant={isInProgress ? "wavy" : "flat"}
                      value={item.progressPct}
                      max={100}
                      className={
                        item.unlocked
                          ? "progress-indicator-success"
                          : "progress-indicator-primary"
                      }
                      aria-label={`${item.progress} of ${item.target} ${isTh ? item.unitTh : item.unitEn}`}
                    />

                    {item.unlocked ? (
                      <button
                        type="button"
                        onClick={() => handleTogglePin(item)}
                        aria-pressed={isPinned}
                        className={`m3e-morph-pill thai-safe mt-1 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          isPinned
                            ? "rounded-[24px] bg-primary text-on-primary hover:brightness-95"
                            : "rounded-[14px] bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary"
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5 stroke-[2.1]" aria-hidden="true" />
                        <span>
                          {isPinned
                            ? isTh
                              ? "ปักหมุดโชว์แล้ว"
                              : "Pinned to flex"
                            : isTh
                              ? "ปักหมุดโชว์"
                              : "Pin to flex"}
                        </span>
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}
