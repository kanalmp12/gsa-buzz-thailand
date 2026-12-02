"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { getInitials } from "@/lib/buzz";
import { getAvatarFrameDef, type AvatarFrameId } from "@/lib/avatar-frames";

export interface UserAvatarProps {
  src?: string | null;
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  highlight?: "none" | "blue" | "gold";
  frame?: AvatarFrameId | null;
  seatNumber?: number | null;
  className?: string;
}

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
  const definition = getAvatarFrameDef(frame);
  const serial = typeof seatNumber === "number" && seatNumber >= 1 && seatNumber <= 100
    ? ` #${seatNumber}`
    : "";
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-secondary/35 bg-secondary-container px-2 py-0.5 text-[10px] font-semibold text-on-secondary-container">
      <Sparkles className="h-3 w-3" aria-hidden="true" />
      {locale === "th" ? `${definition.nameTh}${serial}` : `${definition.nameEn}${serial}`}
    </span>
  );
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-11 w-11 text-sm",
  xl: "h-14 w-14 text-base",
};

const FRAME_SIZE_CLASSES: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  xs: "h-7 w-7",
  sm: "h-9 w-9",
  md: "h-10 w-10",
  lg: "h-12 w-12",
  xl: "h-16 w-16",
};

const TONE_CLASSES: Record<
  NonNullable<UserAvatarProps["highlight"]>,
  string
> = {
  none: "bg-primary-container text-on-primary-container ring-outline-variant",
  blue: "bg-primary text-white ring-primary/30",
  gold: "bg-honey-container text-on-honey-container ring-honey/70",
};

/**
 * Global circular Google Profile Avatar component.
 * Uses `referrerPolicy="no-referrer"` to prevent Google 403 hotlink blocks
 * and falls back gracefully to crisp initials if missing or broken.
 */
export function UserAvatar({
  src,
  name,
  size = "md",
  highlight = "none",
  frame = null,
  seatNumber = null,
  className = "",
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const cleanSrc = typeof src === "string" ? src.trim() : "";
  const showImage = Boolean(cleanSrc) && !imgFailed;
  const frameDef = frame && frame !== "none" ? getAvatarFrameDef(frame) : null;
  const showFrameEmblem =
    Boolean(frameDef?.emblemStyle) &&
    (size === "md" || size === "lg" || size === "xl");
  const frameEmblemTone =
    frameDef?.emblemStyle === "obsidian-gold"
      ? "border-[#FBBC04]/80 bg-[#14120C] text-[#FDE68A]"
      : frameDef?.emblemStyle === "royal-crown"
        ? "border-[#FFFDF7]/90 bg-[#FBBC04] text-[#2B1D00] dark:border-[#14120C]/85"
        : "border-[#FFFDF7]/90 bg-[#1557B0] text-white dark:border-[#14120C]/85";
  const avatarContents = showImage ? (
    <img
      src={cleanSrc}
      alt={name || "Ambassador"}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setImgFailed(true)}
      className="h-full w-full object-cover"
    />
  ) : (
    <span>{getInitials(name || "GSA")}</span>
  );

  if (frameDef?.ringClass) {
    return (
      <span
        className={`gsa-frame-ring ${frameDef.ringClass} relative inline-flex shrink-0 items-center justify-center rounded-full ${FRAME_SIZE_CLASSES[size]} ${className}`}
        title={frameDef.nameTh}
      >
        <span
          className={`relative z-[1] inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold ring-1 select-none ${SIZE_CLASSES[size]} ${TONE_CLASSES[highlight]}`}
          aria-hidden={!name ? true : undefined}
        >
          {avatarContents}
        </span>
        {showFrameEmblem ? (
          <span
            aria-hidden="true"
            className={`absolute -top-1.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border px-1.5 py-[1px] text-[9px] font-extrabold leading-[12px] tracking-[0.02em] shadow-sm ${frameEmblemTone}`}
          >
            {frameDef.emblemText}
          </span>
        ) : null}
        {typeof seatNumber === "number" && seatNumber >= 1 && seatNumber <= 100 ? (
          <span className="absolute -bottom-1.5 left-1/2 z-10 -translate-x-1/2 rounded-full border border-outline-variant bg-surface-container-lowest px-1.5 text-[9px] font-bold leading-[14px] text-on-surface">
            #{seatNumber}
          </span>
        ) : null}
      </span>
    );
  }

  const plainAvatar = (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold ring-1 select-none ${SIZE_CLASSES[size]} ${TONE_CLASSES[highlight]} ${className}`}
      aria-hidden={!name ? true : undefined}
    >
      {avatarContents}
    </span>
  );
  if (typeof seatNumber === "number" && seatNumber >= 1 && seatNumber <= 100) {
    return (
      <span className="relative inline-flex shrink-0">
        {plainAvatar}
        <span className="absolute -bottom-1.5 left-1/2 z-10 -translate-x-1/2 rounded-full border border-outline-variant bg-surface-container-lowest px-1.5 text-[9px] font-bold leading-[14px] text-on-surface">
          #{seatNumber}
        </span>
      </span>
    );
  }
  return plainAvatar;
}
