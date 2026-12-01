import type { ReactElement } from "react";

export type BeeReactionKey = "happy" | "love" | "support" | "fire" | "honey";

export const BEE_REACTIONS: Array<{ key: BeeReactionKey; th: string; en: string }> = [
  { key: "happy", th: "ผึ้งดีใจ", en: "Happy" },
  { key: "love", th: "ผึ้งรักเลย", en: "Love" },
  { key: "support", th: "ผึ้งซัพพอร์ต", en: "Support" },
  { key: "fire", th: "ผึ้งไฟลุก", en: "On fire" },
  { key: "honey", th: "ผึ้งน้ำผึ้ง", en: "Honey" },
];

/** Flat vector bee: shared body, a different accent per reaction. */
export function BeeIcon({ kind, className = "h-7 w-7" }: { kind: BeeReactionKey; className?: string }): ReactElement {
  const accent: Record<BeeReactionKey, ReactElement> = {
    happy: <path d="M12.5 21.5q3.5 3 7 0" stroke="#3B2A0A" strokeWidth="1.8" strokeLinecap="round" fill="none" />,
    love: <path d="M20 8.5c-1.5-2-4-.5-2.5 1.5l2.5 2 2.5-2c1.5-2-1-3.5-2.5-1.5z" fill="#EA4335" transform="translate(-4 14)" />,
    support: <path d="M10 15l3.2 3.2L21 10.5" stroke="#188038" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" transform="translate(1 2)" />,
    fire: <path d="M16 4c1 3 4 4 4 7.5a4 4 0 0 1-8 0c0-1.5.8-2.5 1.5-3.5.2 1 .8 1.5 1.5 1.5C15 7.5 15.2 5.5 16 4z" fill="#F97316" transform="translate(7 -2) scale(.6)" />,
    honey: <path d="M16 6l4 2.3v4.6L16 15.2l-4-2.3V8.3z" fill="#F5B400" stroke="#B45309" strokeWidth="1.2" transform="translate(5 0) scale(.9)" />,
  };
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <ellipse cx="9" cy="10" rx="5" ry="7" fill="#BFDBFE" opacity=".85" transform="rotate(-25 9 10)" />
      <ellipse cx="22" cy="9" rx="5" ry="7" fill="#BFDBFE" opacity=".85" transform="rotate(25 22 9)" />
      <ellipse cx="16" cy="19" rx="10" ry="8.5" fill="#FBBC04" />
      <path d="M11 11.5q-.8 7 0 15M16.5 11q-.8 7.5 0 16" stroke="#3B2A0A" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <circle cx="21.5" cy="17" r="1.3" fill="#3B2A0A" />
      <circle cx="26" cy="17.5" r="0" />
      {kind === "happy" ? <path d="M19.5 21.5q2.5 2.2 5 0" stroke="#3B2A0A" strokeWidth="1.6" strokeLinecap="round" fill="none" /> : null}
      {kind !== "happy" ? accent[kind] : null}
    </svg>
  );
}
