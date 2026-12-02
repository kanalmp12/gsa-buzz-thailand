import type { ReactElement } from "react";

export type BeeReactionKey = "happy" | "love" | "support" | "fire" | "honey";

export const BEE_REACTIONS: Array<{
  key: BeeReactionKey;
  th: string;
  en: string;
  shortTh: string;
  shortEn: string;
}> = [
  { key: "happy", th: "ผึ้งดีใจ", en: "Happy", shortTh: "ดีใจ", shortEn: "Happy" },
  { key: "love", th: "ผึ้งรักเลย", en: "Love", shortTh: "รักเลย", shortEn: "Love" },
  { key: "support", th: "ผึ้งซัพพอร์ต", en: "Support", shortTh: "เชียร์", shortEn: "Cheer" },
  { key: "fire", th: "ผึ้งไฟลุก", en: "On fire", shortTh: "ไฟลุก", shortEn: "Fire" },
  { key: "honey", th: "ผึ้งน้ำผึ้ง", en: "Honey", shortTh: "น้ำผึ้ง", shortEn: "Honey" },
];

/** Expressive front-facing chibi bee emoji SVG per reaction, distinct at 28–36px. */
export function BeeIcon({
  kind,
  className = "h-8 w-8",
}: {
  kind: BeeReactionKey;
  className?: string;
}): ReactElement {
  switch (kind) {
    case "happy":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true" focusable="false">
          {/* Sky-blue outstretched wings */}
          <ellipse cx="8.5" cy="17" rx="5.5" ry="4" transform="rotate(-24 8.5 17)" fill="#BAE6FD" stroke="#38BDF8" strokeWidth="1.2" />
          <ellipse cx="27.5" cy="17" rx="5.5" ry="4" transform="rotate(24 27.5 17)" fill="#BAE6FD" stroke="#38BDF8" strokeWidth="1.2" />
          {/* Curved antennae */}
          <path d="M14.5 9.5c-.8-2.6-2.4-3.8-4-4" stroke="#3B2A0A" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <circle cx="10.2" cy="5.4" r="1.4" fill="#3B2A0A" />
          <path d="M21.5 9.5c.8-2.6 2.4-3.8 4-4" stroke="#3B2A0A" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <circle cx="25.8" cy="5.4" r="1.4" fill="#3B2A0A" />
          {/* Round sunlit bee head */}
          <ellipse cx="18" cy="20" rx="10.5" ry="9.8" fill="#FBBC04" stroke="#3B2A0A" strokeWidth="1.5" />
          {/* Lower stripe accent */}
          <path d="M9.6 25.5c2.2 1.2 14.6 1.2 16.8 0" stroke="#3B2A0A" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          {/* Happy squinting ^ ^ eyes */}
          <path d="M11.6 17.5q1.9-2.4 3.8 0" stroke="#3B2A0A" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M20.6 17.5q1.9-2.4 3.8 0" stroke="#3B2A0A" strokeWidth="2" strokeLinecap="round" fill="none" />
          {/* Rosy cheeks */}
          <ellipse cx="10.6" cy="20.6" rx="2" ry="1.2" fill="#FF8A9E" opacity=".9" />
          <ellipse cx="25.4" cy="20.6" rx="2" ry="1.2" fill="#FF8A9E" opacity=".9" />
          {/* Wide grinning mouth + tongue */}
          <path d="M13.5 20.4h9c-.3 3.6-2.2 5.2-4.5 5.2s-4.2-1.6-4.5-5.2Z" fill="#3B2A0A" stroke="#3B2A0A" strokeWidth="1" strokeLinejoin="round" />
          <path d="M15.4 23.4c.7-.9 4.5-.9 5.2 0-.7 1.3-1.8 1.9-2.6 1.9s-1.9-.6-2.6-1.9Z" fill="#FB7185" />
        </svg>
      );

    case "love":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true" focusable="false">
          {/* Translucent wings */}
          <ellipse cx="8" cy="18" rx="5.2" ry="3.8" transform="rotate(-22 8 18)" fill="#BAE6FD" stroke="#38BDF8" strokeWidth="1.2" />
          <ellipse cx="28" cy="18" rx="5.2" ry="3.8" transform="rotate(22 28 18)" fill="#BAE6FD" stroke="#38BDF8" strokeWidth="1.2" />
          {/* Antennae */}
          <path d="M14.5 10.5c-.8-2.3-2.2-3.5-3.6-3.7" stroke="#3B2A0A" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <circle cx="10.6" cy="6.6" r="1.3" fill="#3B2A0A" />
          <path d="M21 10.5c.6-2 1.8-3 3-3.4" stroke="#3B2A0A" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <circle cx="24.2" cy="7" r="1.2" fill="#3B2A0A" />
          {/* Bee head */}
          <ellipse cx="17.5" cy="21" rx="10" ry="9.5" fill="#FBBC04" stroke="#3B2A0A" strokeWidth="1.5" />
          {/* Oversized Google-Red heart eyes */}
          <path
            d="M13 17.3c-1.1-1.5-3.3-.6-2.8 1.2.4 1.3 2.8 3 2.8 3s2.4-1.7 2.8-3c.5-1.8-1.7-2.7-2.8-1.2Z"
            fill="#EA4335"
            stroke="#FFFDF7"
            strokeWidth="0.7"
          />
          <path
            d="M22 17.3c-1.1-1.5-3.3-.6-2.8 1.2.4 1.3 2.8 3 2.8 3s2.4-1.7 2.8-3c.5-1.8-1.7-2.7-2.8-1.2Z"
            fill="#EA4335"
            stroke="#FFFDF7"
            strokeWidth="0.7"
          />
          {/* Rosy cheeks */}
          <ellipse cx="10.4" cy="22.4" rx="1.8" ry="1.1" fill="#FF8A9E" opacity=".95" />
          <ellipse cx="24.6" cy="22.4" rx="1.8" ry="1.1" fill="#FF8A9E" opacity=".95" />
          {/* Sweet w-smile */}
          <path d="M14.5 23.6c.8 1.2 2.2 1.2 3 0 .8 1.2 2.2 1.2 3 0" stroke="#3B2A0A" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          {/* Popping coral-red heart top-right */}
          <path
            d="M28.2 6.8c-1.7-2.2-5-.8-4.2 1.8.6 1.9 4.2 4.3 4.2 4.3s3.6-2.4 4.2-4.3c.8-2.6-2.5-4-4.2-1.8Z"
            fill="#FF4D6D"
            stroke="#FFFDF7"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="26.4" cy="7.4" r="0.8" fill="#FFFDF7" opacity=".85" />
        </svg>
      );

    case "support":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true" focusable="false">
          {/* Wings */}
          <ellipse cx="8" cy="17.5" rx="5.2" ry="3.8" transform="rotate(-22 8 17.5)" fill="#BAE6FD" stroke="#38BDF8" strokeWidth="1.2" />
          <ellipse cx="28" cy="17.5" rx="5.2" ry="3.8" transform="rotate(22 28 17.5)" fill="#BAE6FD" stroke="#38BDF8" strokeWidth="1.2" />
          {/* Antennae */}
          <path d="M14.5 9.5c-.8-2.3-2.2-3.5-3.6-3.7" stroke="#3B2A0A" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <circle cx="10.6" cy="5.6" r="1.3" fill="#3B2A0A" />
          <path d="M21.5 9.5c.8-2.3 2.2-3.5 3.6-3.7" stroke="#3B2A0A" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <circle cx="25.4" cy="5.6" r="1.3" fill="#3B2A0A" />
          {/* Bee head */}
          <ellipse cx="17.5" cy="19.5" rx="10" ry="9.5" fill="#FBBC04" stroke="#3B2A0A" strokeWidth="1.5" />
          {/* Emerald-green headband */}
          <path
            d="M8.6 15.8c4.6-2.4 13.2-2.4 17.8 0l.5-2.6c-5-2.7-13.8-2.7-18.8 0l.5 2.6Z"
            fill="#188038"
            stroke="#0F5132"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path d="M12.5 13.4h10" stroke="#4ADE80" strokeWidth="1.1" strokeLinecap="round" opacity=".8" />
          {/* Cheerful winking eye & bright eye */}
          <circle cx="13.2" cy="19.4" r="1.6" fill="#3B2A0A" />
          <circle cx="12.7" cy="18.9" r="0.55" fill="#FFFDF7" />
          <path d="M19.8 19.6q1.9-2 3.6 0" stroke="#3B2A0A" strokeWidth="1.9" strokeLinecap="round" fill="none" />
          <path d="M14.2 22.8q3 2.4 6 0" stroke="#3B2A0A" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          {/* Prominent Emerald Check Badge bottom-right */}
          <circle cx="26.5" cy="26.5" r="7" fill="#188038" stroke="#FFFDF7" strokeWidth="2" />
          <path
            d="M23.2 26.6l2.2 2.2 4.4-4.6"
            stroke="#FFFDF7"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );

    case "fire":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true" focusable="false">
          {/* Spiky outer red-orange flame aura rising above the head */}
          <path
            d="M18 2.2c2.2 3.2 4.4 5 5.2 7.8 1.4-1 2.7-2.6 3.1-4.5 2.7 3.4 4.2 7.2 4.2 11.3 0 7.6-5.6 13.7-12.5 13.7S5.5 24.4 5.5 16.8c0-4.4 1.9-8.3 4.8-11.2.4 2.2 1.6 3.7 3 4.5.7-3 2.4-5.2 4.7-7.9Z"
            fill="#DC2626"
            stroke="#7F1D1D"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Inner orange flame */}
          <path
            d="M18 6.4c1.6 2.5 3.1 4.2 3.6 6.2 1-.7 1.8-1.8 2.2-3 1.9 2.3 3.2 5 3.2 8 0 5.4-4 9.7-9 9.7s-9-4.3-9-9.7c0-3 1.3-5.8 3.2-8 .4 1.3 1.2 2.4 2.3 3 .5-2.1 1.7-4 3.5-6.2Z"
            fill="#F97316"
          />
          {/* Yellow flicker tip */}
          <path d="M18 8.4c1.3 2 2.4 3.7 2.4 5.4 0 1.4-1.1 2.6-2.4 2.6s-2.4-1.2-2.4-2.6c0-1.7 1.1-3.4 2.4-5.4Z" fill="#FDE047" />
          {/* Bee head nestled inside flame */}
          <ellipse cx="18" cy="22.8" rx="9.2" ry="8.2" fill="#FBBC04" stroke="#3B2A0A" strokeWidth="1.5" />
          {/* Cool angular sunglasses */}
          <path
            d="M9.8 19.6h6.8c.3 0 .5.3.4.7l-.7 3.1c-.3 1.1-1.3 1.9-2.5 1.9h-1.8c-1.3 0-2.3-.9-2.5-2.2l-.3-2.9c0-.4.2-.6.6-.6Zm9.6 0h6.8c.4 0 .6.2.6.6l-.3 2.9c-.2 1.3-1.2 2.2-2.5 2.2h-1.8c-1.2 0-2.2-.8-2.5-1.9l-.7-3.1c-.1-.4.1-.7.4-.7Z"
            fill="#1C1917"
          />
          <path d="M16.2 20.6h3.6" stroke="#1C1917" strokeWidth="1.8" strokeLinecap="round" />
          {/* Sunglasses diagonal shine */}
          <path d="M11.6 20.8l2 2.6M21.2 20.8l2 2.6" stroke="#FFFDF7" strokeWidth="1.1" strokeLinecap="round" opacity=".8" />
          {/* Confident smirk */}
          <path d="M15.4 27.2c1.8.8 4 .4 5.2-.9" stroke="#3B2A0A" strokeWidth="1.7" strokeLinecap="round" fill="none" />
        </svg>
      );

    case "honey":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true" focusable="false">
          {/* Wings behind pot */}
          <ellipse cx="8.5" cy="13.5" rx="4.6" ry="3.2" transform="rotate(-24 8.5 13.5)" fill="#BAE6FD" stroke="#38BDF8" strokeWidth="1.2" />
          <ellipse cx="27.5" cy="13.5" rx="4.6" ry="3.2" transform="rotate(24 27.5 13.5)" fill="#BAE6FD" stroke="#38BDF8" strokeWidth="1.2" />
          {/* Peeking bee head */}
          <circle cx="18" cy="14.5" r="7.5" fill="#FBBC04" stroke="#3B2A0A" strokeWidth="1.5" />
          {/* Antennae */}
          <path d="M15.4 7.8c-.5-1.7-1.6-2.6-2.7-2.7" stroke="#3B2A0A" strokeWidth="1.4" strokeLinecap="round" fill="none" />
          <circle cx="12.5" cy="5" r="1.1" fill="#3B2A0A" />
          <path d="M20.6 7.8c.5-1.7 1.6-2.6 2.7-2.7" stroke="#3B2A0A" strokeWidth="1.4" strokeLinecap="round" fill="none" />
          <circle cx="23.5" cy="5" r="1.1" fill="#3B2A0A" />
          {/* Starry bee eyes */}
          <circle cx="15" cy="13.8" r="1.4" fill="#3B2A0A" />
          <circle cx="14.5" cy="13.3" r="0.5" fill="#FFFDF7" />
          <circle cx="21" cy="13.8" r="1.4" fill="#3B2A0A" />
          <circle cx="20.5" cy="13.3" r="0.5" fill="#FFFDF7" />
          <ellipse cx="13" cy="15.7" rx="1.3" ry="0.8" fill="#FF8A9E" opacity=".9" />
          <ellipse cx="23" cy="15.7" rx="1.3" ry="0.8" fill="#FF8A9E" opacity=".9" />
          {/* Chunky terracotta-amber honey pot body */}
          <path
            d="M9.5 18.8h17c1.9 2.5 2.3 7.8.4 11.4-1.2 2.2-3.5 3.1-8.9 3.1s-7.7-.9-8.9-3.1c-1.9-3.6-1.5-8.9.4-11.4Z"
            fill="#D97706"
            stroke="#78350F"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Pot rim */}
          <rect x="8.2" y="16.5" width="19.6" height="3.6" rx="1.8" fill="#B45309" stroke="#78350F" strokeWidth="1.3" />
          {/* Thick golden dripping honey glaze over rim */}
          <path
            d="M9.2 17.2h17.6c.4 1.2.1 2.2-.8 2.6-.7.3-1.4.4-1.6 1.9-.2 1.2-.8 2-1.6 2s-1.3-.9-1.5-2.1c-.2-1-.9-1.3-1.8-1.3-1 0-1.4.8-1.6 2.8-.2 1.7-.9 2.7-1.9 2.7s-1.7-1-1.9-2.7c-.2-1.8-.6-2.5-1.5-2.6-1.2-.1-2.5-.6-3.4-3.3Z"
            fill="#FACC15"
            stroke="#78350F"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path d="M12.5 18.3h7" stroke="#FEF9C3" strokeWidth="1.1" strokeLinecap="round" opacity=".9" />
          {/* Top-right golden sparkle */}
          <path
            d="M29.5 5.2l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z"
            fill="#FACC15"
            stroke="#78350F"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
