\# Product Requirements Document (PRD): GSA Buzz (MVP)



\## 1. Product Overview

\* \*\*Product Name:\*\* GSA Buzz

\* \*\*Target Audience:\*\* \~500 members of "\[Batch 2] Google Student Ambassador Thailand" (GSA).

\* \*\*Problem Statement:\*\* Ambassadors post 3 short-form video missions per week (TikTok, Instagram Reels, YouTube Shorts). Posting individually results in low initial organic reach, causing quality content to be buried by platform algorithms. Sharing 500 links in a LINE OpenChat creates chat clutter and link fatigue.

\* \*\*Core Solution:\*\* A closed-community, mobile-first web application that gamifies peer-to-peer content support ("Buzz"). It uses a weighted smart queue and a 3-for-1 engagement loop to feed positive quality signals (watch time, likes, comments) to social algorithms during the critical first hours, while helping ambassadors across universities discover and connect with each other.

\* \*\*Core Goal:\*\* Ensure no ambassador fights the algorithm alone—every member gets fair visibility, builds genuine cross-university connections, and elevates `#TeamGoogle` Thailand together.



\---



\## 2. Tech Stack \& Architecture Recommendations

\* \*\*Frontend:\*\* Next.js (App Router), React, Tailwind CSS, Lucide Icons (Mobile-First responsive design).

\* \*\*Authentication:\*\* Google OAuth 2.0 (via Firebase Auth or Supabase Auth).

\* \*\*Database:\*\* Cloud Firestore (Firebase) or PostgreSQL (Supabase) with real-time listeners for live counters.

\* \*\*Hosting:\*\* Vercel or Firebase Hosting.

\* \*\*Design System:\*\* Google Material 3 inspired, clean light mode, rounded cards (`rounded-2xl`), soft elevation shadows, and Google Brand Accent Colors:

&#x20; \* Background: `#F8F9FA`

&#x20; \* Surface: `#FFFFFF`

&#x20; \* Primary Action (Google Blue): `#1A73E8`

&#x20; \* Buzz / Energy Accent (Google Yellow): `#FBBC04`

&#x20; \* Boosted / Success (Google Green): `#34A853`

&#x20; \* Alert / Limit (Google Red): `#EA4335`



\---



\## 3. Core Business Logic \& Game Mechanics



\### A. Weekly Mission Cycle

\* \*\*Cycle Duration:\*\* Starts every \*\*Monday at 00:00 (GMT+7 / Asia/Bangkok)\*\* and resets every \*\*Sunday at 23:59 (GMT+7)\*\*.

\* \*\*Submission Quota:\*\* Each user can submit up to \*\*3 video links per week\*\* (corresponding to the 3 weekly GSA missions).

\* \*\*Ticket Economy (Frictionless Onboarding + 3-for-1 Rule):\*\*

&#x20; \* \*\*Ticket #1 (Free Starter):\*\* Automatically unlocked for every user at the start of the week (0 supports required) to prevent initial friction.

&#x20; \* \*\*Ticket #2:\*\* Unlocks after completing \*\*3 Buzz supports\*\* for peers in the current week.

&#x20; \* \*\*Ticket #3:\*\* Unlocks after completing \*\*6 Buzz supports\*\* total for peers in the current week.



\### B. Smart Queue Algorithm (Anti-Burial \& Discovery)

\* Users do \*\*not\*\* see a list of 500 links. Instead, the dashboard serves a \*\*"3-Card Buzz Queue"\*\*.

\* \*\*Selection Query Logic:\*\*

&#x20; 1. Filter active clips submitted in the current `week\_id`.

&#x20; 2. Exclude clips created by `current\_user.uid`.

&#x20; 3. Exclude clips already supported by `current\_user.uid`.

&#x20; 4. Exclude clips that have reached the soft-cap target (e.g., `buzz\_count >= 5` or `10`) unless no lower-count clips remain.

&#x20; 5. \*\*Sort Priority:\*\* Order by `buzz\_count ASC`, then `created\_at ASC` (oldest, least-supported clips are always served first).

&#x20; 6. Limit to \*\*3 cards\*\* per view (include a "Refresh / Skip" button to fetch another batch if needed).



\### C. Anti-Cheat \& Quality Engagement Flow (Time-Gate + Kudos)

To prevent users from clicking a link and immediately closing it (which harms algorithmic retention):

1\. User clicks \*\*"1. Watch \& Engage ↗️"\*\* on a peer's card.

2\. System opens the external URL (`TikTok` / `IG Reels` / `YT Shorts`) in a new browser tab (`target="\_blank"`).

3\. Simultaneously, a \*\*25-second countdown timer\*\* starts on the GSA Buzz card.

4\. The \*\*"2. Confirm Buzz ✅"\*\* button remains disabled (`opacity-50`, showing countdown `Wait 25s...`) until the timer hits `0s`.

5\. Once unlocked, clicking \*\*"Confirm Buzz"\*\* opens a quick modal/drawer requiring a short \*\*Kudos / Comment Note\*\* (e.g., \*"What did you comment or like about this video?"\*, min 5 characters) before submitting.

6\. Submitting increments the clip's `buzz\_count`, increments the supporter's `weekly\_support\_count` (unlocking tickets), and delivers the Kudos note to the clip owner's inbox/card.



\---



\## 4. User Flows \& Functional Requirements



\### Flow 1: Authentication \& First-Time Onboarding

\* \*\*Landing Page:\*\*

