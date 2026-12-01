# GSA Buzz — M3E Component Map & Modern Web Architecture

> **Audit Scope:** Every `@m3e/react` import path, JSX component name, attribute/prop, slot, event prop, and `--m3e-*` / `--md-sys-*` CSS custom property in this document was verified directly against the **`m3e` MCP server** (`@m3e/react@2.13.8`, `@m3e/web@2.13.8`, `@m3e/icons@1.0.24`, `lit@3.3.3`, `@lit/react@1.0.8`) and **`modern-web-guidance`** guides.

---

## 1. Verified Packages & Next.js 16 / React 19 Client Architecture

### 1.1 Verified npm Packages & Peer Dependencies

| Package | Verified Version | Peer Dependencies / Key Dependencies | Purpose |
| :--- | :--- | :--- | :--- |
| `@m3e/react` | `2.13.8` | `react: >=18`, `lit: ^3.3.0`, `@m3e/web: ^2.13.8`, `@lit/react: ^1.0.8` | Typed React wrappers (via `@lit/react` `createComponent`) with ref forwarding & event props |
| `@m3e/web` | `2.13.8` | `lit: ^3.3.0`, `tslib: ^2.8.1` (deps: `@floating-ui/dom`, `@material/material-color-utilities`) | Underlying Lit Material 3 Expressive Web Components & dynamic theme engine |
| `@m3e/icons` | `1.0.24` | `@m3e/web: ^2.3.2` | Optional SVG icon registrations for `<M3eIcon>` (alternative to Material Symbols font) |
| `lit` | `3.3.3` | — | Core Web Component runtime required by `@m3e/web` & `@m3e/react` |
| `@lit/react` | `1.0.8` | `@types/react: 17 \|\| 18 \|\| 19` | React 19-compatible wrapper factory used by `@m3e/react` |

Install command:

```bash
npm install @m3e/react @m3e/web lit @lit/react
# Optional SVG icon set if not using Google Material Symbols font:
npm install @m3e/icons
```

### 1.2 Verified Subpath Exports (`@m3e/react/*`)

All relevant subpath exports verified in `@m3e/react@2.13.8` `package.json`:

- Theme & Core: `@m3e/react/theme`, `@m3e/react/icon`, `@m3e/react/heading`, `@m3e/react/divider`, `@m3e/react/avatar`, `@m3e/react/badge`, `@m3e/react/callout`, `@m3e/react/skeleton`
- Actions: `@m3e/react/button`, `@m3e/react/icon-button`, `@m3e/react/button-group`, `@m3e/react/split-button`, `@m3e/react/fab`, `@m3e/react/fab-menu`
- Containers & Lists: `@m3e/react/card`, `@m3e/react/list`
- Chips: `@m3e/react/chips`
- Navigation: `@m3e/react/app-bar`, `@m3e/react/nav-bar`, `@m3e/react/nav-rail`, `@m3e/react/tabs`
- Overlays & Feedback: `@m3e/react/dialog`, `@m3e/react/bottom-sheet`, `@m3e/react/snackbar`, `@m3e/react/tooltip`, `@m3e/react/menu`
- Forms & Search: `@m3e/react/form-field`, `@m3e/react/select`, `@m3e/react/option`, `@m3e/react/autocomplete`, `@m3e/react/search`, `@m3e/react/textarea-autosize`
- Progress & Loading: `@m3e/react/progress-indicator`, `@m3e/react/loading-indicator`

> **Do not import `@m3e/react/all`** in production Next.js bundles; always use per-component subpath imports (e.g., `@m3e/react/button`) so tree-shaking and route chunking stay lean for mobile users.

### 1.3 Next.js 16 App Router `"use client"` & Theme Shell Architecture

`@m3e/web` defines `LitElement` subclasses (`extends HTMLElement`) and registers `customElements` at module evaluation time. Even with `"use client"`, Next.js 16 App Router pre-renders Client Components on the Node.js server unless loaded behind a client-only dynamic boundary (`ssr: false`).

Recommended shell split:

1. **Server Components (`app/layout.tsx`, `app/**/page.tsx`):** Fetch user session, week metadata, queue data, and pass serializable JSON props to a client shell. Keep `<html lang="th">` (or user locale) and `next/font/google` font CSS variables on `<html>` / `<body>`.
2. **Dynamic Client Boundary (`components/M3eAppShell.tsx`):**
   - Loaded in Server Components via `dynamic(() => import("@/components/M3eClientShell"), { ssr: false })` with a lightweight, zero-JS HTML/Tailwind skeleton fallback matching the final layout height (prevents CLS and avoids `ReferenceError: HTMLElement is not defined` during Next.js SSR).
   - Starts with `"use client";` at line 1.
3. **Root `<M3eTheme>` Wrapper (Synced with Light & Dark Mode):**

