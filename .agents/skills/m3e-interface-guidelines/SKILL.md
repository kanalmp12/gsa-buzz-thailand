---
name: m3e-interface-guidelines
description: >-
  Material Design 3 (M3) and Material 3 Expressive design system guidelines and
  Next.js App Router + @m3e/react / @m3e/web implementation rules for GSA Buzz.
  Load when designing, styling, reviewing, or building UI components, themes,
  typography, motion, layouts, or responsive mobile-first screens.
---

# M3 & M3 Expressive Interface Guidelines (GSA Buzz)

Use this skill whenever building or reviewing UI for **GSA Buzz** (mobile-first closed community web app for ~500 Google Student Ambassadors in Thailand, blending Material 3 Expressive clarity with Lemon8 editorial warmth).

## Stack & Shadow DOM Architecture Rules

GSA Buzz uses **Next.js App Router**, **Tailwind CSS v4**, and **`@m3e/react`** (React wrappers around `@m3e/web` Lit Web Components).

1. **Strict `"use client"` boundary:** `@m3e/web` registers browser `customElements` and `@m3e/react` components render Shadow DOM Web Components. Any file importing `@m3e/web`, `@m3e/react`, or `<m3e-theme>` MUST declare `"use client"` at line 1. Keep Next.js Server Components purely for data fetching and pass serializable props down to client UI shells.
2. **Never pierce Shadow DOM with Tailwind:** Tailwind utility classes on an M3E custom element only affect the **host box** (layout, margins, grid placement, flex sizing). They cannot style internal Shadow DOM nodes.
3. **Style M3E internals via `--md-sys-*` tokens (and `::part` only when needed):**
   - CSS Custom Properties (`--md-sys-color-*`, `--md-sys-typescale-*`, `--md-sys-shape-*`) inherit across Shadow DOM boundaries. Define theme tokens globally in `globals.css` or via `<m3e-theme>`.
   - Only use `::part(...)` selectors in CSS stylesheets for exposed internal Shadow DOM parts when system tokens cannot express a required tweak.
4. **Division of styling responsibility:**
   - **Tailwind CSS v4:** Outer page shell, CSS Grid / Flexbox layout, responsive breakpoints, spacing gaps, safe-area padding, and custom editorial wrappers consuming `var(--md-sys-*)`.
   - **`@m3e/react` + `--md-sys-*`:** Interactive primitives (buttons, FABs, chips, cards, dialogs, bottom sheets, tabs, progress/loading indicators, text fields, snackbars, navigation bar).

## Non-Negotiable Core Rules

- **Semantic Color Roles Only:** Pair every background role with its matching `on-*` role (`primary` + `on-primary`, `primary-container` + `on-primary-container`, `surface-container-*` + `on-surface`). Never hardcode raw text hex values on colored containers; ensure WCAG AA contrast (`>= 4.5:1` for body/small text, `>= 3:1` for large text `14pt bold` / `18pt regular+` and UI graphics).
- **GSA Buzz Brand Accents & Editorial Warmth (Project-Specific):** Map PRD light-mode palette (`#F8F9FA` background, `#FFFFFF` surface, `#1A73E8` Google Blue primary, `#FBBC04` Google Yellow buzz accent, `#34A853` Google Green boosted/success, `#EA4335` Google Red alert/limit) onto M3 semantic roles with generous whitespace and warm, scannable card hierarchy inspired by Lemon8. See [Color & Surfaces](./references/color-and-surfaces.md).
- **Thai + Latin Typography:** Use the 30-style M3 Expressive type scale (15 baseline + 15 emphasized). For Thai script (tall upper/lower vowels and tone marks), preserve generous `line-height` and never apply tight negative letter-spacing (`tracking`) to Thai text. See [Typography & Shape](./references/typography-and-shape.md).
- **Concentric Corners:** Never nest identical corner radii. Follow `Inner radius = Outer radius - Padding`. See [Typography & Shape](./references/typography-and-shape.md).
- **Expressive Motion & Accessibility:** Separate **Spatial** springs (bouncy movement/morphs) from **Effects** springs (no-bounce color/opacity/elevation), and always honor `@media (prefers-reduced-motion: reduce)`. See [Motion & Elevation](./references/motion-and-elevation.md).
- **Mobile-First Ergonomics:** Design for Compact (`< 600dp`) thumb zones first; enforce `>= 48×48dp` touch targets with `>= 8dp` separation on all interactive controls. See [Components & Layout](./references/components-and-layout.md).

## Progressive Reference Guides

Load only the reference file relevant to your current task:

- [Color Roles, State Layers & GSA Buzz Palette](./references/color-and-surfaces.md) — Tonal palettes, surface containers (`lowest`–`highest`), state layer opacities (`8%` / `10%` / `16%`), contrast rules, and GSA Buzz brand-to-token mappings.
- [Typography Scale, Thai Script & Shape System](./references/typography-and-shape.md) — Full 15 baseline + 15 emphasized type scale, `opsz` variable sizing, Thai readability, M3 Expressive corner radius scale (`0dp`–`48dp` + `full`), concentric math, and 35-shape morphing.
- [Motion Physics & Tonal Elevation](./references/motion-and-elevation.md) — Spatial vs. Effects springs (`fast` / `default` / `slow`), CSS cubic-bezier equivalents, legacy transition timings, `prefers-reduced-motion`, and elevation levels `0`–`5`.
- [Components, Breakpoints & GSA Buzz UI Map](./references/components-and-layout.md) — Window size classes, `48dp` touch targets, and specs for Buttons (XS–XL, Split, Groups), FABs, Cards, Chips, Dialogs, Bottom Sheets, Navigation Bar, Tabs, Wavy/Morphing Progress & Loading Indicators, Badges, Text Fields, and Snackbars.
