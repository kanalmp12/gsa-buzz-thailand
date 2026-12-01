# Product Requirements Document (PRD): GSA Buzz

## 1. Product Overview

- **Product Name:** GSA Buzz (`#TeamGoogle` Thailand)
- **Target Audience:** ~500+ members of "[Batch 2] Google Student Ambassador Thailand" (590 verified official roster entries `GSATHB2001`–`GSATHB2590`).
- **Problem Statement:** Ambassadors post 3 short-form video missions per week (TikTok, Instagram Reels, YouTube Shorts). Posting individually results in low initial organic reach, causing quality content to be buried by platform algorithms. Sharing 500 links in a LINE OpenChat creates chat clutter and link fatigue.
- **Core Solution:** A closed-community, mobile-first web application that gamifies peer-to-peer content support ("Buzz"). It uses a weighted smart waterfall queue and a 3-for-1 engagement loop to feed positive quality signals (watch time, likes, comments) to social algorithms during the critical first hours, while helping ambassadors across 192 Thai universities discover and connect with each other.
- **Core Goal:** Ensure no ambassador fights the algorithm alone—every member gets fair visibility, builds genuine cross-university connections, and elevates `#TeamGoogle` Thailand together.

---

## 2. Production Tech Stack & Architecture

- **Frontend:** Next.js 16 (`App Router`, Turbopack), React 19, TypeScript 5.8, Tailwind CSS v4, `@m3e/react` (Material 3 Expressive Web Components), `lucide-react`, `@ssgoi/react`, `@yusufceng1z/ding-react`, `skullet`.
- **Authentication:** Google OAuth 2.0 + Google Identity Services (GIS) Nonce Sign-In via **Supabase Auth** (`@supabase/ssr`).
- **Database:** **Supabase PostgreSQL** with Row Level Security (RLS), Atomic RPC Functions, and 10 additive migrations (`supabase/migrations/`).
- **Hosting:** Vercel.
- **Design System:** Google Material 3 Expressive with full **Light & Dark Mode** (`System` / `Light` / `Dark`, FOUC-free `<meta name="color-scheme">`, `light-dark()`, WCAG AA contrast across all 12 routes) and Google Brand Accent Colors:
  - Light Canvas / Surface: `#F8FAFC` / `#FFFFFF`
  - Dark Canvas / Surface: `#0B1120` / `#111827`
  - Primary Action (Google Blue): `#1A73E8` (Dark ink `#93C5FD`)
  - Buzz / Energy Accent (Google Yellow): `#FBBC04` (always paired with dark ink `#451A03` on solid yellow fills)
  - Boosted / Success (Google Green): `#34A853`
  - Alert / Limit (Google Red): `#EA4335`

---

## 3. Core Business Logic & Game Mechanics

### A. Weekly Mission Cycle & Backlog Vault

- **Cycle Duration:** Starts every **Monday at 00:00 (`Asia/Bangkok` / UTC+7)** and resets every **Sunday at 23:59 (UTC+7)**.
- **Current Week Quota (3-for-1 Ticket Economy):**
  - **Ticket #1 (Free Starter):** Automatically unlocked at `0 Buzz` supports.
  - **Ticket #2:** Unlocks after completing **3 Buzz supports** in the current week.
  - **Ticket #3:** Unlocks after completing **6 Buzz supports** total in the current week.