```tsx
"use client";

import type { ReactNode } from "react";
import { M3eTheme } from "@m3e/react/theme";
import { useTheme } from "@/components/shell/ThemeContext";

export function BuzzThemeProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();

  return (
    <M3eTheme
      color="#1A73E8"
      scheme={resolvedTheme}
      contrast="standard"
      variant="tonal-spot"
      motion="expressive"
      density={0}
    >
      {children}
    </M3eTheme>
  );
}
```

Verified `<M3eTheme>` (`<m3e-theme>`, `@m3e/react/theme`) props & behavior:
- `color` (default `"#6750A4"`): Hex seed color (`"#1A73E8"` Google Blue for GSA Buzz).
- `scheme` (`"auto"` | `"light"` | `"dark"`): Driven by `useTheme().resolvedTheme` (`src/components/shell/ThemeContext.tsx`) so M3E Shadow DOM surfaces automatically follow the user's System / Light / Dark selection.
- `contrast` (`"standard"` | `"medium"` | `"high"`).
- `variant` (`"tonal-spot"` default, etc.).
- `motion` (`"expressive"` default | `"standard"`).
- `density` (`number`, `0`, `-1`, `-2`).
- `strongFocus` (`strong-focus` attribute, boolean).
- `onChange` event prop.
- **Third-party sync:** `DingToaster` (`@yusufceng1z/ding-react`) and `BuzzSkulletProvider` (`skullet/react`) also subscribe to `useTheme().resolvedTheme` so toasts and shimmer skeletons match Light & Dark Mode seamlessly.

---

## 2. Screen-by-Screen PRD Feature → Exact `@m3e/react` Component Map

### 2.1 Global Shell, Navigation & Feedback

| PRD Feature | `@m3e/react` Import & JSX Tag | Verified Props / Attributes | Verified Slots | Verified Event Props | `modern-web-guidance` / Fallback Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Theme Root & Switchers** | `import { M3eTheme } from "@m3e/react/theme"` + `ThemeProvider`, `ThemeToggleCompact`, `ThemeModeSegmented` (`src/components/shell/ThemeContext.tsx`) | `color="#1A73E8"`, `scheme={resolvedTheme}`, `contrast="standard"`, `motion="expressive"`, `density={0}` | `(default)` | `onChange` | Enforce `<meta name="color-scheme" content="light dark">` + synchronous FOUC inline script in `layout.tsx`, and `:root { color-scheme: light dark; }` mapped back from `<meta>` via `:has()` (`dark-mode`, `dark-mode-toggle`). Available on all 12 routes. |
| **Top App Bar** | `import { M3eAppBar } from "@m3e/react/app-bar"` → `<M3eAppBar>` | `size="small"`, `scrollBehavior="elevate"`, `centered`, `for` (scroll container ID) | `leading`, `title`, `subtitle`, `trailing` | — | Pair `for` with main scroll container ID; include `env(safe-area-inset-top, 0px)` padding (`form-factor-adaptation`). |
| **Mobile Bottom Nav** (`Buzz Hub`, `Community`, `Inbox`) | `import { M3eNavBar, M3eNavItem } from "@m3e/react/nav-bar"` → `<M3eNavBar>`, `<M3eNavItem>` | `M3eNavBar`: `mode="compact"` (`"compact"` \| `"expanded"` \| `"auto"`)<br>`M3eNavItem`: `selected`, `href`, `target`, `disabled`, `disabledInteractive` | `M3eNavItem`: `(default)` label, `icon`, `selected-icon` | `M3eNavBar`: `onChange`, `onBeforeInput`, `onInput`<br>`M3eNavItem`: `onClick`, `onChange`, `onBeforeInput`, `onInput` | Fixed bottom nav MUST include `padding-bottom: max(0.5rem, env(safe-area-inset-bottom, 0px))` and matching `scroll-padding-bottom` on `html` (`form-factor-adaptation`). Hide at `>= 600px` or switch to `M3eNavRail`. |
| **Tablet / Desktop Nav Rail** (`>= 600px`) | `import { M3eNavRail } from "@m3e/react/nav-rail"` & `M3eNavItem` from `@m3e/react/nav-bar` | `mode="compact"` \| `"expanded"` \| `"auto"` | `(default)` accepts `<M3eNavItem>` | `onChange`, `onBeforeInput`, `onInput` | Render on Medium/Expanded (`>= 600px`) viewports; keep Compact (`< 600px`) on `M3eNavBar`. |
| **Primary Floating CTA** (`+ Submit Mission Link`) | `import { M3eFab } from "@m3e/react/fab"` → `<M3eFab>` | `variant="primary"`, `size="medium"`, `extended`, `lowered`, `disabled`, `disabledInteractive`, `href` | `(default)` icon, `label`, `close-icon` | `onClick` | Ensure `>= 48×48dp` clearance above `M3eNavBar`; reserve `z-index` below modals/bottom sheets. |
| **Icons** | `import { M3eIcon } from "@m3e/react/icon"` → `<M3eIcon>` | `name`, `variant="outlined"`, `filled`, `weight={400}`, `grade="medium"`, `opticalSize={24}` | — | — | Uses Material Symbols font or registered `@m3e/icons` SVGs. Decorative icons default to hidden from AT; interactive icon-only controls need `aria-label`. (If using `lucide-react` per PRD, slot `<svg aria-hidden="true">` directly into `slot="icon"`.) |
| **Action / Close Icon Buttons** | `import { M3eIconButton } from "@m3e/react/icon-button"` → `<M3eIconButton>` | `variant="standard"` \| `"filled"` \| `"tonal"` \| `"outlined"`, `size`, `shape`, `width`, `toggle`, `selected`, `disabled`, `disabledInteractive` | `(default)` icon, `selected` icon | `onClick`, `onChange`, `onBeforeInput`, `onInput` | Always provide `aria-label` on icon-only buttons (`form-factor-adaptation`); ensure `48×48px` hit target on coarse pointers. |
| **Toast / Confirmation Feedback** | `import { M3eSnackbar } from "@m3e/react/snackbar"` → `<M3eSnackbar>` | `open`, `duration={3000}`, `action`, `dismissible`, `closeLabel` | `(default)` message, `close-icon` | `onBeforeToggle`, `onToggle` | Per `persistent-toast-notifications`: **never** surface a snackbar while a modal dialog/sheet is open (suppress/defer until closed), mirror status in an ARIA live region (`aria-live="polite"`), and ensure actions exist elsewhere in UI. |
| **Typography Headings** | `import { M3eHeading } from "@m3e/react/heading"` → `<M3eHeading>` | `variant="display"` \| `"headline"` \| `"title"` \| `"label"`, `size="large"` \| `"medium"` \| `"small"`, `emphasized`, `level` | `(default)` | — | Apply `text-wrap: balance` only on short standalone headings, never `*` (`typography`). |
| **Badges (Unread Kudos / Status)** | `import { M3eBadge } from "@m3e/react/badge"` → `<M3eBadge>` | `size="small"` \| `"medium"` \| `"large"`, `position="above-after"`, `for` | `(default)` count | — | Use `size="small"` for 6dp dot, `size="medium"` / `"large"` for numeric counts (`tabular-nums`). |
| **Dividers** | `import { M3eDivider } from "@m3e/react/divider"` → `<M3eDivider>` | `inset`, `insetStart`, `insetEnd`, `vertical` | — | — | Use between list items in Kudos Inbox / Directory. |

