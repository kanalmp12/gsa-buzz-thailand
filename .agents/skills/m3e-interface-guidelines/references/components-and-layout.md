# Components, Breakpoints & GSA Buzz UI Map

> **Scope note:** Sections 1–3 capture official **Material 3 (M3)** and **M3 Expressive** layout, accessibility, and component specifications. Section 4 maps **GSA Buzz** features from `PRD.md` onto these components.

---

## 1. Responsive Breakpoints (Window Size Classes) & Grid

M3 uses **Window Size Classes** on a **4dp / 8dp spacing grid**:

| Window Size Class | Width Breakpoint | Typical Device & GSA Buzz Layout Behavior |
| :--- | :--- | :--- |
| **Compact** *(Primary Target)* | `< 600dp` | Portrait phones. Single-column 3-Card Queue, bottom Navigation Bar + thumb-zone actions. |
| **Medium** | `600dp – 839dp` | Foldables / portrait tablets. Horizontal navigation bar items or Navigation Rail; 2-column grid for cards/directory. |
| **Expanded** | `840dp – 1199dp` | Landscape tablets / small laptops. Navigation Rail + centered max-width feed or split Queue + Inbox columns. |
| **Large** | `1200dp – 1599dp` | Desktops. Persistent navigation rail/drawer with generous editorial margins. |
| **Extra-large** | `1600dp+` | Wide monitors. Constrain readable column widths; avoid stretching mobile cards full-bleed. |

---

## 2. Touch Targets & Thumb-Zone Ergonomics

- **Minimum Touch Target:** **`48 × 48dp`** mandatory on every interactive element. Visual icons (`24 × 24dp`) or compact chips (`32dp` height) MUST expand their clickable hit area to `48 × 48dp` via padding or touch delegates.
- **Target Separation:** Maintain at least **`8dp`** spacing between adjacent interactive targets to prevent mis-taps on mobile.
- **Thumb-Zone Priority:** Keep primary navigation and high-frequency actions (`+ Submit Mission Link`, `Watch & Engage`, `Confirm Buzz`) reachable in the lower/middle mobile thumb zone on Compact viewports.

---

## 3. Official M3 & M3 Expressive Component Specs

### Buttons (Filled, Tonal, Elevated, Outlined, Text, Icon)
- **5 Variants:** Filled (highest emphasis), Tonal (`secondary-container` / `primary-container`), Elevated (Level 1), Outlined (`outline` border), Text (lowest emphasis).
- **M3 Expressive 5 Sizes:**
  - Extra Small (`XS`): `32dp` height *(ensure `48dp` hit target on mobile)*
  - Small (`S`, default): `40dp` height *(ensure `48dp` hit target on mobile)*
  - Medium (`M`): `56dp` height
  - Large (`L`): `96dp` height
  - Extra Large (`XL`): `136dp` height
- **Expressive Shape Morphing:** Expressive buttons can transition between pill and rounded-square corners, morphing smoothly when pressed or toggled.

### Split Buttons & Connected Button Groups
- **Split Button:** Pairs a primary action button with a linked dropdown trigger button (trigger rotates/morphs on activation).
- **Connected Button Groups:** Unified row of connected buttons for single or multi-select choices with coordinated shape-morphing states (replaces legacy segmented button rows).

### Floating Action Button (FAB), Extended FAB & FAB Menu
- **FAB Sizes:**
  - Regular: `56 × 56dp` (`24dp` icon)
  - Medium *(M3 Expressive recommended for Compact/Medium)*: `80 × 80dp`
  - Large: `96 × 96dp`
  - *(Legacy `40dp` Small FAB is no longer recommended in M3 Expressive).*
- **Extended FAB Sizes (M3 Expressive):** Small `56dp` height, Medium `80dp` height, Large `96dp` height (label collapses cleanly on scroll).
- **FAB Menu:** A primary FAB that springs open into **2 to 6** related action items clustered directly above it.

### Cards
- **3 Variants:**
  - **Elevated:** Resting on `surface-container-low` with Level 1 shadow.
  - **Filled:** Flat (`0dp`) on `surface-container-highest`.
  - **Outlined:** `1dp` border stroke using `outline-variant`.
- **Shape & Scroll Rules:** Default M3 radius is `12dp` (`CornerMedium`) with **locked corners** (do not morph card corners on hover/press). On mobile, **cards must never scroll internally** — expand card height naturally or open a full-screen/sheet detail view.

### Chips
- **4 Variants:** **Assist** (smart actions), **Filter** (single/multi-select tags), **Input** (discrete user tokens with dismiss icon), **Suggestion** (contextual quick picks).
- **Dimensions:** `32dp` visual height (`48dp` minimum touch target), `8dp` corner radius (`CornerSmall`), flat `0dp` with `1dp` `outline-variant` border (or `surface-container-low` at Level 1 for elevated chips).

