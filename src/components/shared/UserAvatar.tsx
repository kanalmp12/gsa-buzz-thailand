"use client";

import { useEffect, useState } from "react";
import { Crown } from "lucide-react";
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

export function UserAvatar({
  src,
  name,
  size = "md",
  highlight = "none",
  frame = null,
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
  const showEmblem =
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

  return (
    <span
      className={`gsa-frame-ring ${frameDef.ringClass} shrink-0 ${className}`}
      title={frameDef.nameTh}
    >
      {avatarCore}
      {showEmblem && frameDef.emblemStyle === "obsidian-gold" ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-1.5 left-1/2 z-10 -translate-x-1/2 rounded-full border border-[#F59E0B]/80 bg-[#0F172A] px-1.5 py-[1px] text-[8px] font-extrabold leading-none tracking-tight text-[#FDE68A] shadow-sm"
        >
          F100
        </span>
      ) : showEmblem && frameDef.emblemStyle === "royal-crown" ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 left-1/2 z-10 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full border border-[#FFFBEB] bg-[#0F172A] text-[#FBBF24] shadow-sm"
        >
          <Crown className="h-2.5 w-2.5 stroke-[2.5]" />
        </span>
      ) : null}
    </span>
  );
}