---

### 2.2 Flow 1: Landing Page & First-Time Onboarding Modal

| PRD Feature | `@m3e/react` Import & JSX Tag | Verified Props / Attributes | Verified Slots | Verified Event Props | `modern-web-guidance` / Fallback Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Live Community Counter Card** (*"🔥 Batch 2 has sent 1,420 Buzzes this week!"*) | `import { M3eCard } from "@m3e/react/card"` → `<M3eCard>` | `variant="elevated"` | `header`, `content`, `actions`, `footer`, `(default)` | `onClick` (when `actionable`) | Override `--m3e-card-shape: 16px` (`rounded-2xl`) and `--m3e-elevated-card-container-color: #ffffff`. Display counter with `font-variant-numeric: tabular-nums`. |
| **Mission / Value Callout** | `import { M3eCallout } from "@m3e/react/callout"` → `<M3eCallout>` | `variant="primary-container"` \| `"secondary-container"` \| `"tertiary-container"` \| `"error-container"` \| `"surface"`, `shape="rounded"` | `(default)`, `icon`, `label` | — | Great for highlighting the 3-for-1 rule on Landing or alert banners. |
| **Google OAuth CTA** (`Continue with Google`) | `import { M3eButton } from "@m3e/react/button"` → `<M3eButton>` | `variant="filled"`, `size="medium"`, `shape="rounded"`, `disabled` | `(default)`, `icon`, `trailing-icon` | `onClick` | Disable only after click while auth redirect/request is in flight (`forms`). |
| **Onboarding Modal** (when `user.gsa_id` is null) | `import { M3eDialog } from "@m3e/react/dialog"` → `<M3eDialog>` *(or `<M3eBottomSheet modal>` on Compact)* | `open`, `disableClose`, `dismissible={false}`, `alert={false}`, `noFocusTrap={false}` | `header`, `(default)` content, `actions`, `close-icon` | `onOpening`, `onOpened`, `onClosing`, `onClosed`, `onCancel` | **Fallback / Rule (`dialog`):** Give dialog an accessible title in `header`; do NOT lock body scroll with `overflow: hidden` or `position: fixed`. If a native `<dialog>` fallback is ever used outside M3E, enforce `overscroll-behavior: contain` on both `dialog:modal` and `dialog::backdrop` (`overflow: hidden`). |
| **GSA ID Input** (`^GSATHB\d{4}$`, auto-uppercase) | `import { M3eFormField } from "@m3e/react/form-field"` → `<M3eFormField>` + native `<input>` | `variant="outlined"`, `floatLabel="auto"`, `hideSubscript="auto"`, `error={isInvalid}` | `label`, `(default)` `<input>`, `prefix`, `suffix`, `hint`, `error` | — | **Critical:** `M3eFormField` wraps a native `<input>`. Put `<label slot="label" htmlFor={id}>GSA ID</label>`, `<input id={id} name="gsa_id" required pattern="^GSATHB\\d{4}$" autoCorrect="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="next" />`, `<span slot="hint">Format: GSATHB2134</span>`, `<span slot="error">Enter GSATHB followed by 4 digits</span>`. Validate on `blur` / `submit`, clear on `input` (`validate-input-after-interaction`). |
| **Nickname Input** (Thai + Latin, e.g., `อาร์ม`) | `<M3eFormField variant="outlined">` + native `<input>` | `variant="outlined"`, `error={isInvalid}` | `label`, `(default)` `<input>`, `error` | — | Do NOT enforce Latin-only regex on names (`forms`). Keep `line-height >= 1.5` and `letter-spacing: 0` for Thai vowel/tone marks. Set `font-size: max(1rem, 1em)` (`>= 16px`) to prevent iOS auto-zoom. |
| **University Text/Dropdown** (`SUT`, `UTCC`, `CU`, `KMUTT`, …) | `import { M3eAutocomplete } from "@m3e/react/autocomplete"` & `import { M3eOption } from "@m3e/react/option"` inside `<M3eFormField>` | `M3eAutocomplete`: `for={inputId}`, `filter="contains"`, `autoActivate`, `required`, `noDataLabel`<br>`M3eOption`: `value`, `disabled`, `selected` | `M3eAutocomplete`: `(default)` options, `loading`, `no-data` | `onChange`, `onQuery`, `onToggle` | Supports both typing & filtered dropdown selection (per `forms` matrix for 10+ dynamic items). Alternative for fixed list: `M3eSelect` from `@m3e/react/select`. |
| **Social Handle Input (Optional)** | `<M3eFormField variant="outlined">` + native `<input>` | `variant="outlined"`, `hideRequiredMarker` | `label`, `prefix-text` (`@`), `(default)` `<input>`, `hint` | — | Set `autoCorrect="off" autoCapitalize="none" spellCheck={false}` (`forms`). |