- **Backlog Vault (Past Campaign Weeks):**
  - Ambassadors can submit up to **3 past-week clips per week** (Ticket #1 free at `0 Buzz`, #2 at `2 Buzz`, #3 at `4 Buzz`).
  - Supporting a retro clip earns a **1.5x Retro Bonus (`+15 Buzz More`)**.

### B. Smart Waterfall Queue Algorithm (Anti-Burial & 4-Wave Progression)

- Users see a focused **"3-Card Buzz Queue"** rather than a noisy list of 500 links.
- **Selection & Sort Priority:**
  1. Exclude clips created by `current_user.uid` and clips already supported by `current_user.uid`.
  2. Prioritize Current Campaign Week first, then cascade backwards through Backlog weeks.
  3. Within each week, prioritize **Wave 1 (`0–4 Buzzes`)** / lowest `buzz_count` first (with Rescue Bounty `+5 pts` for `0–2 Buzzes`), `#1 University Priority Buff`, cross-university preference, and FIFO (`created_at ASC`).
  4. **4-Wave Progression:** Wave 1 (`0–4`) → Wave 2 (`5–14`) → Wave 3 (`15–29`) → Wave 4 Hall of Buzz (`30+`, uncapped).

### C. Anti-Cheat & Quality Engagement Flow (Time-Gate + Kudos + Honey)

1. User clicks **"Watch & Engage"** on a peer's card (opens TikTok / IG Reels / YT Shorts or plays embedded video).
2. A **25-second countdown timer** (tracked via Page Visibility API) starts on the card.
3. **"Confirm Buzz"** stays locked until `0s`, then opens `KudosDrawer` requiring a genuine Kudos/comment note.
4. Submitting increments `buzz_count`, credits `Buzz More` points, unlocks mission tickets, and delivers the Kudos note to the creator's Inbox.
5. **Unlimited Daily Buzz + 3x Penalty:** Daily hard cap was lifted in favor of unlimited quality engagement enforced by a **-30 pts Fake Buzz penalty** when a creator flags missing real-app comments.
6. **Creator-Verified Honey:** Clip creators can award `Best Feedback (+3 Honey, max 1/clip)` and `Helpful Tip (+1 Honey, max 2/clip)` under 4 anti-collusion guardrails (see `ecosystem.md`).

---

## 4. User Flows & Functional Requirements

### Flow 1: Authentication & First-Time Onboarding

- **Landing Page (`/`):** GSA Buzz branding, Live Community Counter (`get_landing_stats`), Google Sign-In (GIS + OAuth fallback), language switcher (`TH`/`EN`), and Light/Dark toggle.
- **Onboarding Modal (triggered when `user.gsa_id` is null):**
  1. **GSA ID:** Regex `^GSATHB\d{4}$` validated against the official 590-member Batch 2 roster.
  2. **Nickname:** Thai + Latin support.
  3. **University:** Searchable combobox across 192 Thai universities (`src/lib/universities.ts`).
  4. **Social Links (Optional):** Multi-platform social profiles (up to 6 platforms).

### Flow 2: Main Dashboard (`/hub`)

- **Top Status, Buzzer Hive & Daily Quests:** Campaign 11-week community milestone bar, daily check-in streak, daily quests, and weekly ticket countdown.
- **3-Card Waterfall Queue & Wave Feed:** Peer clip cards with multi-platform links, embedded player, Buzz Meter, reactions, public comments, and 25s Watch Gate.
- **Submit Mission Sheet:** Current Week + Backlog Vault submission (up to 4 platform links per mission) plus **Shadow Boost** tab for nominating peers who haven't joined yet (`/claim/[slug]`).

### Flow 3: Community, 3-Tier Leaderboards & Owner Updater (`/community`)

- **Tier 1 — Live Weekly Arena:** University 3-step Sports Podium + full campus standings table + Individual Top 10 Weekly Bosses + Rival Alert Strip.
- **Tier 2 — Weekly Hall of Fame:** Locked weekly champions (`weekly_hall_of_fame`).
- **Tier 3 — Season Grand University Ranking:** Cumulative campus standings.
- **Owner Leaderboard Updater (`OwnerLeaderboardModal`):** Authorized owners (`ADMIN_GSA_IDS`, `ADMIN_EMAILS`, or `ADMIN_API_SECRET`) can update university and individual scores (`SET` / `DELTA` / Bulk Paste from Google Sheets/CSV), change `current_campaign_week`, finalize/edit/delete Hall of Fame rows, and revert overrides at any time.
- **Ambassador Directory:** Searchable directory by nickname, GSA ID, university, or social handle with clip showcase & cheer actions.

### Flow 4: Inbox, Profile, Buzz Tree, Feedback & Public Pages

- **Kudos Inbox (`/inbox`):** Received Kudos notes with Honey awarding and Fake Buzz reporting.
- **Profile (`/profile`):** Stats, Light/Dark/System theme settings, Achievements Showcase, Animated Avatar Frames, Video Gallery, and profile editor.
- **Community Buzz Tree (`/tree`):** Collective community growth visualization.
- **Bug Bounty & Feedback (`/feedback`):** Bug report & UX suggestion tracker.
- **Public Pages:** `/u/[gsa_id]` (Ambassador Portfolio + IG Story Flex Card), `/claim/[slug]` (Shadow Boost Claim), `/guide` (15-Second Playbook), `/privacy`, `/terms`.

---

## 5. Production Database Schema (Supabase PostgreSQL)

Managed via 10 additive migrations in `supabase/migrations/`:

- `public.users`: `uid` (PK), `email`, `gsa_id` (unique), `nickname`, `university`, `social_handle`, `social_links` (`jsonb` + `_gsa_meta`), `avatar_url`, `total_supports_all_time`, `daily_buzz_count`, `weekly_buzz_earned`, `weekly_honey_earned`, `honey_spendable`, `weekly_buzz_more`, `season_buzz_more`.
- `public.clips`: `clip_id` (PK), `creator_uid` (FK), `creator_name`, `creator_gsa_id`, `creator_university`, `week_id`, `mission_week`, `submitted_week`, `is_retro`, `mission_number`, `platform`, `video_url`, `normalized_url`, `video_links` (`jsonb`), `buzz_count`, `help_prompt`, `best_feedback_remaining`, `helpful_tip_remaining`, `spotlight_expires_at`.
- `public.supports`: `support_id` (PK), `clip_id` (FK), `supporter_uid` (FK), `creator_uid`, `week_id`, `kudos_message`, `source`, `watch_duration_sec`, `reward_type`, `honey_awarded`, `buzz_more_base`, `buzz_more_bonus`, `is_retro_support`, `is_flagged_fake`.
- `public.campaign_config`: Dynamic `current_campaign_week`.
- `public.weekly_hall_of_fame`: Locked past weekly champions.
- `public.leaderboard_overrides`: Owner manual score updates (`UNIVERSITY` / `USER`, `WEEKLY` / `SEASON` / `BOTH`, `SET` / `DELTA`).
- `public.user_bonus_points`, `public.clip_reactions`, `public.system_feedback`, `public.weekly_stats`.

---

## 6. Edge Cases & Security Rules

- **Duplicate URL Prevention:** Normalized URL uniqueness across `clips` and `clip_urls`.
- **Self-Support & Double-Support Prevention:** Backend RPCs reject `supporter_uid == creator_uid` and enforce unique `(clip_id, supporter_uid)`.
- **Anti-Collusion Guardrails:** Queue-only Honey eligibility, 1-on-1 weekly Honey lock, fixed per-clip Honey budget, and 30% intra-university Honey cap.
- **Owner Authorization:** Server-only verification (`isAuthorizedAdmin`) via `ADMIN_GSA_IDS`, `ADMIN_EMAILS`, or `x-admin-secret` / Bearer `ADMIN_API_SECRET` with Service-Role writes (`SUPABASE_SERVICE_ROLE_KEY`).
- **Timezone Handling:** All weekly resets and daily streaks strictly use `Asia/Bangkok` (`UTC+7`).

---

## 7. Implementation Milestones (Status)

1. **Phase 1 (Setup & Auth):** ✅ Completed — Next.js 16 + Tailwind v4 + Supabase Google Auth + Official 590-member GSA Onboarding.
2. **Phase 2 (Core Loop):** ✅ Completed — `users`, `clips`, `supports`, 3-for-1 Tickets, Backlog Vault, and multi-link submission.
3. **Phase 3 (Smart Queue, Tokenomics & Time-Gate):** ✅ Completed — Waterfall 4-Wave Queue, 25s Page Visibility gate, Kudos Inbox, Honey anti-collusion, and 15-min Spotlight.
4. **Phase 4 (Leaderboards, Gamification, Owner Tools & Theming):** ✅ Completed — 3-Tier Leaderboards, Owner Leaderboard Updater (`SET`/`DELTA`/Bulk Paste/Campaign Week/HoF), Daily Habits & Honey Gacha, Buzz Tree, Shadow Boost, Public Portfolio, IG Story Cards, and full Light & Dark Mode across all 12 routes.
