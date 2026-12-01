<div align="center">
  <a href="https://postimg.cc/QH919fbt">
    <img src="https://i.postimg.cc/jdvX19nz/E7B70853-9768-4966-998D-4D27C6E40465.png" alt="GSA Buzz Logo" width="160" />
  </a>

  # 🐝 GSA Buzz — #TeamGoogle Batch 2 Ecosystem
  **รวมพลัง 500+ ชาว Google Student Ambassador Thailand ป้อนสัญญาณคุณภาพ ดันฟีดไปด้วยกัน**

  [![Status](https://img.shields.io/badge/Status-Production_Active-34A853?style=flat-square&logo=google&logoColor=white)](#)
  [![Target](https://img.shields.io/badge/Community-GSATH_Batch_2_(590_Official_Roster)-1A73E8?style=flat-square)](#)
  [![Theme](https://img.shields.io/badge/Theme-Light_%26_Dark_Mode-0F172A?style=flat-square)](#)
  [![Cycle](https://img.shields.io/badge/Mission_Cycle-Mon_00:00_to_Sun_23:59_UTC+7-FBBC04?style=flat-square)](#)
</div>

---

## สารบัญ

- [กลไกการทำงานหลักและฟีเจอร์ปัจจุบัน](#กลไกการทำงานหลักและฟีเจอร์ปัจจุบัน)
- [Tech Stack และไลบรารีหลัก](#tech-stack-และไลบรารีหลัก)
- [สถาปัตยกรรม Component และหน้าที่การใช้งาน](#สถาปัตยกรรม-component-และหน้าที่การใช้งาน)
  - [1. UI Library และระบบเสริม (`@m3e/react`, Ding, SSGOI, Skullet)](#1-ui-library-และระบบเสริม-m3ereact-ding-ssgoi-skullet)
  - [2. Shell, Light/Dark Theme, Navigation และระบบกลาง](#2-shell-lightdark-theme-navigation-และระบบกลาง)
  - [3. Landing, Onboarding และ Public Pages](#3-landing-onboarding-และ-public-pages)
  - [4. Buzz Hub, Daily Habits และส่งภารกิจ](#4-buzz-hub-daily-habits-และส่งภารกิจ)
  - [5. Community, 3-Tier Leaderboards, Owner Updater, Inbox, Profile, Tree & Feedback](#5-community-3-tier-leaderboards-owner-updater-inbox-profile-tree--feedback)
  - [6. Shared Components, ข้อมูลอ้างอิง และ Helper Modules](#6-shared-components-ข้อมูลอ้างอิง-และ-helper-modules)
- [Routes, API Endpoints และสถาปัตยกรรมฝั่ง Server](#routes-api-endpoints-และสถาปัตยกรรมฝั่ง-server)
- [โครงสร้างโฟลเดอร์](#โครงสร้างโฟลเดอร์)
- [การติดตั้งและใช้งานในเครื่อง (Local Setup)](#การติดตั้งและใช้งานในเครื่อง-local-setup)

---

## กลไกการทำงานหลักและฟีเจอร์ปัจจุบัน

1. **ระบบตั๋วรายสัปดาห์ 3-for-1 + Backlog Vault (รีเซ็ตทุกวันจันทร์ 00:00 น. ตามเวลา `Asia/Bangkok`)**
   - **Current Week Tickets:** Ticket #1 ปลดล็อกฟรี (`0 Buzz`), Ticket #2 ที่ `3 Buzz`, Ticket #3 ที่ `6 Buzz`
   - **Backlog Vault (Weeks ย้อนหลัง):** ส่งคลิปภารกิจสัปดาห์ก่อนได้สูงสุด `3 คลิป/สัปดาห์` (Ticket #1 ฟรี, #2 ที่ `2 Buzz`, #3 ที่ `4 Buzz`) โดยผู้ช่วยดูคลิปย้อนหลังจะได้รับ **1.5x Retro Bonus (`+15 Buzz More`)**
2. **Dual-Currency Tokenomics & 4-Wave Feed (`Buzz`, `Honey`, `Buzz More`)**
   - **Unlimited Daily Buzz + 25s Watch Gate:** ปลดล็อกเพดานรายวัน (ควบคุมคุณภาพผ่าน Page Visibility 25 วินาที + คอมเมนต์ Kudos และบทลงโทษ **3x Fake Buzz Penalty `-30 pts`**)
   - **Creator-Verified Honey:** เจ้าของคลิปแจก `Best Feedback (+3 Honey)` สูงสุด 1 รางวัล และ `Helpful Tip (+1 Honey)` สูงสุด 2 รางวัลต่อคลิป ภายใต้กฎกันฮั้ว 4 ชั้น (Queue-only, 1-on-1 weekly lock, 30% intra-university cap, fixed budget) และเผา `5 Honey` แลก **15-Minute Spotlight** ได้โดยไม่ลดอันดับ
   - **4-Wave Progression & Waterfall Queue:** จัดคิวแบบ `Wave 1 (0–4)` → `Wave 2 (5–14)` → `Wave 3 (15–29)` → `Wave 4 Hall of Buzz (30+)` พร้อม Rescue Bounty (`+5 pts` สำหรับคลิป `0–2 Buzz`)
3. **3-Tier Leaderboards + Owner Leaderboard Updater**
   - **Tier 1 (Live Weekly Arena):** โพเดียมชิงแชมป์มหาวิทยาลัย (พร้อม #1 University Priority Buff) + ตารางอันดับมหาวิทยาลัย + Top 10 Weekly Boss
   - **Tier 2 (Weekly Hall of Fame):** ทำเนียบแชมป์รายสัปดาห์ที่ล็อกถาวร
   - **Tier 3 (Season Grand Ranking):** คะแนนสะสมระดับมหาวิทยาลัยตลอดซีซัน
   - **Owner Leaderboard Updater (`OwnerLeaderboardModal`):** เจ้าของระบบสามารถปรับคะแนนมหาวิทยาลัยและรายบุคคลได้ทั้งแบบ **Set Exact** / **+/- Delta** / **Bulk Paste (CSV/Google Sheets)**, เปลี่ยน **Campaign Week**, กด **Finalize Week**, แก้ไข/ลบ Hall of Fame และกด **Revert** คืนค่าอัตโนมัติได้ทันที
4. **Daily Habits, Gamification & Viral Loops**
   - Daily Check-in Streak, Daily Quests, Honey Gacha, Pending Gift Vault, Achievements & Animated Avatar Frames, Community Buzz Tree (`/tree`), Rival Alert Strip, Squad Referral, IG Story Flex Card Generator, Shadow Boost (`/claim/[slug]`), Public Ambassador Portfolio (`/u/[gsa_id]`), และ Bug Bounty Feedback (`/feedback`)
5. **ยืนยันตัวตนจากรายชื่อ GSA อย่างเป็นทางการ + ฐานข้อมูลมหาลัยไทย 192 แห่ง**
   - ตรวจสอบรหัส `GSATHBxxxx` เทียบกับรายชื่อทางการ 590 คน (`GSATHB2001`–`GSATHB2590`) จาก `googlestudentambassador.info/th/listGSA` พร้อมฐานข้อมูลสถาบันอุดมศึกษาไทย 192 แห่ง
6. **Light & Dark Mode ครบทุกหน้า (12/12 Routes) + รองรับ 2 ภาษา (TH/EN)**
   - รองรับ `System` / `Light` / `Dark` ตามมาตรฐาน Modern Web (`<meta name="color-scheme" content="light dark">`, สคริปต์กัน FOUC, `light-dark()`, ซิงก์ข้ามแท็บ, ซิงก์ `<M3eTheme>`, `DingToaster`, และ `SkulletProvider`) พร้อมปุ่มสลับธีมครบทุกหน้าและตัวเลือก 3 สถานะในหน้า `/profile`

---

## Tech Stack และไลบรารีหลัก

| หมวดหมู่ | แพ็กเกจ | เวอร์ชัน | หน้าที่ในโปรเจกต์ |
| :--- | :--- | :--- | :--- |
| Framework | `next` | `16.4.6` | App Router, Server Components, Server Actions, Route Handlers, Proxy Middleware และ Turbopack |
| UI Runtime | `react` / `react-dom` | `19.3.1` | ไลบรารีหลักสำหรับสร้าง UI แบบ Client/Server |
| Language | `typescript` | `5.8.3` | ตรวจสอบ Type Safety ทั้งโปรเจกต์ |
| Styling | `tailwindcss` / `@tailwindcss/postcss` | `4.3.5` | Utility-first CSS, `@custom-variant dark` และ Light/Dark Design Tokens ใน `globals.css` |
| Backend & Auth | `@supabase/supabase-js` / `@supabase/ssr` | `2.119.2` / `0.12.7` | PostgreSQL, RLS, Atomic RPCs, Service-Role Admin Client, Cookie Session และ Google Sign-In |
| Design System | `@m3e/react` / `@m3e/web` / `lit` / `@lit/react` | `2.13.8` / `3.3.3` / `1.0.8` | คอมโพเนนต์ Material 3 Expressive รองรับทั้ง Light & Dark scheme |
| Notifications | `@yusufceng1z/ding-react` | `0.0.9` | Toast notification บน Top Layer (ซิงก์ Light/Dark theme) |
| Page Transitions | `@ssgoi/react` | `7.5.1` | แอนิเมชันเปลี่ยนหน้า (`slide`, `drill`, `fade`) |
| Skeleton Loading | `skullet` (`skullet/react`) | `0.0.3` | Skeleton loading วัดขนาดจาก DOM จริง ลด CLS (รองรับ Light/Dark mode) |
| Icons | `lucide-react` | `1.84.0` | ชุดไอคอนเวกเตอร์หลักใน Shell, การ์ด, Modal และฟอร์ม |

---

## สถาปัตยกรรม Component และหน้าที่การใช้งาน

### 1. UI Library และระบบเสริม (`@m3e/react`, Ding, SSGOI, Skullet)

| คอมโพเนนต์ | แหล่งที่มา | ถูกนำไปใช้ที่ไฟล์ | หน้าที่หลัก |
| :--- | :--- | :--- | :--- |
| `M3eTheme` | `@m3e/react/theme` | `BuzzThemeProvider.tsx` | ครอบธีม Material 3 Expressive สีหลัก `#1A73E8`, `scheme={resolvedTheme}` (`light`/`dark`), motion `expressive` |
| `M3eAppBar`, `M3eNavRail`, `M3eNavItem` | `@m3e/react/app-bar`, `nav-rail`, `nav-bar` | `AppShellClient.tsx` | แถบหัวเรื่องมือถือและเมนูนำทางหลัก Desktop (`Hub`, `Community`, `Inbox`, `Tree`, `Feedback`, `Profile`) |
| `M3eCard`, `M3eList`, `M3eListItem`, `M3eHeading`, `M3eDivider` | `@m3e/react/*` | `BuzzHubClient.tsx`, `CommunityClient.tsx`, `InboxClient.tsx`, `ProfileClient.tsx`, `ClipQueueCard.tsx` | การ์ดคลิป โพเดียม ตารางอันดับ รายการ Kudos และโปรไฟล์ |
| `M3eButton`, `M3eButtonGroup`, `M3eIconButton` | `@m3e/react/*` | `BuzzHubClient.tsx`, `ClipQueueCard.tsx`, `KudosDrawer.tsx`, `SubmitMissionSheet.tsx`, `ProfileClient.tsx` | ปุ่ม Action, ตัวเลือกภารกิจ, ปุ่มยืนยัน Buzz และปุ่มปิด Modal |
| `M3eDialog`, `M3eBottomSheet`, `M3eFormField`, `M3eTextareaAutosize` | `@m3e/react/*` | `SubmitMissionSheet.tsx`, `KudosDrawer.tsx`, `ProfileClient.tsx` | หน้าต่างส่งคลิป ลิ้นชักเขียน Kudos และฟอร์มโปรไฟล์ |
| `M3eTabs`, `M3eTab`, `M3eTabPanel`, `M3eSearchBar`, `M3eFilterChipSet`, `M3eFilterChip`, `M3eAssistChip` | `@m3e/react/*` | `CommunityClient.tsx`, `InboxClient.tsx`, `KudosDrawer.tsx` | แท็บ 3-Tier Leaderboards + Directory, ช่องค้นหา, ชิปกรอง และชิป Kudos ด่วน |
| `M3eLinearProgressIndicator`, `M3eLoadingIndicator` | `@m3e/react/*` | `ClipQueueCard.tsx`, `TicketStatusBar.tsx`, `ProfileClient.tsx`, `BuzzHubClient.tsx` | แถบความคืบหน้า Buzz Meter / ตั๋ว และตัวโหลด |
| `Toaster`, `toast` | `@yusufceng1z/ding-react` | `DingToaster.tsx` และ Client Pages/Modals | แจ้งเตือนแบบลอยบน Top Layer ซิงก์ภาษาและ Light/Dark theme |
| `Ssgoi`, `SsgoiLayoutBoundary` | `@ssgoi/react` | `SsgoiProvider.tsx`, `AppShellClient.tsx` | View Transition ระหว่างหน้า |
| `SkulletProvider`, `Skeleton` | `skullet/react` | `SkulletSkeletons.tsx` | โครงโหลดแบบ Shimmer ซิงก์ Light/Dark mode |

> **หมายเหตุ SSR:** คอมโพเนนต์ `@m3e/web` ลงทะเบียน Custom Elements ในเบราว์เซอร์ จึงแยกโหลดผ่าน Wrapper `*Loader.tsx` ที่ใช้ `next/dynamic(..., { ssr: false })`

---

### 2. Shell, Light/Dark Theme, Navigation และระบบกลาง

| Component | ไฟล์ | หน้าที่ |
| :--- | :--- | :--- |
| `ThemeProvider` / `ThemeToggleCompact` / `ThemeModeSegmented` | `src/components/shell/ThemeContext.tsx` | จัดการ Light/Dark/System theme (`<meta name="color-scheme">`, `localStorage`, `matchMedia`, cross-tab `storage`), ปุ่มสลับด่วน 2 สถานะ และตัวเลือก 3 สถานะในหน้า Profile |
| `BuzzThemeProvider` | `src/components/shell/BuzzThemeProvider.tsx` | เชื่อม `<M3eTheme scheme={resolvedTheme}>` เข้ากับ `ThemeContext` |
| `AppShellLoader` / `AppShellClient` / `AppShellContext` | `src/components/shell/AppShell*.tsx` | โครงหลักหลังล็อกอิน: Collapsible Sidebar, Mobile AppBar + Bottom Nav, Gift Box, Daily Check-in, Honey Gacha trigger, Theme & Locale switchers, และ Global State Context |
| `DingToaster` / `SnackbarContext` | `src/components/shell/DingToaster.tsx`, `SnackbarContext.tsx` | Toast บน Popover Top Layer ซิงก์ภาษาและธีม |
| `SsgoiProvider` | `src/components/shell/SsgoiProvider.tsx` | Page Transition Adapter สำหรับ Next.js 16 App Router |
| `LocaleContext` / `LocaleSwitcher` | `src/components/i18n/LocaleContext.tsx` | สลับภาษา `th` / `en` พร้อมบันทึก Cookie `gsa_buzz_locale` และ `localStorage` |

---

### 3. Landing, Onboarding และ Public Pages

| Component / Page | ไฟล์ | หน้าที่ |
| :--- | :--- | :--- |
| `LandingLoader` / `LandingClient` | `src/components/landing/Landing*.tsx` | หน้าเข้าสู่ระบบพร้อม Google Identity Services (GIS) Nonce Sign-In, OAuth fallback, สถิติ Weekly Pulse, ปุ่มสลับภาษาและธีม |
| `OnboardingModal` | `src/components/onboarding/OnboardingModal.tsx` | Wizard 4 ขั้นตอนเมื่อ `profile.gsa_id` ยังว่าง (ยืนยันรหัส GSA ID จากรายชื่อ 590 คน, ชื่อเล่น, มหาวิทยาลัย 192 แห่ง, Social Links) |
| `PublicPortfolioClient` | `src/components/portfolio/PublicPortfolioClient.tsx` | หน้าพอร์ตโฟลิโอสาธารณะ `/u/[gsa_id]` แสดงคลิป, คะแนน, ป้ายรางวัล, ปุ่มแชร์ IG Story และปุ่มสลับธีม |
| `ClaimShadowClient` | `src/components/claim/ClaimShadowClient.tsx` | หน้ากดรับสิทธิ์คลิปที่เพื่อนส่งช่วยดันไว้ล่วงหน้า (`/claim/[slug]`) |
| Guide / Privacy / Terms | `src/app/guide/page.tsx`, `privacy/page.tsx`, `terms/page.tsx` | คู่มือ 15 วินาที, นโยบายความเป็นส่วนตัว, และข้อตกลงการใช้งาน (รองรับ Light/Dark Mode พร้อมปุ่มสลับธีม) |

---

### 4. Buzz Hub, Daily Habits และส่งภารกิจ

| Component | ไฟล์ | หน้าที่ |
| :--- | :--- | :--- |
| `BuzzHubLoader` / `BuzzHubClient` | `src/components/hub/BuzzHub*.tsx` | แดชบอร์ดหลัก: Buzzer Hive Bar, Daily Quests, Ticket Bar, Waterfall 3-Card Queue, Wave Feed, Spotlight, My Clips และ Kudos ล่าสุด |
| `BuzzerHiveBar` | `src/components/hub/BuzzerHiveBar.tsx` | แถบความคืบหน้าเป้าหมายรวม 11 สัปดาห์ของรุ่น (`500` → `10,000` Buzzes) |
| `TicketStatusBar` | `src/components/hub/TicketStatusBar.tsx` | นับถอยหลังวันจันทร์หน้า (UTC+7) และสถานะตั๋ว 3 ใบ + Backlog Vault |
| `ClipQueueCard` / `ClipSocial` | `src/components/hub/ClipQueueCard.tsx`, `ClipSocial.tsx` | การ์ดคลิปพร้อม Embed Player, ตัวจับเวลา 25 วิ (Page Visibility API), Reaction และคอมเมนต์สาธารณะ |
| `KudosDrawer` | `src/components/hub/KudosDrawer.tsx` | Bottom Sheet ส่งข้อความ Kudos และชิปข้อความด่วน |
| `FirstTimeGuideModal` | `src/components/hub/FirstTimeGuideModal.tsx` | คู่มือเริ่มต้นใช้งานสำหรับสมาชิกใหม่ |
| `SubmitMissionSheet` / `ShadowBoostTabForm` | `src/components/submit/*` | ส่งคลิป Current Week / Backlog Vault (สูงสุด 4 ลิงก์/ภารกิจ) และแท็บ Shadow Boost ส่งคลิปช่วยเพื่อนที่ยังไม่เข้าเว็บ |
| `DailyQuestsBar` / `HoneyGachaModal` / `PendingGiftBoxModal` | `src/components/habits/*` | ภารกิจรายวัน, กาชารังผึ้งลุ้นแต้ม/กรอบอวาตาร์, และกล่องของขวัญรอรับ |

---

### 5. Community, 3-Tier Leaderboards, Owner Updater, Inbox, Profile, Tree & Feedback

| Component | ไฟล์ | หน้าที่ |
| :--- | :--- | :--- |
| `CommunityLoader` / `CommunityClient` | `src/components/community/Community*.tsx` | หน้าคอมมูนิตี้ 4 แท็บ: Live Weekly Arena (โพเดียมมหาลัย + Top 10 Boss), Weekly Hall of Fame, Season Grand Ranking, และ Ambassador Directory + ป้ายเวลาอัปเดตล่าสุด |
| `OwnerLeaderboardModal` | `src/components/community/OwnerLeaderboardModal.tsx` | หน้าต่างจัดการตารางคะแนนสำหรับเจ้าของ (4 แท็บ: มหาลัย [Single + Bulk Paste CSV/Sheets], รายบุคคล, Campaign Week & Hall of Fame Finalize/Edit/Delete, รายการ Overrides พร้อม Revert) |
| `InboxLoader` / `InboxClient` | `src/components/inbox/Inbox*.tsx` | กล่องข้อความ Kudos พร้อมปุ่มมอบรางวัล `Best Feedback (+3 Honey)` / `Helpful Tip (+1 Honey)` และแจ้งรายงาน Fake Buzz |
| `ProfileLoader` / `ProfileClient` | `src/components/profile/Profile*.tsx` | หน้าโปรไฟล์: สถิติ, **การ์ดตั้งค่า Light/Dark Mode (3 สถานะ)**, กรอบอวาตาร์ (`AvatarFramePicker`), ป้ายความสำเร็จ (`AchievementsShowcase`), แกลเลอรีวิดีโอ (`ProfileVideoGallery`), และแก้ไขข้อมูล |
| `BuzzTreePageClient` / `CommunityBuzzTree` | `src/components/tree/BuzzTreePageClient.tsx`, `src/components/shared/CommunityBuzzTree.tsx` | ต้นไม้พลังคอมมูนิตี้ที่เติบโตตามยอด Buzz รวมของรุ่น |
| `FeedbackClient` | `src/components/feedback/FeedbackClient.tsx` | หน้าแจ้งบัคและเสนอไอเดีย (Bug Bounty) พร้อมติดตามสถานะรางวัล |

---

### 6. Shared Components, ข้อมูลอ้างอิง และ Helper Modules

| Module | ไฟล์ | หน้าที่ |
| :--- | :--- | :--- |
| Shared UI | `src/components/shared/*` | `SkulletSkeletons`, `UniversityCombobox`, `SocialLinksEditor`, `UserAvatar`, `RivalAlertStrip`, `SquadReferralButton`, `StoryFlexModal`, `CommunityBuzzTree` |
| Icons | `src/components/icons/*` | `PlatformIcons.tsx` (TikTok, IG, YT, FB, X, LinkedIn, Honey/Buzz icons), `BeeIcons.tsx` |
| Scoring & Leaderboards | `src/lib/scoring.ts`, `src/lib/leaderboards.ts` | เครื่องมือคำนวณคะแนนกลาง (Unified Scoring), Dynamic Campaign Week, 3-Tier Leaderboards และ Owner Overrides CRUD |
| Core Buzz & Meta | `src/lib/buzz.ts`, `src/lib/gsa-meta.ts`, `src/lib/local-backup.ts`, `src/lib/public-users.ts` | กติกาตั๋ว, เวลา Bangkok UTC+7, Page Visibility timing, Cross-device `_gsa_meta`, Local habit/quest state และ Public user resolver |
| Roster & Universities | `src/lib/gsa-roster*.ts`, `src/data/official-gsa-roster.ts`, `src/lib/universities.ts` | รายชื่อ GSA Batch 2 ทางการ 590 คน และสถาบันอุดมศึกษาไทย 192 แห่ง |
| Gamification & Media | `src/lib/achievements.ts`, `avatar-frames.ts`, `shadow-codec.ts`, `story-card-canvas.ts`, `video-embed.ts`, `social.ts` | ความสำเร็จ, กรอบอวาตาร์, Shadow Boost codec, ตัววาดการ์ด IG Story Canvas, และตัวแยก Embed วิดีโอ |
| Supabase Clients | `src/lib/supabase/client.ts`, `server.ts`, `proxy.ts`, `admin.ts` | Browser/Server/Proxy clients (รองรับ `PUBLISHABLE_KEY` และ `ANON_KEY` fallback) + Service-Role Admin client & `isAuthorizedAdmin` (`ADMIN_GSA_IDS`, `ADMIN_EMAILS`, `ADMIN_API_SECRET`) |

---

## Routes, API Endpoints และสถาปัตยกรรมฝั่ง Server

### Page Routes (12 เส้นทาง — รองรับ Light & Dark Mode ครบทุกหน้า)
- **Public Routes:** `/`, `/guide`, `/privacy`, `/terms`, `/u/[gsa_id]`, `/claim/[slug]`
- **Authenticated Routes (`src/app/(app)/*`):** `/hub`, `/community`, `/inbox`, `/profile`, `/tree`, `/feedback`
- **Auth Callback & Proxy:** `/auth/callback` (`src/app/auth/callback/route.ts`), `src/proxy.ts` + `src/lib/supabase/proxy.ts`

### API Route Handlers (12 Endpoints ใน `src/app/api/*`)
| Endpoint | หน้าที่ |
| :--- | :--- |
| `/api/admin/leaderboard` | `GET`/`POST` (Owner only): อ่าน/เพิ่ม/Bulk-upsert/ลบ/รีเซ็ต `leaderboard_overrides` และอัปเดต `campaign_config.current_campaign_week` |
| `/api/admin/hall-of-fame` | `POST` (Owner only): `upsert`, `finalize`, และ `delete` แชมป์ใน `weekly_hall_of_fame` |
| `/api/leaderboards` | `GET`: ดึง 3-Tier Leaderboards ปัจจุบัน |
| `/api/buzz` | ยืนยันการส่ง Buzz และคำนวณแต้ม |
| `/api/queue` | ดึงคิวคลิปแบบ Waterfall Queue |
| `/api/missions` | ส่งและดึงรายการคลิปภารกิจ |
| `/api/honey/award` | มอบรางวัล Honey หรือรายงาน Fake Buzz |
| `/api/points/sync` | ซิงก์คะแนนโบนัสและกรอบอวาตาร์ข้ามเครื่อง (`user_bonus_points` + `_gsa_meta`) |
| `/api/clip-feed` | ดึงฟีดคลิปแบ่งตาม Wave 1–4 |
| `/api/resolve-embed` | แปลงลิงก์ TikTok / Reels / Shorts เป็น Embed URL |
| `/api/shadow-boost` | สร้าง/ดึงข้อมูล Shadow Boost clips |
| `/api/avatar-proxy` | Proxy รูปโปรไฟล์เพื่อเลี่ยง CORS ตอนวาด IG Story Canvas |

### Supabase Migrations (10 ไฟล์ ใน `supabase/migrations/`)
1. `20261130000001_init_gsa_buzz.sql` — ตาราง `users`, `clips`, `supports`, `weekly_stats`, RLS และ RPC พื้นฐาน
2. `20261130000002_multilink_social_clips.sql` — รองรับ `social_links` และ `video_links` (`jsonb`) หลายแพลตฟอร์ม
3. `20261130000003_fix_users_upsert_grants.sql` — ปรับสิทธิ์ upsert ตาราง `users`
4. `20261130000004_ecosystem_tokenomics.sql` — ระบบ Honey, Anti-Collusion 4 ชั้น, Spotlight 15 นาที และ 4-Wave Feed
5. `20261130000005_waterfall_backlog_leaderboards.sql` — `campaign_config`, Waterfall Queue, Backlog Vault (1.5x Retro) และ `weekly_hall_of_fame`
6. `20261130000006_campaign11_buzzer_achievements_feedback.sql` — Campaign 11 สัปดาห์, Buzzer Hive milestones, Achievements และ Bug Bounty Feedback
7. `20261201000001_user_bonus_points.sql` — ตาราง `user_bonus_points` และ RPC `add_bonus_points` ซิงก์แต้มโบนัสข้ามเครื่อง
8. `20261201000002_clip_reactions.sql` — ระบบรีแอ็กชันบนคลิป
9. `20261201000003_unlimited_buzz_and_public_comments.sql` — ปลดล็อก Unlimited Daily Buzz และคอมเมนต์สาธารณะบนคลิป
10. `20261201000004_owner_leaderboard_overrides.sql` — ตาราง `leaderboard_overrides` สำหรับระบบอัปเดตตารางคะแนนของเจ้าของ

---

## โครงสร้างโฟลเดอร์

```text
gsa-buzz-thailand/
├── docs/COMPONENT_MAP.md          # เอกสารอ้างอิง M3E Component, Light/Dark Mode & Modern Web Guidelines
├── scripts/
│   ├── auto-migrate.mjs           # รัน pending 20261201*.sql อัตโนมัติตอน build เมื่อมี Postgres URL
│   ├── seed-hall-of-fame.mjs      # สคริปต์ backfill แชมป์ W1–W6
│   └── sync-gsa-roster.mjs        # สคริปต์ดึงรายชื่อ GSA ID 590 คนจาก listGSA
├── supabase/migrations/           # SQL Migrations ทั้ง 10 ไฟล์ (ตาราง, RLS, RPC)
├── src/
│   ├── app/
│   │   ├── (app)/                 # หน้าที่ต้องเข้าสู่ระบบ (hub, community, inbox, profile, tree, feedback)
│   │   ├── api/                   # 12 API Route Handlers (รวม /api/admin/leaderboard & hall-of-fame)
│   │   ├── auth/callback/         # OAuth callback
│   │   ├── claim/[slug]/          # หน้ากดรับสิทธิ์ Shadow Boost
│   │   ├── u/[gsa_id]/            # หน้า Public Ambassador Portfolio
│   │   ├── guide/, privacy/, terms/
│   │   ├── actions.ts             # Next.js Server Actions
│   │   ├── globals.css            # Light/Dark Tokens, @custom-variant dark, Top Layer & Keyframes
│   │   ├── layout.tsx             # Root layout (Fonts, FOUC-safe ThemeProvider, Locale, Ssgoi, Ding, Skullet)
│   │   └── page.tsx               # Landing server page
│   ├── components/                # claim, community, feedback, habits, hub, i18n, icons, inbox, landing, onboarding, portfolio, profile, shared, shell, submit, tree
│   ├── data/official-gsa-roster.ts
│   ├── lib/                       # supabase/*, scoring, leaderboards, buzz, local-backup, gsa-meta, public-users, universities, achievements, avatar-frames, shadow-codec, story-card-canvas, video-embed, social, i18n*
│   ├── types/buzz.ts
│   └── proxy.ts                   # Next.js 16 Proxy entry point
├── .env.example
├── ecosystem.md
├── PRD.md
├── package.json
└── tsconfig.json
```

---

## การติดตั้งและใช้งานในเครื่อง (Local Setup)

### 1. ติดตั้ง Dependencies

```bash
npm install
```

### 2. ตั้งค่า Environment Variables

คัดลอก `.env.example` เป็น `.env.local` แล้วกรอกค่าจาก Supabase และ Google OAuth Client:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com

# Optional server-only admin settings สำหรับ Owner Leaderboard Updater & Hall of Fame
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
ADMIN_API_SECRET=replace-with-strong-random-secret
ADMIN_GSA_IDS=GSATHB2134
ADMIN_EMAILS=owner@example.com
```

> หมายเหตุ: โค้ดรองรับ `NEXT_PUBLIC_SUPABASE_ANON_KEY` เป็น fallback ของ `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ด้วย

### 3. อัปเดตฐานข้อมูล Supabase

รันไฟล์ SQL ทั้ง 10 ไฟล์ใน `supabase/migrations/` เรียงตามลำดับใน Supabase SQL Editor หรือผ่าน Supabase CLI (`supabase db push`) — นอกจากนี้คำสั่ง `npm run build` จะรัน `scripts/auto-migrate.mjs` ให้อัตโนมัติสำหรับไฟล์ `20261201*.sql` หากตั้งค่า `POSTGRES_URL` / `DATABASE_URL` ไว้

### 4. รันเซิร์ฟเวอร์พัฒนาและ Build

```bash
# รัน Development server (http://localhost:3000)
npm run dev

# ตรวจสอบ TypeScript
./node_modules/.bin/tsc --noEmit

# Build สำหรับ Production
npm run build
```

### 5. สคริปต์เสริม

```bash
# อัปเดตรายชื่อ GSA Batch 2 จากต้นทาง
node scripts/sync-gsa-roster.mjs

# ทดสอบ backfill Hall of Fame แบบ dry-run
node scripts/seed-hall-of-fame.mjs --dry-run
```
