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
 * gliding smoothly right-to-left along a sleek `- - - - ^ -` wave track,
 * replacing raw member counts with authentic living social proof.
 */
export function ActiveGsaWaveRail({
  avatars,
  locale,
}: ActiveGsaWaveRailProps) {
  const isTh = locale === "th";

  // Ensure a smooth, continuous parade even if fewer than 10 profiles are returned
  const stream = useMemo(() => {
    if (avatars.length === 0) return [];
    const base = avatars.slice(0, 20);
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

  const totalDurationSec = Math.max(20, stream.length * 2.1);

  return (
    <section
      aria-label={isTh ? "GSA2 ที่ใช้งานอยู่" : "Active GSA2 Members"}
      className="relative overflow-hidden rounded-[26px] border border-outline-variant/55 bg-surface-container-lowest px-4 py-4 sm:px-6 sm:py-5"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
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

      {/* Wave Track Container: - - - - ^ - */}
      <div className="gsa-wave-rail relative h-[96px] w-full overflow-hidden">
        {/* Soft edge fade masks so avatars enter & exit organically */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-20 w-10 bg-gradient-to-r from-surface-container-lowest to-transparent sm:w-16"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-20 w-10 bg-gradient-to-l from-surface-container-lowest to-transparent sm:w-16"
          aria-hidden="true"
        />

        {/* Sleek `- - - - ^ -` SVG Track Line */}
        <svg
          viewBox="0 0 1000 96"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M 0 64 L 590 64 C 635 64 655 24 685 24 C 715 24 735 64 780 64 L 1000 64"
            fill="none"
            stroke="var(--md-sys-color-outline-variant)"
            strokeWidth="2"
            strokeDasharray="8 8"
            strokeLinecap="round"
            opacity="0.75"
          />
          <path
            d="M 615 64 C 646 64 662 24 685 24 C 708 24 724 64 755 64"
            fill="none"
            stroke="var(--md-sys-color-primary)"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>

        {/* Moving Framed GSA2 Profiles gliding right-to-left & riding over the ^ wave crest */}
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
                <div className="flex flex-col items-center gap-1">
                  <div className="rounded-full bg-surface-container-lowest p-0.5 shadow-xs">
                    <UserAvatar
                      src={person.avatar_url}
                      name={person.nickname}
                      size="md"
                      frame={sanitizeAvatarFrameId(person.avatar_frame)}
                    />
                  </div>
                  <span className="thai-safe max-w-[68px] truncate rounded-full bg-surface-container/90 px-1.5 py-0.5 text-[10px] font-semibold text-on-surface-variant">
                    {person.nickname}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Reduced-motion accessible static fallback */}
        <div className="gsa-wave-static hidden items-center gap-3 overflow-x-auto py-3">
          {avatars.slice(0, 14).map((person) => (
            <div
              key={`static-${person.uid}`}
              className="flex shrink-0 flex-col items-center gap-1"
            >
              <UserAvatar
                src={person.avatar_url}
                name={person.nickname}
                size="md"
                frame={sanitizeAvatarFrameId(person.avatar_frame)}
              />
              <span className="thai-safe max-w-[64px] truncate text-[10px] font-semibold text-on-surface-variant">
                {person.nickname}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