---

### 2.3 Flow 2: Main Dashboard (`Buzz Hub`)

| PRD Feature | `@m3e/react` Import & JSX Tag | Verified Props / Attributes | Verified Slots | Verified Event Props | `modern-web-guidance` / Fallback Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Week Countdown Badge** (*"Week 4 ends in 3d 14h"*, Asia/Bangkok) | `import { M3eChip } from "@m3e/react/chips"` → `<M3eChip>` | `variant="outlined"`, `value` | `(default)`, `icon` | — | Non-interactive status chip; apply `tabular-nums` so timer digits don't jitter. |
| **3 Weekly Tickets Progress** (Unlocked / Used / Locked) | `M3eCard` (`variant="filled"`) + `import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator"` + `M3eChipSet` (`@m3e/react/chips`) + `import { M3eTooltip } from "@m3e/react/tooltip"` | `M3eLinearProgressIndicator`: `mode="determinate"`, `variant="flat"` \| `"wavy"`, `value`, `max={6}`<br>`M3eTooltip`: `for={ticketId}`, `position="below"` | `M3eTooltip`: `(default)` | — | Use `M3eRichTooltip` (`@m3e/react/tooltip`) + `M3eRichTooltipAction` if unlock rules need multi-line explanation. Do not rely on color alone for ticket state (`color` — pair icons + text). |
| **Submit Mission Modal** (`+ Submit Mission Link`) | `<M3eDialog>` *(desktop)* or `<M3eBottomSheet modal handle hideable>` *(mobile)* | `M3eDialog`: `open`, `dismissible`<br>`M3eBottomSheet`: `open`, `modal`, `handle`, `hideable`, `detents="fit half"` | `header`, `(default)` `<form>`, `actions` | `onOpened`, `onClosed`, `onCancel` | Inside `<form>`: URL `<M3eFormField>` (`<input type="url" required autoCorrect="off" autoCapitalize="none" spellCheck={false}>`), auto-detected Platform `<M3eChip>`, and Mission #1/#2/#3 selector using `import { M3eButtonGroup } from "@m3e/react/button-group"` (`variant="connected"`, `size="small"`) with 3 toggle `<M3eButton toggle>` items (visible 2–5 options per `forms` decision matrix!). |
| **3-Card Buzz Queue** | `M3eCard` (`variant="elevated"`) | `variant="elevated"`, `orientation="vertical"` | `header`, `content`, `actions`, `footer` | — | **Rules:** Never scroll internally on mobile (`components-and-layout.md`). Use `@container` queries (`size-aware-styling`) to adapt card metadata layout. Set `overflow-wrap: break-word` on text and `overflow-wrap: anywhere` on URLs (`form-factor-adaptation`). |
| **Queue Refresh / Skip** | `<M3eButton variant="tonal">` | `variant="tonal"`, `size="small"` | `icon` (`<M3eIcon name="refresh" />`), `(default)` | `onClick` | Show `<M3eSkeleton>` (`@m3e/react/skeleton`, `animation="wave"`, `loaded={!isLoading}`) or `<M3eLoadingIndicator>` (`@m3e/react/loading-indicator`) while fetching next 3 cards. |
| **Creator Identity + Platform Tags** | `import { M3eAvatar } from "@m3e/react/avatar"` + `M3eChipSet` + `M3eChip` | `M3eChip`: `variant="outlined"` / `"elevated"` | `M3eAvatar`: `(default)` initials or `<img>` | — | Keep nested card radii concentric: outer card `16px`, `16px` padding → inner chips `8px` (`--m3e-chip-container-shape`). |
| **Buzz Meter (`⚡ 2/5 Buzz`)** | `M3eLinearProgressIndicator` (`variant="wavy"`, `value`, `max={5}`) | `mode="determinate"`, `variant="wavy"`, `value`, `max={5}` | — | — | Override `--m3e-progress-indicator-color` to `#FBBC04` (Buzz Yellow) while active and `#34A853` (Boosted Green) when `buzz_count >= 5`. Ensure `>= 3:1` non-text contrast against track (`color`). |
| **Step 1: Watch & Engage ↗️** | `<M3eButton variant="tonal">` | `variant="tonal"`, `href={clip.video_url}`, `target="_blank"`, `rel="noopener noreferrer"` | `(default)`, `trailing-icon` | `onClick` | Opens video in new tab & starts 25s timer on the card. |
| **Step 2: Confirm Buzz ✅ (25s Time-Gate)** | `<M3eButton variant="filled">` + `import { M3eCircularProgressIndicator } from "@m3e/react/progress-indicator"` | `variant="filled"`, `disabledInteractive={secondsLeft > 0}` | `icon`, `(default)` | `onClick` | **Important M3E pattern:** Use `disabledInteractive` (not `disabled`) during the 25s countdown so keyboard/screen-reader users can still focus the button and hear `"Wait 25s..."` (`aria-disabled="true"`). Pair with `<M3eCircularProgressIndicator value={25 - secondsLeft} max={25} variant="flat" />` + `tabular-nums`. On `0s`, transition to Google Green `#34A853` via `--m3e-filled-button-container-color`. |
| **Kudos Submission Drawer** (Step 5 of Section 3C) | `import { M3eBottomSheet, M3eBottomSheetAction } from "@m3e/react/bottom-sheet"` + `import { M3eTextareaAutosize } from "@m3e/react/textarea-autosize"` | `M3eBottomSheet`: `open`, `modal`, `handle`, `hideable`, `detents="fit half"`<br>`M3eTextareaAutosize`: `for={textareaId}`, `minRows={2}`, `maxRows={5}` | `header` (`<M3eHeading>`), `(default)` `<form>` | `onOpening`, `onOpened`, `onClosing`, `onClosed`, `onCancel` | Wrap `<textarea id={textareaId} required minLength={5}>` inside `<M3eFormField variant="outlined">` + attach `<M3eTextareaAutosize for={textareaId} />`. Check `event.isComposing \|\| event.keyCode === 229` on any `Enter` shortcut so Thai/CJK IME composition is never cut off (`ime-safe-enter-submit`). |
| **My Active Clips & Kudos Inbox Switch** | `import { M3eTabs, M3eTab, M3eTabPanel } from "@m3e/react/tabs"` | `M3eTabs`: `variant="secondary"`, `stretch`<br>`M3eTab`: `for={panelId}`, `selected` | `M3eTabs`: `(default)` tabs, `panel` (`<M3eTabPanel slot="panel" id={panelId}>`)<br>`M3eTab`: `(default)`, `icon` | `onChange`, `onBeforeInput`, `onInput` | Note: `<M3eTabPanel>` must have `slot="panel"` and matching `id` referenced by `<M3eTab for="...">`. Attach `<M3eBadge>` for unread Kudos count. |
| **Kudos Inbox List** | `import { M3eList, M3eListItem } from "@m3e/react/list"` | `M3eList`: `variant="standard"` \| `"segmented"` | `M3eListItem`: `leading` (`<M3eAvatar>`), `overline`, `(default)`, `supporting-text`, `trailing` | — | Use `Body Large` (`16px` / `1.5` line-height) for Thai+Latin Kudos messages; avoid `user-select: none` on message text (`browser-ui-theming`). |

