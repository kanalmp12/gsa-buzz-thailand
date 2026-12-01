"use client";

import { useEffect, useState } from "react";
import { Crown, Flame, Sparkles, TreePine, Zap } from "lucide-react";
import { getInitials } from "@/lib/buzz";
import {
  getAvatarFrameDef,
  type AvatarFrameId,
} from "@/lib/avatar-frames";

export interface UserAvatarProps {
  src?: string | null;
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  highlight?: "none" | "blue" | "gold";
  frame?: AvatarFrameId | null;
  /** Optional unique seat serial number (1..100) displayed on the Founding 100 frame */
  seatNumber?: number | null;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-11 w-11 text-sm",
  xl: "h-14 w-14 text-base",
};

const TONE_CLASSES: Record<
  NonNullable<UserAvatarProps["highlight"]>,
  string
> = {
  none: "bg-[#E8F0FE] text-[#174EA6] ring-[#E2E8F0]",
  blue: "bg-[#1A73E8] text-white ring-[#1A73E8]/30",
  gold: "bg-[#FEF7E0] text-[#451A03] ring-[#FBBC04]/70",
};

/**
 * Compact Prestige Flair Pill rendered next to a member's name when wearing a
 * Limited or Exclusive collector frame (Founding 100, Throne Sovereign, Squad Recruiter).
 */
export function FrameFlairBadge({
  frame,
  seatNumber,
  locale = "th",
}: {
  frame?: AvatarFrameId | null;
  seatNumber?: number | null;
  locale?: "th" | "en";
}) {
  if (!frame || frame === "none") return null;
  const isTh = locale === "th";

  if (frame === "founding-100") {
    const serial =
      typeof seatNumber === "number" && seatNumber >= 1 && seatNumber <= 100
        ? ` #${seatNumber}`
        : "";
    return (
      <span className="gsa-flair-shimmer relative inline-flex shrink-0 items-center gap-1 rounded-full border border-[#F59E0B]/70 bg-[#0F172A] px-2 py-0.5 text-[10px] font-bold tracking-tight text-[#FDE68A] shadow-xs">
        <Sparkles className="h-2.5 w-2.5 shrink-0 stroke-[2.4]" aria-hidden="true" />
        <span className="tabular-nums">
          {isTh ? `รุ่นบุกเบิก${serial}` : `Founding${serial}`}
        </span>
      </span>
    );
  }

  if (frame === "throne-sovereign") {
    return (
      <span className="gsa-flair-shimmer relative inline-flex shrink-0 items-center gap-1 rounded-full border border-[#FBBC04]/80 bg-[#FEF7E0] px-2 py-0.5 text-[10px] font-bold text-[#9A4A00]">
        <Crown className="h-2.5 w-2.5 shrink-0 stroke-[2.4]" aria-hidden="true" />
        <span>{isTh ? "ราชันย์บัลลังก์" : "Throne Sovereign"}</span>
      </span>
    );
  }

  if (frame === "squad-recruiter") {
    return (
      <span className="gsa-flair-shimmer relative inline-flex shrink-0 items-center gap-1 rounded-full border border-[#38BDF8]/60 bg-[#E8F0FE] px-2 py-0.5 text-[10px] font-bold text-[#174EA6]">
        <Zap className="h-2.5 w-2.5 shrink-0 stroke-[2.4]" aria-hidden="true" />
        <span>{isTh ? "ผู้นำแก๊งรุ่น" : "Squad Recruiter"}</span>
      </span>
    );
  }

  return null;
}

