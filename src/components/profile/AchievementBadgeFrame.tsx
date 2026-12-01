"use client";

import {
  Archive,
  Award,
  Compass,
  Crown,
  Flame,
  Globe2,
  Megaphone,
  Radio,
  Shield,
  Smile,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from "lucide-react";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import { getRarityBadgeStyle, type AchievementDefinition } from "@/lib/achievements";
import type { AchievementRarity } from "@/types/buzz";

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
    ? `${sizeClass} stroke-[2]`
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

export function getAchievementCrestClass(
  rarity: AchievementRarity,
  unlocked: boolean,
): string {
  if (!unlocked) return "gsa-ach-crest gsa-ach-crest-locked";
  switch (rarity) {
    case "MYTHIC":
      return "gsa-ach-crest gsa-ach-crest-mythic";
    case "EPIC":
      return "gsa-ach-crest gsa-ach-crest-epic";
    case "RARE":
      return "gsa-ach-crest gsa-ach-crest-rare";
    default:
      return "gsa-ach-crest gsa-ach-crest-common";
  }
}

export function getAchievementPillClass(rarity: AchievementRarity): string {
  switch (rarity) {
    case "MYTHIC":
      return "gsa-ach-pill gsa-ach-pill-mythic";
    case "EPIC":
      return "gsa-ach-pill gsa-ach-pill-epic";
    case "RARE":
      return "gsa-ach-pill gsa-ach-pill-rare";
    default:
      return "gsa-ach-pill gsa-ach-pill-common";
  }
}

export function getAchievementCardClass(
  rarity: AchievementRarity,
  unlocked: boolean,
): string {
  if (!unlocked) {
    return "border border-[#E2E8F0] bg-[#F8FAFC]/80 opacity-85";
  }
  switch (rarity) {
    case "MYTHIC":
      return "gsa-ach-card-mythic";
    case "EPIC":
      return "gsa-ach-card-epic";
    case "RARE":
      return "gsa-ach-card-rare";
    default:
      return "gsa-ach-card-common";
  }
}

export function AchievementMedalCrest({
  iconKey,
  rarity,
  unlocked,
  size = "md",
}: {
  iconKey: AchievementDefinition["iconKey"];
  rarity: AchievementRarity;
  unlocked: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const boxClass =
    size === "sm"
      ? "h-8 w-8 rounded-lg"
      : size === "lg"
        ? "h-12 w-12 rounded-2xl"
        : "h-10 w-10 rounded-xl";
  const iconClass =
    size === "sm" ? "h-4 w-4" : size === "lg" ? "h-6 w-6" : "h-5 w-5";

  return (
    <span className={`${getAchievementCrestClass(rarity, unlocked)} ${boxClass}`}>
      <AchievementSvgIcon
        iconKey={iconKey}
        unlocked={unlocked}
        sizeClass={iconClass}
      />
      {unlocked && rarity === "MYTHIC" ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-[#FDE68A] shadow-[0_0_6px_#FDE68A]"
        />
      ) : null}
    </span>
  );
}

export function AchievementShowcasePill({
  badge,
  locale,
  size = "sm",
  showRarityDot = false,
  iconOnly = false,
  maxChars,
}: {
  badge: AchievementDefinition;
  locale: "th" | "en";
  size?: "xs" | "sm" | "md";
  showRarityDot?: boolean;
  iconOnly?: boolean;
  maxChars?: number;
}) {
  const isTh = locale === "th";
  const title = isTh ? badge.titleTh : badge.titleEn;
  const rarityStyle = getRarityBadgeStyle(badge.rarity);

  const sizing =
    size === "xs"
      ? iconOnly
        ? "h-5 w-5 justify-center rounded-full p-0"
        : "gap-1 rounded-full px-2 py-0.5 text-[10px]"
      : size === "md"
        ? "gap-1.5 rounded-full px-3 py-1 text-xs"
        : "gap-1.5 rounded-full px-2.5 py-0.5 text-[11px]";

  const iconSizing =
    size === "xs" ? "h-2.5 w-2.5" : size === "md" ? "h-3.5 w-3.5" : "h-3 w-3";

  return (
    <span
      title={`${title} (${isTh ? rarityStyle.labelTh : rarityStyle.labelEn})`}
      className={`${getAchievementPillClass(badge.rarity)} ${sizing} font-semibold`}
    >
      <AchievementSvgIcon
        iconKey={badge.iconKey}
        unlocked={true}
        sizeClass={iconSizing}
      />
      {!iconOnly ? (
        <span
          className="thai-safe truncate"
          style={maxChars ? { maxWidth: `${maxChars}ch` } : undefined}
        >
          {title}
        </span>
      ) : null}
      {showRarityDot && !iconOnly && (badge.rarity === "MYTHIC" || badge.rarity === "EPIC") ? (
        <span
          className={`rounded-full px-1.5 py-0.2 text-[9px] font-bold ${
            badge.rarity === "MYTHIC"
              ? "bg-[#F59E0B] text-[#0F172A]"
              : "bg-[#F59E0B]/20 text-[#9A4A00]"
          }`}
        >
          {isTh ? rarityStyle.labelTh : rarityStyle.labelEn}
        </span>
      ) : null}
    </span>
  );
}
