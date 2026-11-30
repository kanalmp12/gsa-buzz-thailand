# Color Roles, State Layers & GSA Buzz Palette

> **Scope note:** Sections 1–4 capture official **Material 3 (M3)** and **M3 Expressive** color specifications. Section 5 defines **GSA Buzz project-specific mappings** derived from `PRD.md` and the Lemon8 editorial-warmth visual direction.

---

## 1. Official M3 Tonal Palettes & Color Roles

M3 replaces static color assignments with **semantic color roles** drawn from monochromatic **tonal palettes** ranging from tone `0` (pure black) to tone `100` (pure white).

### Accent Roles
- **`primary` / `on-primary`:** Key actions, prominent components (FABs, filled primary buttons), and active states.
- **`primary-container` / `on-primary-container`:** High-emphasis container fills for key controls (tonal buttons, active pills) paired with high-contrast foreground text/icons.
- **`secondary` / `on-secondary` & `secondary-container` / `on-secondary-container`:** Supporting, less prominent components (filter chips, navigation bar active indicator, secondary actions) that expand color expression without competing with `primary`.
- **`tertiary` / `on-tertiary` & `tertiary-container` / `on-tertiary-container`:** Contrasting accents that balance primary and secondary roles — ideal for badges, highlights, and specialized status tags.
- **`error` / `on-error` & `error-container` / `on-error-container`:** Validation errors, limit warnings, and destructive states.

### Surface & Outline Roles (Tone-Based Hierarchy)
Instead of relying solely on shadows, M3 differentiates depth using **surface container steps** arranged from lowest to highest emphasis against `surface`:

| Token Role | Official M3 Purpose (Light Mode) |
| :--- | :--- |
| `surface` | Default screen/app background. |
| `surface-dim` | Darker neutral surface for areas that should visually recede. |
| `surface-bright` | Lighter surface for highlighted or raised areas. |
| `surface-container-lowest` | Base-level container with minimal contrast against `surface` (e.g., bright inner cards on a slightly off-white canvas). |
| `surface-container-low` | Slightly emphasized container (resting surface for Elevated Cards and Elevated Chips). |
| `surface-container` | Recommended default background for general contained areas (standard regions, navigation bars/drawers). |
| `surface-container-high` | Higher-emphasis container (menus, dialogs, modal sheets). |
| `surface-container-highest` | Maximum-emphasis surface container (resting surface for Filled Cards; replaces legacy `surfaceVariant` fills). |
| `outline` | High-emphasis borders (outlined text fields, active dividers). |
| `outline-variant` | Subtle decorative boundaries (Outlined Card 1dp stroke, Chip 1dp border, dividers). |

### Inverse Roles (High-Contrast Overlays)
- `inverse-surface`, `inverse-on-surface`, `inverse-primary`: Used by floating feedback like **Snackbars** so they stand out cleanly against any underlying surface.

---

## 2. M3 Expressive Color Usage

M3 Expressive expands color from neutral chrome into **vibrant, playful, emotionally resonant palettes**:
- Combine contrasting `primary`, `secondary`, and `tertiary` container pairings intentionally to guide visual hierarchy. Official M3 Expressive research shows that contrasting color pairings help users scan layouts and spot key UI actions **up to 4× faster**.
- Keep vibrant fills anchored inside **container roles** (`*-container`) paired with crisp `on-*-container` labels so pages feel energetic and editorial without visual noise or eye strain.

---

## 3. State Layers

M3 communicates interaction states via a semi-transparent **state layer** placed between the component's container and its content (icon/label). The state layer inherits the element's **`on-*` content color role** — never hardcoded black or white.

| Interaction State | Official M3 Opacity | Notes |
| :--- | :--- | :--- |
| **Hover** | `+8%` | Pointer hover over interactive container. |
| **Focus** | `+10%` | Keyboard/accessibility focus indicator. |
| **Pressed** | `+10%` | Active press/ripple (shares `10%` with focus). |
| **Dragged** | `+16%` | Dragging cards, sliders, or sheet handles. |

---

## 4. Contrast & Accessibility

M3 supports user-controlled contrast levels (`standard`, `medium`, `high`) via token swapping and enforces **WCAG AA** thresholds:
- **Small / body text:** Minimum **4.5:1** contrast ratio against its container background.
- **Large text (`14pt bold` / `18pt regular` and up) & UI components / icons:** Minimum **3:1** contrast ratio against adjacent surfaces.
- Always pair roles symmetrically (`on-primary` on `primary`, `on-tertiary-container` on `tertiary-container`).

---

## 5. GSA Buzz Project-Specific Mapping (`PRD.md` + Lemon8 Warmth)

> **Project-specific convention** — not an official M3 default.

GSA Buzz operates in **clean light mode** with Google Brand Accents and Lemon8-inspired editorial warmth (soft off-white canvas, crisp white content cards, joyful yellow/green/blue status pops):

| GSA Buzz Role | Hex / Value | M3 Token Mapping (`--md-sys-color-*`) | Usage in GSA Buzz |
| :--- | :--- | :--- | :--- |
| **Canvas Background** | `#F8F9FA` | `--md-sys-color-surface` | Main page backdrop (`Buzz Hub`, `Leaderboard`, `Directory`). |
| **Card / Sheet Surface** | `#FFFFFF` | `--md-sys-color-surface-container-lowest` | Elevated 3-Card Queue clip cards, Kudos Inbox cards, modals. |
| **Soft Editorial Surface** | Tonal warm neutral | `--md-sys-color-surface-container-low` / `surface-container` | Filter bar strips, bottom nav bar, subtle grouped containers. |
| **Primary Action (Google Blue)** | `#1A73E8` | `--md-sys-color-primary` (with `#FFFFFF` `on-primary`) | `Continue with Google`, `+ Submit Mission Link`, `Watch & Engage ↗️`, active tabs. |
| **Buzz / Energy Accent (Google Yellow)** | `#FBBC04` | Map to `--md-sys-color-tertiary-container` (warm tinted yellow) + dark ink `on-tertiary-container` | `⚡ Buzz Meter`, Ticket unlock milestones, streak/top-supporter gold highlights. **Accessibility guard:** Never place `#FFFFFF` text directly on `#FBBC04` (fails 4.5:1); always pair yellow fills with dark ink (`#1F1F1F` / `#3C2E00`). |
| **Boosted / Success (Google Green)** | `#34A853` | `--md-sys-color-secondary` or semantic success container | `Confirm Buzz ✅` unlocked state, Ticket #1/#2/#3 unlocked badges, `Boosted` status (`buzz_count >= 5`). Verify `>= 4.5:1` when used as text; prefer soft green container + dark green `on-*` text for chips/badges. |
| **Alert / Limit (Google Red)** | `#EA4335` | `--md-sys-color-error` | `GSATHBxxxx` regex validation errors, duplicate URL warning, quota reached (`3/3`), `25s` lock/warning accents. |

### `@m3e/react` CSS Token Setup (`app/globals.css`)
```css
:root {
  --md-sys-color-surface: #f8f9fa;
  --md-sys-color-surface-container-lowest: #ffffff;
  --md-sys-color-primary: #1a73e8;
  --md-sys-color-on-primary: #ffffff;
  --md-sys-color-error: #ea4335;
  --md-sys-color-on-error: #ffffff;
}
```
Always use `@m3e/web` / `<m3e-theme>` token generation or explicit tonal container pairings so `primary-container`, `on-primary-container`, and `state-layer` contrast ratios remain WCAG AA compliant.
