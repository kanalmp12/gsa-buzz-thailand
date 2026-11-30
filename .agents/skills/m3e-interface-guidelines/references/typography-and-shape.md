# Typography Scale, Thai Script & Shape System

> **Scope note:** Sections 1–5 capture official **Material 3 (M3)** and **M3 Expressive** typography and shape specifications. Section 6 defines **GSA Buzz project-specific mappings**.

---

## 1. Official M3 Baseline Type Scale (15 Styles)

M3 organizes typography into **5 semantic roles** (`Display`, `Headline`, `Title`, `Body`, `Label`), each in **3 sizes** (`Large`, `Medium`, `Small`):

| Role & Size | Font Size | Line Height | Weight (Baseline) | Tracking (Letter Spacing) | Primary M3 Use Case |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Display Large** | `57px` | `64px` | Regular (`400`) | `-0.25px` | Hero numerals, large-screen focal text |
| **Display Medium** | `45px` | `52px` | Regular (`400`) | `0px` | Hero statements, editorial splash headers |
| **Display Small** | `36px` | `44px` | Regular (`400`) | `0px` | Compact hero titles, big counters |
| **Headline Large** | `32px` | `40px` | Regular (`400`) | `0px` | Top-level screen headings |
| **Headline Medium** | `28px` | `36px` | Regular (`400`) | `0px` | Primary section headings |
| **Headline Small** | `24px` | `32px` | Regular (`400`) | `0px` | Mobile screen headers, sheet titles |
| **Title Large** | `22px` | `28px` | Regular (`400`) | `0px` | App bar titles, dialog headers |
| **Title Medium** | `16px` | `24px` | Medium (`500`) | `0.15px` | Card titles, list group headings |
| **Title Small** | `14px` | `20px` | Medium (`500`) | `0.1px` | Subheaders, dense card headings |
| **Body Large** | `16px` | `24px` | Regular (`400`) | `0.5px` | Primary running copy, Kudos messages |
| **Body Medium** | `14px` | `20px` | Regular (`400`) | `0.25px` | Secondary descriptions, card body |
| **Body Small** | `12px` | `16px` | Regular (`400`) | `0.4px` | Timestamps, helper captions |
| **Label Large** | `14px` | `20px` | Medium (`500`) | `0.1px` | Buttons, prominent tabs, primary chips |
| **Label Medium** | `12px` | `16px` | Medium (`500`) | `0.5px` | Navigation bar labels, compact chips |
| **Label Small** | `11px` | `16px` | Medium (`500`) | `0.5px` | Micro-badges, counters, footnotes |

---

## 2. M3 Expressive Emphasized Type Scale (30 Total Styles)

M3 Expressive expands the type scale from 15 to **30 total styles** by adding **15 `*-emphasized` styles** mirroring all 5 roles × 3 sizes:
- **Higher weight & metric tuning:** Emphasized styles increase font weight relative to baseline counterparts to create sharp visual hierarchy between editorial moments and neutral UI chrome.
- **When to use emphasized styles:** Bold dashboard counters, active navigation items, active tab labels, primary CTA emphasis, and editorial headlines.
- **Variable Fonts & Optical Sizing (`opsz`):** M3 recommends variable fonts (such as Roboto Flex or Google Sans Flex) with optical sizing enabled (`font-optical-sizing: auto;`) so large Display text preserves refined stroke proportions while small Labels stay crisp and open.

---

## 3. Thai + Latin Script Readability Rules

Thai is classified as a **tall script** because stacked upper vowels, tone marks, and lower vowels extend well beyond standard Latin ascender/descender bounds. M3 addresses this via language script height categories (`small`, `medium`, `large`, `extra-large`) that scale line heights automatically.

