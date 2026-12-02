"use client";

import { useMemo, type CSSProperties } from "react";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import type { LandingActiveAvatar } from "@/types/buzz";

export interface ActiveGsaWaveRailProps {
  avatars: LandingActiveAvatar[];
  locale: "th" | "en";
}

/**
 * Displays real active GSA2 profiles (with their real equipped frames)
 * gliding smoothly right-to-left along a solid `———^——` wave track.
 * Avatars rise and enlarge across the wide crest while their nickname
 * fades in on ascent and fades out on descent.
 */
export function ActiveGsaWaveRail({
  avatars,
  locale,
}: ActiveGsaWaveRailProps) {
  const isTh = locale === "th";

  // Keep comfortable spacing for larger framed avatars while looping continuously
  const stream = useMemo(() => {
    if (avatars.length === 0) return [];
    const base = avatars.slice(0, 14);
    if (base.length >= 10) return base;
    const repeated: LandingActiveAvatar[] = [];
    while (repeated.length < 10) {
      for (const item of base) {
        if (repeated.length >= 10) break;
        repeated.push(item);
      }
    }
    return repeated;
  }, [avatars]);

  if (stream.length === 0) return null;

  const totalDurationSec = Math.max(28, stream.length * 2.8);

  return (
    <section
      aria-label={isTh ? "GSA2 ที่ใช้งานอยู่" : "Active GSA2 Members"}
      className="relative overflow-hidden rounded-[26px] border border-outline-variant/55 bg-surface-container-lowest px-4 py-4 sm:px-6 sm:py-5"
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full bg-secondary shadow-[0_0_0_4px_rgba(24,128,56,0.16)]"
            aria-hidden="true"
          />
          <h2 className="thai-safe text-sm font-bold tracking-tight text-on-surface sm:text-base">
            {isTh ? "GSA2 ที่ใช้งานอยู่" : "Active GSA2 Members"}
          </h2>
        </div>
        <span className="thai-safe text-[11px] font-medium text-on-surface-variant">
          {isTh ? "สมาชิกตัวจริงที่ออนไลน์ร่วมปั๊มใจ" : "Real ambassadors active now"}
        </span>
      </div>

      {/* Taller Wave Track Container: solid ———^—— with wide spotlight arch */}
      <div className="gsa-wave-rail relative h-[146px] w-full overflow-hidden sm:h-[160px]">
        {/* Soft edge fade masks */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-20 w-10 bg-gradient-to-r from-surface-container-lowest to-transparent sm:w-20"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-20 w-10 bg-gradient-to-l from-surface-container-lowest to-transparent sm:w-20"
          aria-hidden="true"
        />

        {/* Solid ———^—— SVG Track Line with wider graceful crest */}
        <svg
          viewBox="0 0 1000 150"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M 0 96 L 470 96 C 540 96 580 38 650 38 C 720 38 760 96 830 96 L 1000 96"
            fill="none"
            stroke="var(--md-sys-color-outline-variant)"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.82"
          />
          <path
            d="M 485 96 C 548 96 584 38 650 38 C 716 38 752 96 815 96"
            fill="none"
            stroke="var(--md-sys-color-primary)"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.72"
          />
        </svg>

        {/* Larger Framed GSA2 Profiles gliding right-to-left & revealing name on the crest */}
        <div className="gsa-wave-track absolute inset-0">
          {stream.map((person, idx) => {
            const delaySec = -((idx / stream.length) * totalDurationSec);
            return (
              <div
                key={`${person.uid}-${idx}`}
                className="gsa-wave-runner"
                style={
                  {
                    "--gsa-wave-duration": `${totalDurationSec.toFixed(2)}s`,
                    "--gsa-wave-delay": `${delaySec.toFixed(2)}s`,
                  } as CSSProperties
                }
                title={person.nickname}
              >
                <div className="flex flex-col items-center gap-1.5">
                  <div className="rounded-full bg-surface-container-lowest p-1 shadow-sm">
                    <UserAvatar
                      src={person.avatar_url}
                      name={person.nickname}
                      size="lg"
                      frame={sanitizeAvatarFrameId(person.avatar_frame)}
                    />
                  </div>
                  <span className="gsa-wave-name thai-safe max-w-[96px] truncate rounded-full border border-outline-variant/45 bg-surface-container-lowest/95 px-2.5 py-0.5 text-[11px] font-bold text-on-surface shadow-xs">
                    {person.nickname}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Reduced-motion accessible static fallback */}
        <div className="gsa-wave-static hidden items-center gap-4 overflow-x-auto py-4">
          {avatars.slice(0, 14).map((person) => (
            <div
              key={`static-${person.uid}`}
              className="flex shrink-0 flex-col items-center gap-1.5"
            >
              <UserAvatar
                src={person.avatar_url}
                name={person.nickname}
                size="lg"
                frame={sanitizeAvatarFrameId(person.avatar_frame)}
              />
              <span className="thai-safe max-w-[82px] truncate text-[11px] font-semibold text-on-surface-variant">
                {person.nickname}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