---

### 2.4 Flow 3: Community & Leaderboard Tab

| PRD Feature | `@m3e/react` Import & JSX Tag | Verified Props / Attributes | Verified Slots | Verified Event Props | `modern-web-guidance` / Fallback Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Sub-views** (`Top Supporters` / `Directory`) | `<M3eTabs variant="primary" stretch>` + `<M3eTab>` + `<M3eTabPanel slot="panel">` | `variant="primary"`, `stretch` | `(default)`, `panel` | `onChange` | Primary tabs give top-level pill indicator per M3E guidelines. |
| **Weekly Top Supporters (Top 10)** | `<M3eList variant="segmented">` + `<M3eListItem>` + `<M3eAvatar>` + `<M3eChip>` | `variant="segmented"` | `leading`, `overline`, `(default)`, `supporting-text`, `trailing` | — | **Gap note:** M3E has no dedicated leaderboard widget; compose with `M3eList variant="segmented"` + semantic `<ol>` wrapper or numbered rank badges (`#1` Gold `#FBBC04` + `#3C2E00` ink, `#2` Silver, `#3` Bronze). |
| **Ambassador Directory Search** | `import { M3eSearchBar } from "@m3e/react/search"` *(or `<M3eSearchView>` for full-screen mobile overlay)* | `M3eSearchBar`: `clearable`, `clearLabel="Clear"` | `leading` (`<M3eIcon name="search" />`), `input` (`<input slot="input" type="search" />`), `trailing`, `clear-icon` | `onClear` | Wrap in semantic `<search>` landmark (`forms`). On `<input slot="input">`, set `autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"` and guard IME `isComposing`. |
| **University Quick Filters** | `import { M3eFilterChipSet, M3eFilterChip } from "@m3e/react/chips"` | `M3eFilterChipSet`: `multi={false}`<br>`M3eFilterChip`: `selected`, `value`, `variant="outlined"` | `(default)`, `icon`, `trailing-icon` | `onChange`, `onBeforeInput`, `onInput` | Make horizontal chip row natively swipeable (`overflow-x: auto; scroll-snap-type: x proximity`) on Compact phones (`natural-interactions`). |
| **Directory Results List** | `<M3eList>` + `<M3eListItem>` + `<M3eDivider>` + `<M3eAvatar>` | `variant="standard"` | `leading`, `(default)`, `supporting-text`, `trailing` | — | For 500 members, pair pagination or `content-visibility: auto; contain-intrinsic-size: auto 4.5rem;` on below-the-fold list sections (`performance`). |

