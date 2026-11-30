<div align="center">
  <a href="https://postimg.cc/QH919fbt">
    <img src="https://i.postimg.cc/jdvX19nz/E7B70853-9768-4966-998D-4D27C6E40465.png" alt="GSA Buzz Logo" width="160" />
  </a>

  # 🐝 GSA Buzz — #TeamGoogle Batch 2 Ecosystem
  **รวมพลัง 500 ชาว Google Student Ambassador Thailand ป้อนสัญญาณคุณภาพ ดันฟีดไปด้วยกัน**

  [![Status](https://img.shields.io/badge/Status-MVP_Development-FBBC04?style=flat-square&logo=google&logoColor=white)](#)
  [![Target](https://img.shields.io/badge/Community-GSATH_Batch_2_(500_Members)-1A73E8?style=flat-square)](#)
  [![Cycle](https://img.shields.io/badge/Mission_Cycle-Mon_00:00_to_Sun_23:59-34A853?style=flat-square)](#)
</div>

---

## สารบัญ

- [กลไกการทำงานหลักของโปรเจกต์](#กลไกการทำงานหลักของโปรเจกต์)
- [Tech Stack และไลบรารีหลัก](#tech-stack-และไลบรารีหลัก)
- [สถาปัตยกรรม Component และหน้าที่การใช้งาน](#สถาปัตยกรรม-component-และหน้าที่การใช้งาน)
  - [1. UI Library และระบบเสริม (`@m3e/react`, Ding, SSGOI, Skullet)](#1-ui-library-และระบบเสริม-m3ereact-ding-ssgoi-skullet)
  - [2. Shell, Theme, Navigation และระบบกลาง](#2-shell-theme-navigation-และระบบกลาง)
  - [3. Landing และ Onboarding (TikTok-style Flow)](#3-landing-และ-onboarding-tiktok-style-flow)
  - [4. Buzz Hub (คิว 3-Card, จับเวลา 25 วิ, ส่งภารกิจ)](#4-buzz-hub-คิว-3-card-จับเวลา-25-วิ-ส่งภารกิจ)
  - [5. Community, Inbox และ Profile](#5-community-inbox-และ-profile)
  - [6. Shared Components, ข้อมูลอ้างอิง และ Helper Modules](#6-shared-components-ข้อมูลอ้างอิง-และ-helper-modules)
- [Routes และสถาปัตยกรรมฝั่ง Server](#routes-และสถาปัตยกรรมฝั่ง-server)
- [โครงสร้างโฟลเดอร์](#โครงสร้างโฟลเดอร์)
- [การติดตั้งและใช้งานในเครื่อง (Local Setup)](#การติดตั้งและใช้งานในเครื่อง-local-setup)

---

## กลไกการทำงานหลักของโปรเจกต์

1. **ระบบตั๋วรายสัปดาห์ 3-for-1 (รีเซ็ตทุกวันจันทร์ 00:00 น. ตามเวลา Asia/Bangkok)**
   - **Ticket #1:** ปลดล็อกให้ฟรีทุกสัปดาห์
   - **Ticket #2:** ปลดล็อกเมื่อช่วยดูและส่ง Buzz ให้เพื่อนครบ **3 คลิป**
   - **Ticket #3:** ปลดล็อกเมื่อช่วยดูและส่ง Buzz ให้เพื่อนครบ **6 คลิป**
2. **ตัวจับเวลา 25 วินาที (25-Second Watch Gate)**
   - ก่อนกดยืนยัน Buzz ผู้ใช้ต้องกดเปิดดูคลิปของเพื่อนก่อนและรอครบ 25 วินาที เพื่อรักษาคุณภาพการรับชม (retention) ก่อนพิมพ์หรือเลือกชิปข้อความ Kudos ส่งให้เจ้าของคลิป
3. **คิวจัดเรียงแบบยุติธรรม (3-Card Fair Queue & Soft Cap)**
   - ระบบเลือกคลิปที่ยังมียอด Buzz น้อยกว่า Soft Cap (5 Buzz) และโพสต์มานานกว่าขึ้นมาก่อนเป็นลำดับแรก เพื่อไม่ให้คลิปของใครถูกกลบ
4. **การยืนยันตัวตนจากรายชื่อ GSA อย่างเป็นทางการ**
   - ตรวจสอบรหัส `GSATHBxxxx` ทั้งฝั่ง Client และ Server Action เทียบกับรายชื่อ GSA Batch 2 อย่างเป็นทางการจาก `https://www.googlestudentambassador.info/th/listGSA` (590 รายชื่อ `GSATHB2001` ถึง `GSATHB2590`) พร้อมป้องกันการใช้รหัสซ้ำข้ามบัญชีด้วย Unique Constraint บน PostgreSQL
5. **ฐานข้อมูลสถาบันอุดมศึกษาไทย 192 แห่ง**
   - รองรับการค้นหาทั้งชื่อเต็มภาษาไทย, ชื่อภาษาอังกฤษ, ชื่อย่อภาษาไทย/อังกฤษ และคำค้นสะกดต่าง ของสถาบันอุดมศึกษาที่เปิดดำเนินการทั้ง 192 แห่ง (รัฐในกำกับ, ของรัฐ, วิทยาลัยชุมชน, ราชภัฏ, ราชมงคล, เอกชน และนอกสังกัด)
6. **รองรับ 2 ภาษา (TH/EN) และ Multi-Platform Links**
   - สลับภาษาไทย/อังกฤษได้ทั้งแอปโดยค่าเริ่มต้นเป็นภาษาไทย รองรับการแนบลิงก์วิดีโอหลายแพลตฟอร์มต่อ 1 ภารกิจ และช่องทางโซเชียลสูงสุด 6 แพลตฟอร์มต่อโปรไฟล์

---

## Tech Stack และไลบรารีหลัก

| หมวดหมู่ | แพ็กเกจ | เวอร์ชัน | หน้าที่ในโปรเจกต์ |
| :--- | :--- | :--- | :--- |
| Framework | `next` | `16.4.6` | App Router, Server Components, Server Actions, Proxy Middleware และ Turbopack |
| UI Runtime | `react` / `react-dom` | `19.3.1` | ไลบรารีหลักสำหรับสร้าง UI แบบ Client/Server |
| Language | `typescript` | `5.8.3` | ตรวจสอบ Type Safety ทั้งโปรเจกต์ |
| Styling | `tailwindcss` / `@tailwindcss/postcss` | `4.3.5` | Utility-first CSS และ Design Tokens ใน `globals.css` |
| Backend & Auth | `@supabase/supabase-js` / `@supabase/ssr` | `2.119.2` / `0.12.7` | PostgreSQL, RLS, RPC Functions, Cookie Session และ Google Sign-In |
| Design System | `@m3e/react` / `@m3e/web` / `lit` / `@lit/react` | `2.13.8` / `3.3.3` / `1.0.8` | คอมโพเนนต์ Material 3 Expressive สำหรับหน้าหลักของแอป |
| Notifications | `@yusufceng1z/ding-react` | `0.0.9` | Toast notification บน Top Layer สำหรับสถานะโหลด สำเร็จ และข้อผิดพลาด |
| Page Transitions | `@ssgoi/react` | `7.5.1` | แอนิเมชันเปลี่ยนหน้า (`slide`, `drill`, `fade`) |
| Skeleton Loading | `skullet` (`skullet/react`) | `0.0.3` | Skeleton loading ที่วัดขนาดจาก DOM จริง ลด Layout Shift |
| Icons | `lucide-react` | `1.84.0` | ชุดไอคอนเวกเตอร์หลักใน Shell, การ์ด และฟอร์ม |

---

## สถาปัตยกรรม Component และหน้าที่การใช้งาน

### 1. UI Library และระบบเสริม (`@m3e/react`, Ding, SSGOI, Skullet)

ตารางด้านล่างสรุปคอมโพเนนต์จากแพ็กเกจภายนอกที่โปรเจกต์เรียกใช้งานจริงและวัตถุประสงค์ของแต่ละตัว:

| คอมโพเนนต์ | แหล่งที่มา | ถูกนำไปใช้ที่ไฟล์ | ใช้เพื่อวัตถุประสงค์ใด |
| :--- | :--- | :--- | :--- |
| `M3eTheme` | `@m3e/react/theme` | `BuzzThemeProvider.tsx` | ครอบธีม Material 3 Expressive โทนสว่าง สีหลัก `#1A73E8` และโหมด motion แบบ `expressive` |
| `M3eAppBar` | `@m3e/react/app-bar` | `AppShellClient.tsx` | แถบหัวเรื่องด้านบนสำหรับหน้าจอมือถือ พร้อมพฤติกรรมยกระดับเมื่อเลื่อนหน้าจอ |
| `M3eNavRail`, `M3eNavItem` | `@m3e/react/nav-rail`, `@m3e/react/nav-bar` | `AppShellClient.tsx` | เมนูนำทางหลักด้านซ้ายบนหน้าจอ Desktop/Tablet (`Buzz Hub`, `Community`, `Inbox`, `Profile`) |
| `M3eCard` | `@m3e/react/card` | `ClipQueueCard.tsx`, `BuzzHubClient.tsx`, `CommunityClient.tsx`, `InboxClient.tsx`, `ProfileClient.tsx` | การ์ดแสดงคลิปในคิว การ์ดโพเดียม Ranking การ์ดสถิติและ Kudos |
| `M3eButton`, `M3eButtonGroup`, `M3eIconButton` | `@m3e/react/button`, `@m3e/react/button-group`, `@m3e/react/icon-button` | `BuzzHubClient.tsx`, `ClipQueueCard.tsx`, `KudosDrawer.tsx`, `SubmitMissionSheet.tsx`, `ProfileClient.tsx` | ปุ่มส่งข้อมูล ปุ่มเลือกสลับภารกิจ #1/#2/#3 ปุ่มปิด Modal และปุ่มยืนยัน Buzz |
| `M3eDialog`, `M3eBottomSheet` | `@m3e/react/dialog`, `@m3e/react/bottom-sheet` | `SubmitMissionSheet.tsx`, `KudosDrawer.tsx` | หน้าต่างส่งลิงก์ภารกิจ (Bottom Sheet บนมือถือ, Dialog บน Desktop) และลิ้นชักเขียน Kudos |
| `M3eFormField`, `M3eTextareaAutosize` | `@m3e/react/form-field`, `@m3e/react/textarea-autosize` | `KudosDrawer.tsx`, `ProfileClient.tsx` | ช่องกรอกชื่อเล่นในหน้าโปรไฟล์ และช่องข้อความ Kudos ที่ขยายความสูงอัตโนมัติ |
| `M3eSearchBar` | `@m3e/react/search` | `CommunityClient.tsx` | ช่องค้นหาแอมบาสเดอร์ด้วยชื่อเล่น รหัส GSA ID มหาวิทยาลัย หรือ Handle |
| `M3eTabs`, `M3eTab`, `M3eTabPanel` | `@m3e/react/tabs` | `CommunityClient.tsx` | สลับแท็บระหว่างตารางจัดอันดับรายสัปดาห์ (Weekly Leaderboard) และทำเนียบแอมบาสเดอร์ |
| `M3eChipSet`, `M3eAssistChip`, `M3eFilterChipSet`, `M3eFilterChip` | `@m3e/react/chips` | `KudosDrawer.tsx`, `CommunityClient.tsx`, `InboxClient.tsx` | ชิปข้อความ Kudos ด่วนใน Drawer และชิปกรองตามมหาวิทยาลัยหรือหมายเลขภารกิจ |
| `M3eAvatar` | `@m3e/react/avatar` | `BuzzHubClient.tsx`, `ClipQueueCard.tsx`, `CommunityClient.tsx`, `InboxClient.tsx`, `ProfileClient.tsx` | รูปโปรไฟล์หรืออักษรย่อของแอมบาสเดอร์ในคิว ทำเนียบ และกล่องข้อความ |
| `M3eHeading`, `M3eDivider`, `M3eList`, `M3eListItem` | `@m3e/react/heading`, `@m3e/react/divider`, `@m3e/react/list` | `CommunityClient.tsx`, `InboxClient.tsx`, `ProfileClient.tsx`, `KudosDrawer.tsx`, `SubmitMissionSheet.tsx` | หัวเรื่อง รายการอันดับแบบ List และเส้นคั่นเนื้อหา |
| `M3eLinearProgressIndicator`, `M3eLoadingIndicator` | `@m3e/react/progress-indicator`, `@m3e/react/loading-indicator` | `ClipQueueCard.tsx`, `TicketStatusBar.tsx`, `ProfileClient.tsx`, `BuzzHubClient.tsx` | แถบความคืบหน้ายอด Buzz/ตั๋วรายสัปดาห์ และตัวหมุนโหลดคิวรอบใหม่ |
| `Toaster`, `toast` | `@yusufceng1z/ding-react` | `DingToaster.tsx`, `LandingClient.tsx`, `OnboardingModal.tsx`, `BuzzHubClient.tsx`, `KudosDrawer.tsx`, `SubmitMissionSheet.tsx`, `ProfileClient.tsx` | แจ้งเตือนแบบลอย (`toast.loading`, `toast.promise`, `toast.success`, `toast.warning`, `toast.error`) |
| `Ssgoi`, `SsgoiLayoutBoundary` | `@ssgoi/react` | `SsgoiProvider.tsx`, `AppShellClient.tsx` | จัดการ View Transition (`slide` ระหว่างแท็บหลัก, `drill` หน้า Privacy/Terms, `fade` เส้นทางอื่น) |
| `SkulletProvider`, `Skeleton`, `SkeletonBox` | `skullet/react` | `SkulletSkeletons.tsx`, `LandingClient.tsx` | แสดงโครงหน้าโหลดแบบ Shimmer ขณะโหลด Client Bundle (`ssr: false`) และคิวคลิป |

หมายเหตุ: คอมโพเนนต์ `@m3e/web` และ `@m3e/react` ลงทะเบียน Custom Elements (`HTMLElement`) ในเบราว์เซอร์ จึงถูกแยกโหลดผ่าน Wrapper `*Loader.tsx` ที่ใช้ `next/dynamic(..., { ssr: false })` เพื่อไม่ให้เกิดปัญหาฝั่ง SSR

---

### 2. Shell, Theme, Navigation และระบบกลาง

| Component | ไฟล์ | หน้าที่ |
| :--- | :--- | :--- |
| `AppShellLoader` | `src/components/shell/AppShellLoader.tsx` | โหลด `AppShellClient` เฉพาะฝั่ง Client พร้อม `AppShellSkullet` เป็น fallback |
| `AppShellClient` | `src/components/shell/AppShellClient.tsx` | โครงหลักหลังเข้าสู่ระบบ: Sidebar 248px บน Desktop, AppBar + Bottom Nav 5 ช่องบนมือถือ, ปุ่ม `+ ส่งลิงก์ภารกิจ`, ตัวเปิด `OnboardingModal` และ `SubmitMissionSheet` |
| `AppShellContext` | `src/components/shell/AppShellContext.tsx` | Context สำหรับแบ่งปัน state ของโปรไฟล์, คลิปของฉัน, จำนวนการช่วยเพื่อน, Ticket Summary และจำนวน Kudos ไปยังทุกหน้าย่อย |
| `BuzzThemeProvider` | `src/components/shell/BuzzThemeProvider.tsx` | กำหนดค่า `M3eTheme` สีหลัก `#1A73E8` โทน Studio Paper Light |
| `DingToaster` | `src/components/shell/DingToaster.tsx` | ตั้งค่า Ding `Toaster` ตำแหน่ง `top-center` และซิงก์สถานะ Popover Top Layer (`showPopover()`) เพื่อให้อยู่เหนือ Modal และ Bottom Sheet เสมอ |
| `SnackbarContext` | `src/components/shell/SnackbarContext.tsx` | ตัวกลางเรียกแสดงข้อความแจ้งเตือนผ่าน `toast` และติดตามการเปิด Modal ด้วย `useModalPresence` |
| `SsgoiProvider` | `src/components/shell/SsgoiProvider.tsx` | ตั้งค่า `Ssgoi` Adapter ให้เข้ากับ `usePathname()` และ `useSelectedLayoutSegments()` ของ Next.js 16 App Router |
| `LocaleContext` / `LocaleSwitcher` | `src/components/i18n/LocaleContext.tsx` | จัดการภาษา `th` / `en` พร้อมบันทึก Cookie `gsa_buzz_locale` และ `localStorage` |

---

### 3. Landing และ Onboarding (TikTok-style Flow)

| Component | ไฟล์ | หน้าที่ |
| :--- | :--- | :--- |
| `LandingLoader` | `src/components/landing/LandingLoader.tsx` | โหลด `LandingClient` แบบ `ssr: false` คู่กับ `LandingPageSkullet` |
| `LandingClient` | `src/components/landing/LandingClient.tsx` | หน้าเข้าสู่ระบบดีไซน์แนวตั้งแบบ TikTok (`#F5F5F5`, กรอบ `440px` บน Desktop): ปุ่มสลับ Sign up / Log in ด้านล่าง, Google Identity Services (GIS) Nonce Sign-In (`signInWithIdToken`) เพื่อไม่แสดงโดเมน Supabase บนหน้า Google Consent, ปุ่มสำรอง OAuth Redirect และแผ่น Bottom Sheet แสดงสถิติ Weekly Pulse พร้อมกติกาคอมมูนิตี้ |
| `OnboardingModal` | `src/components/onboarding/OnboardingModal.tsx` | Wizard เต็มจอ 4 ขั้นตอนเมื่อ `profile.gsa_id` ยังว่าง: (1) ยืนยันรหัส GSA ID พร้อมตรวจรายชื่อทางการ 590 คนแบบเรียลไทม์, (2) ตั้งชื่อเล่นพร้อมตัวนับอักษร, (3) ค้นหา/เลือกมหาวิทยาลัยจาก 192 สถาบัน, (4) เพิ่ม Social Links หลายแพลตฟอร์ม (มีปุ่ม Skip) |

---

### 4. Buzz Hub (คิว 3-Card, จับเวลา 25 วิ, ส่งภารกิจ)

| Component | ไฟล์ | หน้าที่ |
| :--- | :--- | :--- |
| `BuzzHubLoader` | `src/components/hub/BuzzHubLoader.tsx` | โหลด `BuzzHubClient` แบบ `ssr: false` คู่กับ `HubPageSkullet` |
| `BuzzHubClient` | `src/components/hub/BuzzHubClient.tsx` | หน้าแดชบอร์ดหลัก: แถบสถานะตั๋ว, คิวช่วยดันคลิป 3 ใบ, ปุ่มสลับชุด/รีเซ็ตคลิปที่ข้าม, สถานะคลิปภารกิจของฉัน (Mission #1-#3) และรายการ Kudos ล่าสุด |
| `TicketStatusBar` | `src/components/hub/TicketStatusBar.tsx` | แสดงสัปดาห์ปัจจุบัน เวลานับถอยหลังถึงวันจันทร์หน้า (BKK) และสถานะตั๋วทั้ง 3 ใบ (`ใช้แล้ว`, `พร้อมใช้`, `ล็อกอยู่`) |
| `ClipQueueCard` | `src/components/hub/ClipQueueCard.tsx` | การ์ดคลิป 1 ใบในคิว: แสดงข้อมูลเจ้าของคลิป, ปุ่มสลับดูหลายแพลตฟอร์ม (TikTok/IG/YT), Progress Bar ยอด Buzz, นับถอยหลัง 25 วินาทีหลังเปิดลิงก์ และปลดล็อกปุ่มยืนยัน Buzz |
| `KudosDrawer` | `src/components/hub/KudosDrawer.tsx` | Bottom Sheet ส่งกำลังใจหลังดูครบ 25 วินาที มีชิป Kudos ด่วนและส่งผลลัพธ์ผ่าน `confirmBuzzAction` |
| `SubmitMissionSheet` | `src/components/submit/SubmitMissionSheet.tsx` | Modal / Bottom Sheet สำหรับเลือกสล็อตภารกิจที่ปลดล็อกแล้วและเพิ่มลิงก์วิดีโอได้สูงสุด 4 แพลตฟอร์มในภารกิจเดียว |

---

### 5. Community, Inbox และ Profile

| Component | ไฟล์ | หน้าที่ |
| :--- | :--- | :--- |
| `CommunityLoader` / `CommunityClient` | `src/components/community/CommunityLoader.tsx`, `CommunityClient.tsx` | หน้าคอมมูนิตี้: ตารางอันดับรายสัปดาห์ (Top 3 Podium + อันดับถัดไป + ตำแหน่งของตัวเอง) และทำเนียบแอมบาสเดอร์ที่ค้นหาและกรองตามมหาวิทยาลัยได้ |
| `InboxLoader` / `InboxClient` | `src/components/inbox/InboxLoader.tsx`, `InboxClient.tsx` | หน้ากล่องข้อความ Kudos: แสดงข้อความกำลังใจทั้งหมดที่ได้รับพร้อมตัวกรองตามภารกิจ (All / #1 / #2 / #3) |
| `ProfileLoader` / `ProfileClient` | `src/components/profile/ProfileLoader.tsx`, `ProfileClient.tsx` | หน้าโปรไฟล์ส่วนตัว: สรุปสถิติรวม/รายสัปดาห์ สถานะภารกิจรายสัปดาห์ แบบฟอร์มแก้ไขชื่อเล่น มหาวิทยาลัย โซเชียลลิงก์ และปุ่ม Sign out |

---

### 6. Shared Components, ข้อมูลอ้างอิง และ Helper Modules

| Component / Module | ไฟล์ | หน้าที่ |
| :--- | :--- | :--- |
| `SkulletSkeletons` | `src/components/shared/SkulletSkeletons.tsx` | ชุด Skeleton (`BuzzSkulletProvider`, `LandingPageSkullet`, `AppShellSkullet`, `HubPageSkullet`, `QueueCardsSkullet`, `CommunityPageSkullet`, `InboxPageSkullet`, `ProfilePageSkullet`) |
| `UniversityCombobox` | `src/components/shared/UniversityCombobox.tsx` | ช่องค้นหาและเลือกมหาวิทยาลัยแบบ Combobox ในหน้า Profile รองรับคีย์บอร์ด (ArrowUp/Down/Enter/Escape) และ IME |
| `SocialLinksEditor` | `src/components/shared/SocialLinksEditor.tsx` | ตัวจัดการเพิ่ม/ลบ Social Profile สูงสุด 6 แพลตฟอร์ม พร้อมตรวจจับแพลตฟอร์มอัตโนมัติจาก URL |
| `PlatformIcons` | `src/components/icons/PlatformIcons.tsx` | ไอคอน SVG แยกตามแพลตฟอร์ม (`TikTok`, `Instagram`, `YouTube`, `Facebook`, `X`, `LinkedIn`, `Link`) และแถวแสดงลิงก์โซเชียล |
| `buzz.ts` | `src/lib/buzz.ts` | Regex ตรวจ GSA ID, การคำนวณสัปดาห์ ISO และ countdown เขตเวลา Asia/Bangkok, คำนวณ Ticket Summary และชิป Kudos ด่วน |
| `gsa-roster.ts` / `gsa-roster-server.ts` | `src/lib/gsa-roster.ts`, `src/lib/gsa-roster-server.ts` | ตัวค้นหาและตรวจสอบรหัสจากรายชื่อ 590 คน (`src/data/official-gsa-roster.ts`) พร้อมระบบดึงข้อมูลสดสำรองฝั่งเซิร์ฟเวอร์ |
| `universities.ts` | `src/lib/universities.ts` | ฐานข้อมูลสถาบันอุดมศึกษา 192 แห่ง พร้อมฟังก์ชัน `findUniversityEntry`, `filterUniversities`, `formatUniversityCompact`, `formatUniversityDisplay` |
| `social.ts` | `src/lib/social.ts` | ตรวจจับ/ทำความสะอาด URL และ `@handle` ของทุกแพลตฟอร์ม |
| `i18n.ts` / `i18n-server.ts` | `src/lib/i18n.ts`, `src/lib/i18n-server.ts` | พจนานุกรมข้อความ `th` / `en` และการเลือกภาษาเริ่มต้นฝั่ง Server จาก Cookie และ `Accept-Language` |

---

## Routes และสถาปัตยกรรมฝั่ง Server

- **Public Routes:**
  - `/` (`src/app/page.tsx`): หน้า Landing สำหรับผู้ที่ยังไม่ล็อกอิน (หากล็อกอินแล้ว Redirect ไป `/hub`) พร้อมดึงสถิติรวมผ่าน RPC `get_landing_stats`
  - `/auth/callback` (`src/app/auth/callback/route.ts`): แลก Authorization Code เป็น Session หลังล็อกอินแบบ OAuth Redirect
  - `/privacy`, `/terms`: นโยบายความเป็นส่วนตัวและข้อตกลงการใช้งาน
- **Authenticated Routes (`src/app/(app)/*`):**
  - `layout.tsx` ตรวจ Session และโหลดโปรไฟล์ คลิปของตัวเอง ยอดการช่วยเพื่อน และ Kudos ที่ได้รับส่งต่อให้ `AppShellLoader`
  - `/hub`, `/community`, `/inbox`, `/profile`
- **Auth Session Proxy (`src/proxy.ts` + `src/lib/supabase/proxy.ts`):** รีเฟรช Supabase Auth Cookie และ Redirect เส้นทางตามสถานะล็อกอินใน Next.js 16
- **Server Actions (`src/app/actions.ts`):** `completeOnboardingAction`, `updateProfileAction`, `submitMissionClipAction`, `confirmBuzzAction`, `fetchQueueBatchAction`, `signOutAction`
- **Supabase Migrations (`supabase/migrations/`):**
  - `20261130000001_init_gsa_buzz.sql`: ตาราง `users`, `clips`, `supports`, RLS Policies และ RPC Functions (`get_landing_stats`, `get_buzz_queue`, `submit_buzz_support`, `get_weekly_leaderboard`)
  - `20261130000002_multilink_social_clips.sql`: ขยายคอลัมน์ `social_links` และ `video_links` (`jsonb`) สำหรับลิงก์หลายแพลตฟอร์ม

---

## โครงสร้างโฟลเดอร์

```text
GSA Buzz/
├── docs/COMPONENT_MAP.md          # เอกสารอ้างอิง M3E Component และ Modern Web Guidelines
├── scripts/sync-gsa-roster.mjs    # สคริปต์ดึงรายชื่อ GSA ID 590 คนจาก listGSA
├── supabase/migrations/           # สคริปต์สร้างตาราง, RLS และ RPC บน Supabase
├── src/
│   ├── app/
│   │   ├── (app)/                 # หน้าที่ต้องเข้าสู่ระบบ (hub, community, inbox, profile)
│   │   ├── auth/callback/         # OAuth callback route handler
│   │   ├── privacy/ & terms/      # เอกสาร Privacy Policy & Terms
│   │   ├── actions.ts             # Next.js Server Actions
│   │   ├── globals.css            # Tokens, Typography, Top Layer & Keyframes
│   │   ├── layout.tsx             # Root layout (Fonts, Locale, Ssgoi, Ding, Skullet)
│   │   └── page.tsx               # Landing server page
│   ├── components/
│   │   ├── community/
│   │   ├── hub/
│   │   ├── i18n/
│   │   ├── icons/
│   │   ├── inbox/
│   │   ├── landing/
│   │   ├── onboarding/
│   │   ├── profile/
│   │   ├── shared/
│   │   ├── shell/
│   │   └── submit/
│   ├── data/
│   │   └── official-gsa-roster.ts # Snapshot รายชื่อ GSA Batch 2 อย่างเป็นทางการ
│   ├── lib/
│   │   ├── supabase/              # Browser, Server และ Proxy Supabase clients
│   │   ├── buzz.ts
│   │   ├── gsa-roster.ts
│   │   ├── gsa-roster-server.ts
│   │   ├── i18n.ts / i18n-server.ts
│   │   ├── social.ts
│   │   └── universities.ts        # รายชื่อสถาบันอุดมศึกษาไทย 192 แห่ง
│   ├── types/buzz.ts              # Shared TypeScript interfaces
│   └── proxy.ts                   # Next.js 16 Proxy entry point
├── .env.example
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
```

### 3. อัปเดตฐานข้อมูล Supabase

รันไฟล์ SQL ทั้ง 2 ไฟล์ใน `supabase/migrations/` เรียงตามลำดับใน Supabase SQL Editor หรือผ่าน Supabase CLI (`supabase db push`)

### 4. รันเซิร์ฟเวอร์พัฒนาและ Build

```bash
# รัน Development server (http://localhost:3000)
npm run dev

# ตรวจสอบ TypeScript
npx tsc --noEmit

# Build สำหรับ Production
npm run build
```

### 5. อัปเดตรายชื่อ GSA Batch 2 (เมื่อต้นทางมีการเปลี่ยนแปลง)

```bash
node scripts/sync-gsa-roster.mjs
```