&#x20; \* Displays GSA Buzz branding, mission statement, and a \*\*Live Community Counter\*\* (e.g., \*"🔥 Batch 2 has sent 1,420 Buzzes this week!"\*).

&#x20; \* Single CTA button: \*\*"Continue with Google"\*\*.

\* \*\*Onboarding Modal (Triggered if `user.gsa\_id` is null):\*\*

&#x20; \* Required fields:

&#x20;   1. \*\*GSA ID:\*\* Regex validation matching `^GSATHB\\d{4}$` (case-insensitive, auto-uppercase, e.g., `GSATHB2134`).

&#x20;   2. \*\*Nickname:\*\* Text input (e.g., `อาร์ม`).

&#x20;   3. \*\*University:\*\* Text/Dropdown input (e.g., `SUT`, `UTCC`, `CU`, `KMUTT`).

&#x20;   4. \*\*Social Handle (Optional):\*\* TikTok/IG username for cross-following.



\### Flow 2: Main Dashboard (`Buzz Hub`)

\* \*\*Section 1: Top Status \& Ticket Bar\*\*

&#x20; \* Displays current week countdown timer (e.g., \*"Week 4 ends in 3d 14h"\*).

&#x20; \* Visual indicator of the 3 Weekly Tickets (Unlocked / Used / Locked with progress bar).

&#x20; \* Primary CTA button: \*\*"+ Submit Mission Link"\*\* (opens modal with URL input, Platform auto-detection, and Mission #1/2/3 tag).

\* \*\*Section 2: The 3-Card Buzz Queue ("Feed the Algorithm")\*\*

&#x20; \* Displays 3 peer clip cards.

&#x20; \* Each card displays: Creator Nickname, GSA ID, University badge, Platform badge (`TikTok`, `Reels`, `Shorts`), Buzz Meter (`⚡ 2/5 Buzz`), and the 2-step Action buttons.

\* \*\*Section 3: My Active Clips \& Kudos Inbox\*\*

&#x20; \* Shows the user's submitted clips for the current week.

&#x20; \* Displays real-time `buzz\_count` and a list of \*\*Kudos Cards\*\* (messages + sender nicknames/GSA IDs) so the creator can see who supported them and reciprocate.



\### Flow 3: Community \& Leaderboard Tab

\* \*\*Weekly Top Supporters:\*\* Top 10 users ranked by `weekly\_support\_count` with gold/silver/bronze badges.

\* \*\*Ambassador Directory:\*\* Searchable list of registered GSA members by Nickname, GSA ID, or University to foster cross-campus networking.



\---



\## 5. Database Schema (Conceptual)



\### Collection / Table: `users`

\* `uid` (String, PK - from Google Auth)

\* `email` (String)

\* `gsa\_id` (String, Unique, e.g., "GSATHB2134")

\* `nickname` (String)

\* `university` (String)

\* `social\_handle` (String, nullable)

\* `total\_supports\_all\_time` (Integer, default: 0)

\* `created\_at` (Timestamp)



\### Collection / Table: `clips`

\* `clip\_id` (String, PK)

\* `creator\_uid` (String, FK -> `users.uid`)

\* `creator\_name` (String - denormalized for fast read)

\* `creator\_gsa\_id` (String)

\* `creator\_university` (String)

\* `week\_id` (String, e.g., "2026-W49")

\* `mission\_number` (Integer: 1, 2, or 3)

\* `platform` (Enum: "TIKTOK", "REELS", "SHORTS", "OTHER")

\* `video\_url` (String, Unique per user)

\* `buzz\_count` (Integer, default: 0)

\* `created\_at` (Timestamp)



\### Collection / Table: `supports` (Engagement Logs)

\* `support\_id` (String, PK)

\* `clip\_id` (String, FK -> `clips.clip\_id`)

\* `supporter\_uid` (String, FK -> `users.uid`)

\* `supporter\_name` (String)

\* `supporter\_gsa\_id` (String)

\* `creator\_uid` (String)

\* `week\_id` (String)

\* `kudos\_message` (String)

\* `created\_at` (Timestamp)



\---



\## 6. Edge Cases \& Security Rules

\* \*\*Duplicate URL Prevention:\*\* Prevent the same `video\_url` from being submitted twice in the database.

\* \*\*Self-Support Prevention:\*\* Backend rules must reject any `support` write where `supporter\_uid == creator\_uid`.

\* \*\*Double-Support Prevention:\*\* Enforce composite uniqueness on `(clip\_id, supporter\_uid)` so a user cannot farm tickets by supporting the same video twice.

\* \*\*Timezone Handling:\*\* All weekly reset calculations (`week\_id` generation) must strictly use `Asia/Bangkok` (UTC+7) so Monday 00:00 resets accurately for Thai students.



\---



\## 7. Implementation Milestones for AI Agent

1\. \*\*Phase 1 (Setup \& Auth):\*\* Initialize Next.js + Tailwind project, configure Google OAuth, and build the Onboarding flow with `GSATHBxxxx` validation.

2\. \*\*Phase 2 (Core Loop):\*\* Implement database models (`users`, `clips`, `supports`), Ticket unlock calculation logic, and the `+ Submit Mission Link` modal.

3\. \*\*Phase 3 (Smart Queue \& Time-Gate):\*\* Build the 3-Card Queue sorting query (`buzz\_count ASC`), 25-second client-side timer button, and Kudos submission modal.

4\. \*\*Phase 4 (Social \& Polish):\*\* Add "My Active Clips \& Kudos Inbox", Weekly Leaderboard, Live Community Counter, and mobile UI polish.