When styling Thai + English (`GSATHB2134`, university abbreviations, Thai nicknames, Kudos notes):
1. **Protect vertical breathing room (`line-height`):** Ensure `line-height` is at least `1.5×`–`1.6×` on Thai body/card copy (and never tighter than the M3 baseline line-height ratios) so stacked tone marks (`ไม้เอก`, `ไม้โท`, `สระอี`) never clip against `overflow-hidden` wrappers or collide across lines.
2. **No negative tracking on Thai text:** Avoid negative `letter-spacing` (such as Display Large `-0.25px` or tight Tailwind `tracking-tight`) on Thai headings. Keep Thai tracking at `0` so vowel/tone glyph clusters align accurately over base consonants.
3. **Font pairing:** Pair a clean Thai sans-serif (e.g., Noto Sans Thai / Prompt / IBM Plex Sans Thai via `next/font/google`) with Roboto Flex / Plus Jakarta Sans for Latin & tabular numerals (`tabular-nums` for `25s` countdowns and `GSATHB` IDs).

---

## 4. M3 & M3 Expressive Corner Radius Scale

M3 Expressive expands the baseline corner radius scale with intermediate and extra-large steps:

| M3 Shape Token | Radius Value | Typical Usage |
| :--- | :--- | :--- |
| `none` | `0dp` | Full-bleed bars, sharp dividers |
| `extra-small` | `4dp` | Text field top corners (filled), compact tooltips |
| `small` | `8dp` | Chips (`8dp`), compact badges/buttons |
| `medium` | `12dp` | Standard M3 Cards (`12dp`), small containers |
| `large` | `16dp` | Regular FAB (`16dp`), rich editorial cards |
| `large-increased` *(Expressive)* | `20dp` | Medium Expressive containers / larger buttons |
| `extra-large` | `28dp` | Dialogs (`28dp`), Bottom Sheets top corners (`28dp`), Large FAB |
| `extra-large-increased` *(Expressive)* | `32dp` | Expressive hero containers |
| `extra-extra-large` *(Expressive)* | `48dp` | Oversized Expressive cards/containers |
| `full` | Pill / fully rounded | Pill buttons, active nav indicators, search bars, badges |

Asymmetric corner overrides (e.g., `rounded-t-[28px] rounded-b-none` for bottom sheets) are supported per corner.

---

## 5. Concentric Corners (Optical Roundness) & Shape Morphing

- **Concentricity Formula:** When nesting a rounded element (thumbnail, inner badge, media frame, inner card) inside a rounded parent, **never use the same radius on both**. Compute:
  $$\text{Inner radius} = \text{Outer radius} - \text{Padding}$$
  *(M3 example: `48dp` outer container with `14dp` padding → `34dp` inner radius).*
- **M3 Expressive Shape Library & Morphing:**
  - M3 Expressive introduces **35 geometric and organic shapes** (Circle, Square, Oval, Pill, Triangle, Diamond, Pentagon, Gem, Arch, Sunny, Cookie 4/6/9-sided, Clover, Burst, Puffy, etc.).
  - Interactive buttons, toggles, avatars, and loading indicators can **morph shape** on press or selection (e.g., pill ↔ rounded rectangle, or morphing polygons inside the indeterminate Loading Indicator) paired with M3 Expressive spatial springs.
  - Note: Standard M3 **Cards keep locked `12dp` (or card-level) corners** and do **not** morph shape on hover/press.
  - Always respect `@media (prefers-reduced-motion: reduce)` by disabling expressive shape morph animations.

---

## 6. GSA Buzz Project-Specific Mapping (`PRD.md` + Lemon8 Warmth)

> **Project-specific convention** — `PRD.md` specifies `rounded-2xl` (`16px` / M3 `large`) for primary cards, contrasting slightly with M3's `12dp` (`medium`) card default to achieve a softer Lemon8 editorial-warmth feel.

- **Clip & Inbox Cards:** `16px` (`large` / `rounded-2xl`) outer card radius; with `16px` card padding, keep inner thumbnail/preview or callout boxes at `8px` (`small`) or `0`–`4px` if tight, or `12px` padding → `4px`–`8px` inner radius to maintain concentric harmony.
- **Editorial Hero Counters:** Use `Display Small` / `Headline Medium` (`*-emphasized` weight) with `tabular-nums` for the Live Community Counter (`"1,420 Buzzes this week"`).
- **Kudos Messages:** Use `Body Large` (`16px` / `24px` line-height) for comfortable Thai+English mobile reading.