### 2.5 Extended Production Screens & Modals (Post-MVP)

| Feature / Screen | Implementation Component(s) | Notes |
| :--- | :--- | :--- |
| **Owner Leaderboard Updater** | `OwnerLeaderboardModal.tsx` (`/community`) | 4-tab modal (Universities Single + Bulk Paste CSV/Sheets, Ambassadors, Campaign Week & Hall of Fame Finalize/Edit/Delete, Active Overrides with Revert). |
| **Daily Habits & Gamification** | `DailyQuestsBar.tsx`, `HoneyGachaModal.tsx`, `PendingGiftBoxModal.tsx`, `BuzzerHiveBar.tsx` | Daily check-in streaks, 3 daily quests, Honey Gacha wheel, Gift Vault, and 11-week Campaign Hive milestone bar. |
| **Community Buzz Tree** | `BuzzTreePageClient.tsx`, `CommunityBuzzTree.tsx` (`/tree`) | Interactive SVG community tree that grows with collective Buzzes. |
| **Bug Bounty & Feedback** | `FeedbackClient.tsx` (`/feedback`) | Bug/UX idea submission and reward status tracker. |
| **Public Portfolio & Shadow Boost** | `PublicPortfolioClient.tsx` (`/u/[gsa_id]`), `ClaimShadowClient.tsx` (`/claim/[slug]`), `StoryFlexModal.tsx` | Public shareable portfolio, shadow-nominated clip claim flow, and 9:16 IG Story PNG card generator (`story-card-canvas.ts`). |
| **Profile Settings & Showcase** | `ProfileClient.tsx`, `ThemeModeSegmented`, `AchievementsShowcase.tsx`, `AvatarFramePicker.tsx`, `ProfileVideoGallery.tsx` | Includes 3-state theme selector (`System` / `Light` / `Dark`), animated CSS conic-gradient avatar frames, and pinned badges. |

---

## 3. Verified CSS Custom Properties for GSA Buzz Light & Dark Themes

### 3.1 System & Theme Tokens

Verified from `m3e-theme`, `m3e-heading`, `m3e-form-field`, `m3e-interface-guidelines`, and `modern-web-guidance` (`dark-mode`, `dark-mode-toggle`):

- **Root Color Scheme & FOUC Prevention (`src/app/layout.tsx` + `src/app/globals.css`):**
  - `<meta name="color-scheme" content="light dark">` + synchronous inline `<script>` in `<head>` reading `localStorage.getItem("color-scheme")`.
  - `:root { color-scheme: light dark; }` with `&:has(> head > meta[name="color-scheme"][content="dark"])` / `[content="light"]` mapping, plus Tailwind v4 `@custom-variant dark`.
  - Semantic tokens (`--surface-canvas`, `--surface-card`, `--surface-subtle`, `--surface-muted`, `--border-hairline`, `--border-strong`, `--ink-primary`, `--ink-secondary`, `--ink-muted`, `--accent-*`) defined via `light-dark()` with `@media (prefers-color-scheme: dark)` fallbacks.
  - Native UI tokens: `accent-color: var(--accent-blue)` and `scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track)` (never animated/transitioned to avoid WebKit flicker).

