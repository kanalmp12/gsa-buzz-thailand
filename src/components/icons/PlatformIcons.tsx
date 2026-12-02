"use client";

import { ExternalLink, Globe } from "lucide-react";
import { getSocialPlatformLabel, sanitizeSocialLinks } from "@/lib/social";
import type { PlatformType, SocialLinkItem, SocialPlatform } from "@/types/buzz";

export function mapClipPlatformToSocial(platform: PlatformType): SocialPlatform {
  switch (platform) {
    case "TIKTOK":
      return "tiktok";
    case "REELS":
      return "instagram";
    case "SHORTS":
      return "youtube";
    default:
      return "other";
  }
}

export function PlatformIcon({
  platform,
  className = "h-4 w-4 shrink-0",
}: {
  platform: SocialPlatform | PlatformType;
  className?: string;
}) {
  const normalized: SocialPlatform =
    platform === "TIKTOK" ||
    platform === "REELS" ||
    platform === "SHORTS" ||
    platform === "OTHER"
      ? mapClipPlatformToSocial(platform)
      : platform;

  switch (normalized) {
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            fill="currentColor"
            d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.3a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.76a8.26 8.26 0 0 0 4.77 1.52V6.84a4.84 4.84 0 0 1-1.01-.15Z"
          />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect
            x="3"
            y="3"
            width="18"
            height="18"
            rx="5"
            stroke="#C13584"
            strokeWidth="2"
          />
          <circle cx="12" cy="12" r="4" stroke="#C13584" strokeWidth="2" />
          <circle cx="17.5" cy="6.5" r="1.2" fill="#C13584" />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            fill="#DC2626"
            d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.19C1.96 8.91 1.96 12 1.96 12s0 3.09.46 4.81a2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95c.46-1.72.46-4.81.46-4.81s0-3.09-.46-4.81ZM9.98 15.05V8.95L15.24 12l-5.26 3.05Z"
          />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            fill="#1877F2"
            d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.13 8.44 9.88v-6.99H7.9V12h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.19 2.24.19v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.77l-.44 2.89h-2.33v6.99C18.34 21.13 22 16.99 22 12Z"
          />
        </svg>
      );
    case "x":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            fill="currentColor"
            d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z"
          />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            fill="#0A66C2"
            d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z"
          />
        </svg>
      );
    default:
      return <Globe className={`${className} text-on-surface-variant stroke-[1.5]`} aria-hidden="true" />;
  }
}

export function SocialLinkIconRow({
  links,
  legacyHandle,
  showHandleOnSingle = false,
}: {
  links?: SocialLinkItem[] | null;
  legacyHandle?: string | null;
  showHandleOnSingle?: boolean;
}) {
  const resolved = sanitizeSocialLinks(links, legacyHandle);
  if (resolved.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {resolved.map((item) => {
        const label = getSocialPlatformLabel(item.platform);
        const showText = showHandleOnSingle && resolved.length === 1;
        return (
          <a
            key={`${item.platform}:${item.url}`}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            title={`${label}: ${item.handle}`}
            aria-label={`${label} ${item.handle}`}
            className={
              showText
                ? "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low px-2.5 text-xs font-medium text-on-surface transition-colors hover:bg-surface-container"
                : "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-low text-on-surface transition-colors hover:bg-surface-container"
            }
          >
            <PlatformIcon platform={item.platform} className="h-4 w-4 shrink-0" />
            {showText ? (
              <>
                <span className="max-w-[120px] truncate">{item.handle}</span>
                <ExternalLink className="h-3.5 w-3.5 text-muted stroke-[1.5]" aria-hidden="true" />
              </>
            ) : null}
          </a>
        );
      })}
    </div>
  );
}

/**
 * Clean hexagonal Honey comb/drop mark replacing raw honey emoji
 */
export function HoneyIcon({
  className = "h-3.5 w-3.5 shrink-0",
  monochrome = false,
}: {
  className?: string;
  monochrome?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 2.25 19.79 6.75v9L12 20.25 4.21 15.75v-9L12 2.25Z"
        fill={monochrome ? "currentColor" : "#FBBC04"}
        fillOpacity={monochrome ? 0.22 : 1}
        stroke={monochrome ? "currentColor" : "#B45309"}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M12 6.5 16 8.8v4.6L12 15.7 8 13.4V8.8L12 6.5Z"
        fill={monochrome ? "currentColor" : "#FEF7E0"}
        fillOpacity={monochrome ? 1 : 0.65}
      />
    </svg>
  );
}

/**
 * Clean Buzz energy lightning bolt replacing raw bolt emoji
 */
export function BuzzBoltIcon({
  className = "h-3.5 w-3.5 shrink-0",
  monochrome = false,
}: {
  className?: string;
  monochrome?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M13.5 2.5 5 13.5h6.2l-1.2 8 9-11h-6.2l.7-8Z"
        fill={monochrome ? "currentColor" : "#1A73E8"}
        stroke={monochrome ? "currentColor" : "#174EA6"}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