### Dialogs & Bottom Sheets
- **Basic Dialog:** `28dp` (`extra-large`) corner radius; width min `280dp`, max `560dp`, dynamic height.
- **Bottom Sheet (Modal / Standard):** Rounded top corners (`28dp`), optional **drag handle** with **`48dp`** accessible touch/hit target; keyboard focus on drag handle toggles preset heights via `Space` or `Enter`.

### Navigation Bar (Mobile Bottom Nav)
- **Container Height:** Baseline `80dp` with labels (`64dp` icon-only); M3 Expressive **Flexible Navigation Bar** reduces min-height to **`64dp` + safe-area inset**.
- **Items & Active State:** Vertical items (icon stacked over `Label Medium`) on Compact windows; horizontal pill items (`~40dp` height) supported on Medium windows. Active destination displays a contrasting pill-shaped **active indicator** container + filled icon.
- **Center FAB Pattern:** Keep 3–5 top-level destinations max; never cram >5 items into a mobile bottom bar. If pairing a centered primary FAB, ensure balanced symmetric spacing and clear `48dp+` clearance.

### Tabs
- **Primary Tabs:** Placed under top app bar for top-level content views. Height `48dp` (text-only inline) or `64dp` (icon stacked above label). Active indicator is a pill shape (`3dp` thick, top-rounded, min `24dp` wide) in `primary`.
- **Secondary Tabs:** Nested inside a content section to subdivide views. Fixed `48dp` height (horizontal icon + text) with a `2dp`-thick underline spanning `100%` of the active tab cell width.

### Progress & Loading Indicators
- **Standard Progress:** Linear (`4dp` flat track height) and Circular determinate/indeterminate indicators.
- **M3 Expressive Wavy Progress:** `WavyLinearProgressIndicator` and `WavyCircularProgressIndicator` add a sinusoidal wave to the active track with variable track height/amplitude for engaging wait states.
- **M3 Expressive Loading Indicator:** Shape-morphing indeterminate loader cycling smoothly through rounded polygons (pentagons, pills, cookies).

### Badges
- **Small Badge (Dot):** `6 × 6dp` (`3dp` radius) for unread presence.
- **Large Badge (Counter):** `16dp` height, min `16dp` width (expands with digits), `8dp` radius, `4dp` horizontal padding.

### Text Fields
- **Filled & Outlined:** Single-line container height **`56dp`**; reserve Outlined for forms/onboarding with clear `outline` / `error` states.

### Snackbars
- High-contrast floating feedback using **`inverse-surface`** background, **`inverse-on-surface`** message text, and **`inverse-primary`** action button.

---

## 4. GSA Buzz UI Component Map (`PRD.md` Alignment)

| PRD Feature / Screen | Recommended M3 / M3 Expressive Component | Key Rules |
| :--- | :--- | :--- |
| **Landing CTA** | Filled Button (`M` `56dp`) | Google Blue `#1A73E8`, full-width on Compact, `Continue with Google`. |
| **Onboarding Form (`GSATHBxxxx`, Nickname, University)** | Modal Dialog (`280–560dp`, `28dp` radius) or Bottom Sheet + **Outlined Text Fields** (`56dp`) | Clear `error` role (`#EA4335`) supporting text for `^GSATHB\d{4}$` validation; Thai-safe line-heights on labels. |
| **Bottom Navigation (`Buzz Hub`, `Community`, `Inbox`)** | Flexible Navigation Bar (`64dp` + `env(safe-area-inset-bottom)`) | Pill active indicator; pair with `+ Submit Mission Link` Extended FAB or center FAB. |
| **3-Card Buzz Queue** | **Elevated / Outlined Cards** (`rounded-2xl` / `16px` project override) | Never internally scroll on mobile; show Platform + University **Filter/Assist Chips**, `⚡ Buzz Meter` linear/wavy progress, and 2-step buttons (`Watch & Engage` Tonal/Outlined + `Confirm Buzz` Filled). |
| **25-Second Anti-Cheat Countdown** | Disabled Filled Button + `WavyCircularProgressIndicator` or `LinearProgressIndicator` | Show `tabular-nums` (`Wait 25s...`); smoothly transition to Google Green `#34A853` unlocked state on `0s`. |
| **Kudos Submission** | **Modal Bottom Sheet** (`28dp` top corners, `48dp` drag handle) | Thumb-friendly on mobile; Outlined Text Field (min 5 chars) + Filled Submit Button. |
| **Inbox & Leaderboard Switch** | **Primary / Secondary Tabs** (`48dp` / `64dp`) + **Badges** (`6dp` dot / `16dp` count) | Large badge for unread Kudos count; gold/silver/bronze `tertiary-container` rank accents. |
| **Confirmations / Errors** | **Snackbar** (`inverse-surface` / `inverse-primary`) | Non-blocking feedback for `"Buzz sent! +1 toward Ticket #2"` or duplicate URL alerts. |