### 3.2 Verified Component-Level `--m3e-*` Tokens (Shadow DOM Safe)

Always bind `--m3e-*` tokens to semantic CSS variables (never hardcoded `#FFFFFF` in JSX `style` props) so M3E Web Components automatically adapt in both Light & Dark Mode:

```css
:root {
  color-scheme: light dark;

  /* Semantic M3 & M3E Component Tokens (auto-adapt via light-dark() + fallback) */
  --md-sys-color-background: var(--surface-canvas);
  --md-sys-color-surface: var(--surface-canvas);
  --md-sys-color-on-surface: var(--ink-primary);
  --md-sys-color-surface-container-lowest: var(--surface-card);
  --md-sys-color-primary: var(--accent-blue);
  --md-sys-color-on-primary: #ffffff;
  --md-sys-color-error: var(--accent-red);
  --md-sys-color-on-error: #ffffff;

  --m3e-card-shape: 20px;
  --m3e-elevated-card-container-color: var(--surface-card);
  --m3e-outlined-card-container-color: var(--surface-card);
  --m3e-outlined-card-outline-color: var(--border-hairline);
  --m3e-filled-card-container-color: var(--surface-subtle);

  --m3e-dialog-container-color: var(--surface-card);
  --m3e-dialog-shape: 24px;
  --m3e-bottom-sheet-container-color: var(--surface-card);
  --m3e-bottom-sheet-container-shape: 24px;

  --m3e-nav-bar-container-color: var(--surface-card);
  --m3e-nav-rail-container-color: var(--surface-card);
  --m3e-search-bar-container-color: var(--surface-card);

  --m3e-form-field-invalid-color: var(--accent-red);
  --m3e-form-field-focused-outline-color: var(--accent-blue);
  --m3e-form-field-focused-color: var(--accent-blue);
}
```

> **Accessibility Guard (`color.md`):** Never place `#FFFFFF` text on `#FBBC04` (fails WCAG 4.5:1). Always pair solid `#FBBC04` fills with dark ink (`#451A03` / `#1F1F1F`) in **both** Light and Dark modes. Pair Google Green `#34A853` (`~3.1:1` with white) only with large/bold button text or use `#137333` (Light) / `#86EFAC` (Dark) for small text.

---

## 4. Modern Web Guidance Checklist for GSA Buzz

Actionable rules extracted from `.agents/skills/modern-web-guidance/guides/`:

- **Viewport, Safe-Area Insets & Dynamic Height (`form-factor-adaptation`, `responsive-design`):**
  - Include `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` and `<meta name="text-scale" content="scale">` (`respect-os-text-scale`).
  - Use `100dvh` (`min-block-size: 100dvh`), never `100vh`, so mobile browser bars don't clip bottom CTAs.
  - Pad fixed bottom `<M3eNavBar>` with `padding-bottom: max(0.5rem, env(safe-area-inset-bottom, 0px))` and set `html { scroll-padding-bottom: calc(4.5rem + env(safe-area-inset-bottom, 0px)); }` so keyboard-focused cards/buttons are never obscured (WCAG 2.4.11).
  - Never set `overflow-x: hidden` on `html`/`body` or fixed `height` on text-bearing cards/buttons; use `min-block-size` and `overflow-wrap: break-word` (`anywhere` on URLs).
- **Container Queries & `:has()` (`size-aware-styling`, `style-parent-with-has`):**
  - Set `container-type: inline-size` on the queue grid / card wrapper (not on `display: inline` custom elements without `display: block`) so clip cards adapt by container width (`@container (min-width: 400px)`) regardless of sidebar/nav-rail state.
  - Use `.field-group:has(:user-invalid)` to highlight parent containers declaratively without React state overhead.
- **Native Form Validation & Thai IME Safety (`forms`, `validate-input-after-interaction`, `ime-safe-enter-submit`):**
  - Wrap controls in `<form>` and search controls in `<search>`.
  - Use `:user-invalid` / `:user-valid` (not `:invalid`) so empty required fields (`GSATHBxxxx`, Kudos note) don't flash red on first render.
  - Validate on `blur`/`submit`, clear errors on `input`, and never block submit buttons from reporting errors (disable only *after* a valid click to prevent double-submits).
  - Set `font-size: max(1rem, 1em)` (`>= 16px`) on inputs/textareas to prevent iOS Safari zoom.
  - On any `keydown` `Enter` submit handler, guard `if (event.isComposing || event.keyCode === 229) return;` so Thai/CJK IME confirmation never submits prematurely.
