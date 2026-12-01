"use client";

import { useEffect, useMemo, useState } from "react";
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
import {
  getPinnedBadgeIds,
  queueAchievementGifts,
  readLocalBackup,
  togglePinnedBadge,
} from "@/lib/local-backup";
import { useLocale } from "@/components/i18n/LocaleContext";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import type { AchievementCategory } from "@/types/buzz";

export function AchievementSvgIcon({
  iconKey,
  unlocked,
  sizeClass = "h-5 w-5",
}: {
  iconKey: AchievementDefinition["iconKey"];
  unlocked: boolean;
  sizeClass?: string;
}) {
  const cls = unlocked
    ? `${sizeClass} stroke-[1.9]`
    : `${sizeClass} text-[#94A3B8] stroke-[1.75]`;

  switch (iconKey) {
    case "honey":
      return <HoneyIcon className={sizeClass} />;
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

export function AchievementsShowcase() {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const {
    profile,
    wallet,
    habitState,
    myClips,
    weeklySupportCount,
    refreshPendingGifts,
    openGiftBoxModal,
    showToast,
  } = useAppShell();

  const [expanded, setExpanded] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<
    "ALL" | AchievementCategory
  >("ALL");
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [localMetrics, setLocalMetrics] = useState({
    feedbackSubmittedCount: 0,
    retroRescuedCount: 0,
    dethronedKingCount: 0,
    referralCount: 0,
    gachaBadgeIds: [] as string[],
  });

  useEffect(() => {
    const backup = readLocalBackup(profile.uid);
    setPinnedIds(getPinnedBadgeIds(profile.uid));
    setLocalMetrics({
      feedbackSubmittedCount: backup.feedbackItems.length,
      retroRescuedCount: backup.retroRescuedCount,
      dethronedKingCount: backup.dethronedKingCount,
      referralCount: backup.referralCount,
      gachaBadgeIds: backup.gachaUnlockedBadgeIds,
    });
  }, [
    profile.uid,
    wallet.daily_buzz_count,
    wallet.weekly_buzz_more,
    habitState.gachaUnlockedBadgeIds.length,
  ]);

  const evaluated = useMemo<EvaluatedAchievement[]>(
    () =>
      evaluateUserAchievements({
        profile,
        wallet,
        myClips,
        weeklySupportCount,
        feedbackSubmittedCount: localMetrics.feedbackSubmittedCount,
        retroRescuedCount: localMetrics.retroRescuedCount,
        dethronedKingCount: localMetrics.dethronedKingCount,
        referralCount: localMetrics.referralCount,
        gachaBadgeIds: localMetrics.gachaBadgeIds,
      }),
    [profile, wallet, myClips, weeklySupportCount, localMetrics],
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

  // Route newly unlocked Achievement Bonus Points into the 24-Hour Pending Gift Box
  useEffect(() => {
    if (unlockedList.length === 0) return;
    const { queuedCount, queuedPoints } = queueAchievementGifts(
      profile.uid,
      unlockedList.map((b) => ({
        id: b.id,
        nameTh: b.titleTh,
        nameEn: b.titleEn,
        uniPoints: b.uniPoints,
      })),
    );

    if (queuedCount > 0 && queuedPoints > 0) {
      refreshPendingGifts();
      showToast(
        isTh
          ? `ปลดล็อก ${queuedCount} เหรียญความสำเร็จ! รอรับโบนัส +${queuedPoints} แต้มในกล่องรางวัล 24 ชม.`
          : `Unlocked ${queuedCount} achievement(s)! Claim +${queuedPoints} pts in your 24h Gift Vault`,
        "success",
        {
          action: {
            label: isTh ? "เปิดกล่องรางวัล" : "Open Vault",
            onClick: openGiftBoxModal,
          },
          duration: 6000,
        },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlockedCount, profile.uid, profile.university]);

  // Showcase 3 Pinned Badges (or top 3 unlocked badges if user hasn't pinned yet)
  const showcaseBadges = useMemo(() => {
    const unlockedById = new Map(unlockedList.map((a) => [a.id, a]));
    const pinnedValid = pinnedIds
      .map((id) => unlockedById.get(id))
      .filter((item): item is EvaluatedAchievement => Boolean(item));
    if (pinnedValid.length >= 3) return pinnedValid.slice(0, 3);

    const rest = unlockedList.filter(
      (a) => !pinnedValid.some((p) => p.id === a.id),
    );
    return [...pinnedValid, ...rest].slice(0, 3);
  }, [pinnedIds, unlockedList]);

  const visibleAchievements = useMemo(
    () =>
      categoryFilter === "ALL"
        ? evaluated
        : evaluated.filter((a) => a.category === categoryFilter),
    [evaluated, categoryFilter],
  );

  const handleTogglePin = (badge: EvaluatedAchievement) => {
    if (!badge.unlocked) return;
    const wasPinned = pinnedIds.includes(badge.id);
    const next = togglePinnedBadge(profile.uid, badge.id);
    setPinnedIds(next);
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
      className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FEF7E0] text-[#B45309] ring-1 ring-[#FBBC04]/40">
            <Trophy className="h-5 w-5 stroke-[1.9]" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="thai-safe text-base font-bold tracking-[-0.015em] text-[#0F172A] sm:text-lg">
                {isTh ? "เหรียญเกียรติยศ (Pin-to-Flex)" : "Achievements (Pin-to-Flex)"}
              </h2>
              <span className="tabular-nums rounded-full bg-[#0F172A] px-2.5 py-0.5 text-xs font-bold text-[#FBBC04]">
                {unlockedCount} / {evaluated.length}
              </span>
              {totalUniPtsEarned > 0 ? (
                <span className="tabular-nums rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-xs font-bold text-[#137333]">
                  +{totalUniPtsEarned} Uni Pts
                </span>
              ) : null}
            </div>
            <p className="thai-safe text-xs text-[#475569]">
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
          className="taste-btn thai-safe inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
        >
          <span>
            {expanded
              ? isTh
                ? "ย่อเก็บ"
                : "Collapse"
              : isTh
                ? `ดูทั้งหมด (${unlockedCount}/${evaluated.length})`
                : `View all (${unlockedCount}/${evaluated.length})`}
          </span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Compact Pinned Showcase Strip (Always Visible Even When Collapsed) */}
      <div className="flex flex-col gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="thai-safe inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
            <Pin className="h-3.5 w-3.5 text-[#1A73E8] stroke-[2]" aria-hidden="true" />
            <span>
              {isTh
                ? "เหรียญที่ปักหมุดโชว์บนโปรไฟล์ & ตารางอันดับ (สูงสุด 3)"
                : "Pinned Showcase Badges (Up to 3)"}
            </span>
          </span>
          <span className="tabular-nums text-[11px] font-medium text-[#64748B]">
            {pinnedIds.length}/3 {isTh ? "ปักหมุด" : "pinned"}
          </span>
        </div>

        {showcaseBadges.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {showcaseBadges.map((badge) => {
              const rarityStyle = getRarityBadgeStyle(badge.rarity);
              const isExplicitPin = pinnedIds.includes(badge.id);
              return (
                <div
                  key={`pin-${badge.id}`}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                        badge.rarity === "MYTHIC"
                          ? "border-[#FBBC04] bg-[#0F172A] text-[#FBBC04]"
                          : badge.rarity === "EPIC"
                            ? "border-[#FBBC04]/50 bg-[#FEF7E0] text-[#9A4A00]"
                            : "border-[#1A73E8]/30 bg-[#E8F0FE] text-[#1A73E8]"
                      }`}
                    >
                      <AchievementSvgIcon
                        iconKey={badge.iconKey}
                        unlocked={true}
                        sizeClass="h-4 w-4"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="thai-safe truncate text-xs font-bold text-[#0F172A]">
                        {isTh ? badge.titleTh : badge.titleEn}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className={`rounded-full border px-1.5 py-0.2 text-[10px] font-semibold ${rarityStyle.bg} ${rarityStyle.text} ${rarityStyle.border}`}
                        >
                          {isTh ? rarityStyle.labelTh : rarityStyle.labelEn}
                        </span>
                        <span className="tabular-nums text-[10px] font-semibold text-[#188038]">
                          +{badge.uniPoints} pts
                        </span>
                      </div>
                    </div>
                  </div>
                  {isExplicitPin ? (
                    <Pin className="h-3.5 w-3.5 shrink-0 text-[#1A73E8]" aria-hidden="true" />
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="thai-safe text-xs text-[#64748B]">
            {isTh
              ? "ช่วยดูคลิปเพื่อน 1 คลิปแรกเพื่อปลดล็อกเหรียญแรก (+15 แต้มมหาลัย) และปักหมุดโชว์ที่นี่!"
              : "Support your first peer clip to unlock your first badge (+15 Uni Pts) and pin it here!"}
          </p>
        )}
      </div>

      {/* Expanded Full 22-Badge Drawer */}
      {expanded ? (
        <div className="flex flex-col gap-3 pt-1">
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
                  {isTh ? cat.labelTh : cat.labelEn}
                </button>
              );
            })}
          </div>

          {/* Achievements Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visibleAchievements.map((item) => {
              const rarityStyle = getRarityBadgeStyle(item.rarity);
              const isPinned = pinnedIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-all ${
                    item.unlocked
                      ? item.rarity === "MYTHIC"
                        ? "border-[#FBBC04] bg-gradient-to-br from-[#FFFDF5] via-white to-[#FEF7E0]/50 shadow-[0_2px_10px_rgba(251,188,4,0.12)]"
                        : "border-[#CBD5E1] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
                      : "border-[#E2E8F0] bg-[#F8FAFC]/80 opacity-85"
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

                      <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center gap-1">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${rarityStyle.bg} ${rarityStyle.text} ${rarityStyle.border}`}
                          >
                            {isTh ? rarityStyle.labelTh : rarityStyle.labelEn}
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
                        <span className="tabular-nums rounded-md bg-[#E6F4EA] px-1.5 py-0.5 text-[10px] font-bold text-[#137333]">
                          +{item.uniPoints} Uni Pts
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="thai-safe text-sm font-bold text-[#0F172A]">
                        {isTh ? item.titleTh : item.titleEn}
                      </h3>
                      <p className="thai-safe mt-1 text-xs leading-relaxed text-[#475569]">
                        {isTh ? item.descTh : item.descEn}
                      </p>
                    </div>
                  </div>

                  {/* Progress + Pin Action */}
                  <div className="flex flex-col gap-2 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={`font-semibold ${
                          item.unlocked ? "text-[#188038]" : "text-[#64748B]"
                        }`}
                      >
                        {item.unlocked
                          ? isTh
                            ? "ปลดล็อกแล้ว!"
                            : "Unlocked!"
                          : isTh
                            ? "ความคืบหน้า"
                            : "Progress"}
                      </span>
                      <span className="tabular-nums font-bold text-[#0F172A]">
                        {item.progress} / {item.target}{" "}
                        {isTh ? item.unitTh : item.unitEn}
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

                    {item.unlocked ? (
                      <button
                        type="button"
                        onClick={() => handleTogglePin(item)}
                        className={`thai-safe mt-1 inline-flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          isPinned
                            ? "bg-[#1A73E8] text-white hover:bg-[#174EA6]"
                            : "border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] hover:bg-[#E8F0FE] hover:text-[#174EA6]"
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                        <span>
                          {isPinned
                            ? isTh
                              ? "ปักหมุดโชว์แล้ว"
                              : "Pinned"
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
