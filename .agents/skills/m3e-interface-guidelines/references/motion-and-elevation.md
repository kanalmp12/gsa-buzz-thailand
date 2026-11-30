# Motion Physics & Tonal Elevation

> **Scope note:** Sections 1–4 capture official **Material 3 (M3)** and **M3 Expressive** motion and elevation specifications. Section 5 defines **GSA Buzz project-specific mappings**.

---

## 1. M3 Expressive Motion Physics System (Springs)

M3 Expressive replaces fixed-duration easing curves with a **physics-based spring system** so animations respond naturally to gestures, interruptions, and retargeting without snapping or restarting.

Spring tokens are divided into **two categories** across **three speed tiers** (`fast`, `default`, `slow`):

### Spatial vs. Effects Springs
- **Spatial Springs:** Drive movement in space — position, size, scale, rotation, layout shifts, and shape morphing. In the **Expressive** motion scheme, spatial springs include a **controlled overshoot/bounce** (e.g., damping ratio `0.6f` in custom Compose examples).
- **Effects Springs:** Drive non-spatial property changes — color, opacity, state layers, and elevation tint. Tuned with **no bounce** (critical damping / `DampingRatioNoBouncy`, damping `1.0`) for crisp micro-interactions.

### Official M3 Expressive Token Specs & CSS Equivalents

| Token (`md.sys.motion.spring.*`) | Category | Speed | Official M3 Web Cubic-Bezier Equivalent | Official Duration | Observed Compose Example Physics |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `expressive.fast.spatial` | Spatial (bounce) | Fast | `cubic-bezier(0.42, 1.67, 0.21, 0.90)` | `350ms` | `damping: 0.6f`, `stiffness: 1400f` |
| `expressive.default.spatial` | Spatial (bounce) | Default | `cubic-bezier(0.38, 1.21, 0.22, 1.00)` | `500ms` | `damping: 0.6f`, `stiffness: 700f` |
| `expressive.slow.spatial` | Spatial (bounce) | Slow | `cubic-bezier(0.39, 1.29, 0.35, 0.98)` | `650ms` | — |
| `expressive.fast.effects` | Effects (no bounce) | Fast | `cubic-bezier(0.31, 0.94, 0.34, 1.00)` | `150ms` | `no-bounce (1.0)`, `stiffness: 3800f` |
| `expressive.default.effects` | Effects (no bounce) | Default | `cubic-bezier(0.34, 0.80, 0.34, 1.00)` | `200ms` | `no-bounce (1.0)`, `stiffness: 1600f` |
| `expressive.slow.effects` | Effects (no bounce) | Slow | `cubic-bezier(0.34, 0.88, 0.34, 1.00)` | `300ms` | `no-bounce (1.0)`, `stiffness: 800f` |

*Note: M3 also defines a calmer **Standard** motion scheme (minimal bounce) for dense productivity tools; GSA Buzz uses the **Expressive** scheme for playful, encouraging peer support.*

### Legacy Transition Durations (Screen-Level Fallbacks)
When full-screen transitions use legacy easing tokens instead of springs:
- **Emphasized:** `500ms` (large elements beginning and ending on screen)
- **Emphasized Decelerate:** `400ms` (entrances into the screen)
- **Emphasized Accelerate:** `200ms` (exits off the screen)
- **Standard:** `300ms` (standard transitions)

---

## 2. Motion Accessibility (`prefers-reduced-motion`)

All web motion MUST honor user vestibular preferences:
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```
When reduced motion is active:
- Replace bouncing spatial springs and shape morphs with instant state swaps or minimal opacity fades.
- Keep functional feedback (such as the `25s` countdown progress indicator advancing cleanly without wavy/bouncy decorative motion).

---

## 3. Tonal Elevation Levels (0–5)

M3 conveys depth using **tonal surface steps** (`surface-container-*`) combined with restrained elevation shadows where needed:

| M3 Level | Elevation (`dp`) | Official M3 Component Examples |
| :--- | :--- | :--- |
| **Level 0** | `0dp` | Resting standard cards, filled buttons, un-scrolled app bars, flat chips |
| **Level 1** | `1dp` | Elevated cards (`surface-container-low`), elevated buttons, elevated chips, modal bottom sheets, banners |
| **Level 2** | `3dp` | Scrolled app bars, menus, navigation bars |
| **Level 3** | `6dp` | Dialogs/modals, date pickers, resting Floating Action Buttons (FABs) |
| **Level 4** | `8dp` | Hover/dragged elevated interactive states |
| **Level 5** | `12dp` | Maximum standard elevation |

---

## 4. GSA Buzz Project-Specific Mapping (`PRD.md` + Lemon8 Warmth)

> **Project-specific convention** — combining M3 Expressive motion with PRD soft elevation shadows.

- **3-Card Buzz Queue Refresh:** Use `expressive.default.spatial` (`500ms`, `cubic-bezier(0.38, 1.21, 0.22, 1.00)`) for staggered card entrance/swap when clicking "Refresh / Skip".
- **25-Second Anti-Cheat Timer Unlock:** Transition `Confirm Buzz ✅` from disabled (`opacity-50`, neutral container) to unlocked Google Green using `expressive.default.effects` (`200ms`) for color/opacity, paired with a subtle `expressive.fast.spatial` (`350ms`) pop on the unlocked badge/icon.
- **Kudos Bottom Sheet / Modal:** Open with `expressive.default.spatial` (`500ms`) and dismiss smoothly with `expressive.fast.effects` (`150ms`) + backdrop fade.
- **Lemon8 Soft Elevation:** Combine `surface-container-lowest` (`#FFFFFF`) on `#F8F9FA` canvas with Level 1 soft shadows so cards look crisp, airy, and tactile in daylight mobile use without heavy dark drop shadows.