- **Thai + Latin Typography (`typography`, `visually-stable-mixed-fonts`, `respect-os-text-scale`):**
  - Load `Noto Sans Thai` + `Plus Jakarta Sans` (or `Roboto Flex`) via `next/font/google`; do not set root `font-size` in `px` on `html`/`:root` so OS text scale works.
  - Apply `font-size-adjust: from-font` on mixed Thai+Latin containers (with `@supports not (font-size-adjust: from-font)` fallback) to normalize x-height across scripts.
  - Preserve `line-height >= 1.5` (unitless) and `letter-spacing: 0` on Thai text; use `font-variant-numeric: tabular-nums` on countdowns (`Wait 25s...`, `3d 14h`) and `GSATHB` IDs.
- **Motion, Reduced Motion & Compositor Safety (`motion`, `natural-interactions`):**
  - Animate `opacity` and `transform`/`translate`/`scale` only; avoid animating layout properties.
  - Do **not** blanket-override `* { animation-duration: 0.01ms !important; }`. Use `@media (prefers-reduced-motion: no-preference)` to opt into bouncy spatial motion and `@media (prefers-reduced-motion: reduce)` case-by-case to dampen or simplify non-essential animations while keeping functional color/progress feedback intact.
- **Performance & CWV (`performance`):**
  - Do not use CSS `@import` chains; import fonts via `next/font/google` and M3E subpaths per component.
  - Mark any above-the-fold hero visual with `fetchpriority="high"` (never `loading="lazy"`).
  - Apply `content-visibility: auto; contain-intrinsic-size: auto 4.5rem;` only to long below-the-fold sections (e.g., 500-member Ambassador Directory).

---

## 5. React 19 & Next.js 16 SSR / Hydration Gotchas (Lit Web Components)

1. **`"use client"` Alone Still Executes on the Server in Next.js 16:**
   - Next.js App Router pre-renders `"use client"` components during SSR. Because `@m3e/web` extends `HTMLElement` and calls `customElements.define(...)` at module scope, directly importing `@m3e/react/*` in a statically rendered route can throw `ReferenceError: HTMLElement is not defined` or `customElements is not defined`.
   - **Fix:** Isolate M3E UI trees inside `"use client"` modules and import the top-level interactive shell from Server Components using `next/dynamic(..., { ssr: false })` with a height-matched Tailwind loading placeholder.
2. **Preventing FOUC Before Custom Elements Upgrade (`prerendering-custom-elements`):**
   - For any static shell or before Lit upgrades, hide/stabilize undefined custom elements gracefully or use `min-block-size` placeholders (`m3e-card:not(:defined) { visibility: hidden; }` or skeleton placeholders) so content does not flash unstyled and cause CLS.
3. **Tailwind Classes Cannot Pierce Shadow DOM (`styling-web-components`):**
   - Putting `className="bg-white rounded-2xl p-4"` on `<M3eCard>` only styles the custom element's **host box**, not its internal shadow container. Always style M3E internals via `--m3e-*` / `--md-sys-*` CSS custom properties, and set `display: block` on host elements if placing CSS container queries or layout sizing on them (custom elements default to `display: inline`).
4. **Named Slots in React 19 JSX:**
   - `@m3e/react` wraps `@m3e/web` via `@lit/react@1.0.8`. Children with `slot="header"`, `slot="icon"`, `slot="label"`, `slot="panel"`, `slot="actions"`, etc. project into Light DOM slots cleanly (`<M3eIcon slot="icon" name="add" />`). Do not apply `::slotted()` assumptions to deeply nested elements—`slot="..."` must sit on the **direct child** of the M3E component.
5. **Boolean Attributes & `disabledInteractive`:**
   - Pass boolean props in camelCase (`disabledInteractive`, `hideRequiredMarker`, `hideSubscript`, `floatLabel`, `scrollBehavior`, `disableClose`). Remember that `@m3e/react` maps camelCase properties (`get_react_wrapper` confirms: *"Properties map to React props by camelCase property name"*).
6. **Event Handler Naming:**
   - React 19 + `@lit/react@1.0.8` binds custom events via the exact event props documented by `get_react_wrapper` (e.g., `onBeforeInput`, `onBeforeToggle`, `onToggle`, `onQuery`, `onClear`, `onOpening`, `onOpened`, `onClosing`, `onClosed`, `onCancel`, `onChange`, `onClick`). Never attach imperative `addEventListener` when a verified React event prop exists; only use `ref` for imperative methods like `dialogRef.current?.show()`, `bottomSheetRef.current?.show()`, or `formFieldRef.current?.notifyControlStateChange(true)`.
7. **Controlled Inputs Inside `<M3eFormField>`:**
   - When driving a native `<input>` or `<textarea>` inside `<M3eFormField>` with React state (e.g., auto-uppercasing `GSATHBxxxx`), programmatic `value` updates don't always fire native `input` events. Call `formFieldRef.current?.notifyControlStateChange(true)` when programmatically mutating or resetting field state so the floating label and error subscript stay synchronized.