export function UserAvatar({
  src,
  name,
  size = "md",
  highlight = "none",
  frame = null,
  seatNumber = null,
  className = "",
}: UserAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const cleanSrc = typeof src === "string" ? src.trim() : "";
  const showImage = cleanSrc.length > 0 && !failed;
  const initials = getInitials(name || "Ambassador");
  const frameDef = frame && frame !== "none" ? getAvatarFrameDef(frame) : null;
  const isCompactSize = size === "xs" || size === "sm";
  const showFullEmblem =
    Boolean(frameDef?.emblemStyle) &&
    (size === "md" || size === "lg" || size === "xl");
  const showLaurels =
    Boolean(frameDef?.emblemStyle) &&
    (size === "md" || size === "lg" || size === "xl");

  const avatarCore = showImage ? (
    <span
      className={`inline-flex shrink-0 overflow-hidden rounded-full bg-white ${
        frameDef
          ? "ring-2 ring-white"
          : `ring-1 ${TONE_CLASSES[highlight].split(" ").slice(-1)[0]}`
      } ${SIZE_CLASSES[size]} ${frameDef ? "" : className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={cleanSrc}
        alt={name}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    </span>
  ) : (
    <span
      aria-label={name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${
        frameDef
          ? "ring-2 ring-white bg-[#E8F0FE] text-[#174EA6]"
          : `ring-1 ${TONE_CLASSES[highlight]}`
      } ${SIZE_CLASSES[size]} ${frameDef ? "" : className}`}
    >
      {initials}
    </span>
  );

  if (!frameDef || !frameDef.ringClass) {
    return avatarCore;
  }

  const f100Text =
    typeof seatNumber === "number" && seatNumber >= 1 && seatNumber <= 100
      ? size === "md"
        ? `#${seatNumber}`
        : `F100 #${seatNumber}`
      : "F100";

  return (
    <span
      className={`gsa-frame-ring ${frameDef.ringClass} shrink-0 ${className}`}
      title={frameDef.nameTh}
    >
      {avatarCore}

      {/* Founding 100: Sculpted Gold Laurel Accents + Serial Pill (or mini gold star crest on xs/sm) */}
      {frameDef.emblemStyle === "obsidian-gold" ? (
        showFullEmblem ? (
          <>
            {showLaurels ? (
              <svg
                aria-hidden="true"
                viewBox="0 0 64 64"
                className="pointer-events-none absolute -inset-1 z-10 h-[calc(100%+8px)] w-[calc(100%+8px)]"
                fill="none"
              >
                <path
                  d="M9 37C6.5 29 8.5 19.5 15 13.5M55 37C57.5 29 55.5 19.5 49 13.5"
                  stroke="#F59E0B"
                  strokeWidth={size === "md" ? "2.6" : "2.2"}
                  strokeLinecap="round"
                />
                <circle cx="15" cy="13.5" r="2.3" fill="#FDE68A" />
                <circle cx="49" cy="13.5" r="2.3" fill="#FDE68A" />
              </svg>
            ) : null}
            <span
              aria-hidden="true"
              className={`gsa-flair-shimmer pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#F59E0B]/90 bg-[#0F172A] font-extrabold leading-none tracking-tight text-[#FDE68A] shadow-sm ${
                size === "md"
                  ? "-bottom-1.5 px-1.5 py-[2px] text-[7.5px]"
                  : "-bottom-2 px-1.5 py-[2px] text-[8.5px]"
              }`}
            >
              {f100Text}
            </span>
          </>
        ) : size !== "xs" ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-1 -top-1 z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#F59E0B] bg-[#0F172A] text-[#FDE68A] shadow-xs"
          >
            <Sparkles className="h-2 w-2 stroke-[2.6]" />
          </span>
        ) : null
      ) : null}

      {/* Throne Sovereign: Elevated Crown Crest + Orbiting Gold/Blue Sparks (ring only on xs stacks) */}
      {frameDef.emblemStyle === "royal-crown" && size !== "xs" ? (
        <>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 z-10 flex -translate-x-1/2 items-center justify-center rounded-full border border-[#FFFBEB] bg-[#FBBC04] text-[#451A03] shadow-sm ${
              isCompactSize
                ? "-top-1.5 h-3.5 w-3.5"
                : size === "md"
                  ? "-top-1.5 h-4 w-4"
                  : "-top-2 h-4.5 w-4.5"
            }`}
          >
            <Crown
              className={
                isCompactSize || size === "md"
                  ? "h-2 w-2 stroke-[2.6]"
                  : "h-2.5 w-2.5 stroke-[2.6]"
              }
            />
          </span>
          {showLaurels ? (
            <>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -left-0.5 top-2 z-10 h-1.5 w-1.5 rounded-full bg-[#FBBF24] shadow-[0_0_6px_#FBBC04]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-0.5 top-2 z-10 h-1.5 w-1.5 rounded-full bg-[#60A5FA] shadow-[0_0_6px_#3B82F6]"
              />
            </>
          ) : null}
        </>
      ) : null}

      {/* Squad Recruiter: Electric Orbit Bolt Emblem */}
      {frameDef.emblemStyle === "squad-orbit" ? (
        showFullEmblem ? (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full border border-white bg-[#1A73E8] font-extrabold leading-none text-white shadow-sm ${
              size === "md"
                ? "-bottom-1.5 h-3.5 px-1 text-[7px]"
                : "-bottom-2 h-4 px-1.5 text-[8px]"
            }`}
          >
            <Zap className="h-2.5 w-2.5 stroke-[2.6]" />
            <span>LEAD</span>
          </span>
        ) : size !== "xs" ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 -right-1 z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white bg-[#1A73E8] text-white shadow-xs"
          >
            <Zap className="h-2 w-2 stroke-[2.6]" />
          </span>
        ) : null
      ) : null}

      {/* Rare Milestone Frame Micro-Crests (omitted on xs stacks for clean face visibility) */}
      {!frameDef.emblemStyle && size !== "xs" && frameDef.id === "grand-crown" ? (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 z-10 flex -translate-x-1/2 items-center justify-center rounded-full border border-white bg-[#FBBC04] text-[#451A03] shadow-xs ${
            isCompactSize ? "-top-1.5 h-3 w-3" : "-top-1.5 h-4 w-4"
          }`}
        >
          <Crown className={isCompactSize ? "h-2 w-2 stroke-[2.6]" : "h-2.5 w-2.5 stroke-[2.6]"} />
        </span>
      ) : null}

      {!frameDef.emblemStyle && size !== "xs" && frameDef.id === "legend-prism" ? (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 z-10 flex -translate-x-1/2 items-center justify-center rounded-full border border-white bg-[#1A73E8] text-[#FDE68A] shadow-xs ${
            isCompactSize ? "-top-1.5 h-3 w-3" : "-top-1.5 h-4 w-4"
          }`}
        >
          <Sparkles className={isCompactSize ? "h-2 w-2 stroke-[2.6]" : "h-2.5 w-2.5 stroke-[2.6]"} />
        </span>
      ) : null}

      {!frameDef.emblemStyle && !isCompactSize && frameDef.id === "streak-flame" ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-1 -right-1 z-10 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#EA4335] text-[#FEF08A] shadow-xs"
        >
          <Flame className="h-2.5 w-2.5 stroke-[2.6]" />
        </span>
      ) : null}

      {!frameDef.emblemStyle && !isCompactSize && frameDef.id === "emerald-tree" ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-1 -right-1 z-10 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#188038] text-white shadow-xs"
        >
          <TreePine className="h-2.5 w-2.5 stroke-[2.4]" />
        </span>
      ) : null}
    </span>
  );
}
