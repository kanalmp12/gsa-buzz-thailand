"use client";

import { useEffect, useState } from "react";
import { getInitials } from "@/lib/buzz";

export interface UserAvatarProps {
  src?: string | null;
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  highlight?: "none" | "blue" | "gold";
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
 * Global circular Google Profile Avatar component.
 * Uses `referrerPolicy="no-referrer"` to prevent Google 403 hotlink blocks
 * and falls back gracefully to crisp initials if missing or broken.
 */
export function UserAvatar({
  src,
  name,
  size = "md",
  highlight = "none",
  className = "",
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const cleanSrc = typeof src === "string" ? src.trim() : "";
  const showImage = Boolean(cleanSrc) && !imgFailed;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold ring-1 select-none ${SIZE_CLASSES[size]} ${TONE_CLASSES[highlight]} ${className}`}
      aria-hidden={!name ? true : undefined}
    >
      {showImage ? (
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
      )}
    </span>
  );
}
