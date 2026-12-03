"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import type { LandingActiveAvatar } from "@/types/buzz";

export interface ActiveGsaWaveRailProps {
  avatars: LandingActiveAvatar[];
  locale: "th" | "en";
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Computes C1-continuous cosine bell arch elevation in [0..1] for normalized x `u`.
 */
function getArchLift(u: number, uCenter: number, halfW: number): number {
  const start = uCenter - halfW;
  const end = uCenter + halfW;
  if (u <= start || u >= end) return 0;
  const t = (u - start) / (end - start);
  return 0.5 * (1 - Math.cos(2 * Math.PI * t));
}

/**
 * Displays real active GSA2 profiles (with their real equipped frames)
 * gliding smoothly right-to-left along a solid `———^——` wave track.
 * Uses exact pixel spacing via ResizeObserver so mobile never crowds
 * (3-4 clear avatars at once) and iPad/desktop showcases big 64px avatars.
 */
export function ActiveGsaWaveRail({
  avatars,
  locale,
}: ActiveGsaWaveRailProps) {
  const isTh = locale === "th";
  const railRef = useRef<HTMLDivElement | null>(null);
  const runnerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const nameRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const pausedRef = useRef(false);

  const [railWidth, setRailWidth] = useState<number>(820);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  // Deduplicate and preserve up to 24 real GSA2 members
  const stream = useMemo(() => {
    if (avatars.length === 0) return [];
    const base = avatars.slice(0, 24);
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

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.round(el.clientWidth);
      if (next > 0) setRailWidth(next);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isMobile = railWidth < 600;
  const railHeight = isMobile ? 152 : 178;
  const baseY = isMobile ? 102 : 118;
  const archHeight = isMobile ? 44 : 54;
  const uCenter = isMobile ? 0.5 : 0.6;
  const halfW = isMobile ? 0.34 : 0.24;
  const gapPx = isMobile ? 114 : 138;
  const speedPxPerSec = isMobile ? 38 : 44;

  // Build exact solid SVG paths matching the mathematical arch curve
  const { baseTrackPath, archHighlightPath } = useMemo(() => {
    const samples = 72;
    const basePts: string[] = [];
    for (let i = 0; i <= samples; i += 1) {
      const u = i / samples;
      const x = u * 1000;
      const y = baseY - getArchLift(u, uCenter, halfW) * archHeight;
      basePts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }

    const archSamples = 32;
    const startU = Math.max(0, uCenter - halfW);
    const endU = Math.min(1, uCenter + halfW);
    const archPts: string[] = [];
    for (let i = 0; i <= archSamples; i += 1) {
      const u = startU + ((endU - startU) * i) / archSamples;
      const x = u * 1000;
      const y = baseY - getArchLift(u, uCenter, halfW) * archHeight;
      archPts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }

    return {
      baseTrackPath: basePts.join(" "),
      archHighlightPath: archPts.join(" "),
    };
  }, [archHeight, baseY, halfW, uCenter]);

  useEffect(() => {
    if (reducedMotion || stream.length === 0) return;

    const marginPx = 92;
    const totalLoopPx = Math.max(railWidth + marginPx * 2, stream.length * gapPx);
    let offsetPx = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      if (!pausedRef.current) {
        offsetPx = (offsetPx + dt * speedPxPerSec) % totalLoopPx;
      }

      for (let i = 0; i < stream.length; i += 1) {
        const el = runnerRefs.current[i];
        if (!el) continue;

        // Right-to-left continuous pixel position
        const rawPos = (offsetPx + i * gapPx) % totalLoopPx;
        const x = totalLoopPx - rawPos - marginPx;

        if (x < -marginPx || x > railWidth + marginPx) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
          continue;
        }

        const u = x / Math.max(1, railWidth);
        const lift = getArchLift(u, uCenter, halfW);
        const y = baseY - lift * archHeight;
        const scale = 1 + lift * 0.22;
        const fadeWidth = isMobile ? 38 : 56;
        const edgeAlpha = clamp01(Math.min(x, railWidth - x) / fadeWidth);

        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
        el.style.opacity = edgeAlpha.toFixed(3);
        el.style.zIndex = String(Math.round(10 + lift * 20));
        el.style.pointerEvents = edgeAlpha > 0.2 ? "auto" : "none";

        const nameEl = nameRefs.current[i];
        if (nameEl) {
          // Name gently fades in as it begins climbing the arch and fades out descending
          const nameAlpha = smoothstep(0.06, 0.36, lift) * edgeAlpha;
          nameEl.style.opacity = nameAlpha.toFixed(3);
          nameEl.style.transform = `translateY(${((1 - nameAlpha) * 7).toFixed(1)}px)`;
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    archHeight,
    baseY,
    gapPx,
    halfW,
    isMobile,
    railWidth,
    reducedMotion,
    speedPxPerSec,
    stream.length,
    uCenter,
  ]);

  if (stream.length === 0) return null;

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

      {reducedMotion ? (
        <div className="flex items-center gap-4 overflow-x-auto py-4">
          {avatars.slice(0, 16).map((person) => (
            <div
              key={`static-${person.uid}`}
              className="flex shrink-0 flex-col items-center gap-1.5"
            >
              <UserAvatar
                src={person.avatar_url}
                name={person.nickname}
                size={isMobile ? "lg" : "xl"}
                frame={sanitizeAvatarFrameId(person.avatar_frame)}
              />
              <span className="thai-safe max-w-[88px] truncate text-xs font-semibold text-on-surface-variant">
                {person.nickname}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div
          ref={railRef}
          onMouseEnter={() => {
            pausedRef.current = true;
          }}
          onMouseLeave={() => {
            pausedRef.current = false;
          }}
          style={{ height: `${railHeight}px` }}
          className="relative w-full overflow-hidden select-none"
        >
          {/* Soft side fade masks */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 z-30 w-8 bg-gradient-to-r from-surface-container-lowest to-transparent sm:w-16"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 z-30 w-8 bg-gradient-to-l from-surface-container-lowest to-transparent sm:w-16"
            aria-hidden="true"
          />

          {/* Solid ———^—— SVG Track Line aligned 1:1 with runner physics */}
          <svg
            viewBox={`0 0 1000 ${railHeight}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <path
              d={baseTrackPath}
              fill="none"
              stroke="var(--md-sys-color-outline-variant)"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.82"
            />
            <path
              d={archHighlightPath}
              fill="none"
              stroke="var(--md-sys-color-primary)"
              strokeWidth="3.2"
              strokeLinecap="round"
              opacity="0.78"
            />
          </svg>

          {/* Real Framed GSA2 Avatars gliding right-to-left */}
          <div className="absolute inset-0">
            {stream.map((person, idx) => (
              <div
                key={`${person.uid}-${idx}`}
                ref={(el) => {
                  runnerRefs.current[idx] = el;
                }}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  opacity: 0,
                  willChange: "transform, opacity",
                }}
                title={person.nickname}
              >
                <div className="relative flex flex-col items-center">
                  <div className="rounded-full bg-surface-container-lowest p-1 shadow-sm">
                    <UserAvatar
                      src={person.avatar_url}
                      name={person.nickname}
                      size={isMobile ? "lg" : "xl"}
                      frame={sanitizeAvatarFrameId(person.avatar_frame)}
                    />
                  </div>
                  <span
                    ref={(el) => {
                      nameRefs.current[idx] = el;
                    }}
                    style={{
                      opacity: 0,
                      willChange: "opacity, transform",
                    }}
                    className="thai-safe pointer-events-none absolute top-full mt-1.5 max-w-[108px] truncate rounded-full border border-outline-variant/50 bg-surface-container-lowest/95 px-2.5 py-0.5 text-xs font-bold text-on-surface shadow-xs"
                  >
                    {person.nickname}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
