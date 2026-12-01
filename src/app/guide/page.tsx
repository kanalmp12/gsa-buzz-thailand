import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bug,
  CheckCircle2,
  ChevronDown,
  Cookie,
  Crown,
  Flame,
  Heart,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { getServerLocale } from "@/lib/i18n-server";
import { ThemeToggleCompact } from "@/components/shell/ThemeContext";

export const metadata: Metadata = {
  title: "15-Second Playbook & Policies — GSA Buzz",
  description:
    "Quick 3-step GSA Buzz playbook for Batch 2 ambassadors plus collapsible Terms, Privacy & Cookie policies.",
};

export default async function GuideAndPoliciesPage() {
  const locale = await getServerLocale();
  const isTh = locale === "th";

  return (
    <div className="min-h-dvh bg-[#F8FAFC] px-4 py-8 text-[#0F172A] md:px-8 md:py-12">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        {/* Top Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/hub"
            className="taste-btn thai-safe inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            <ArrowLeft className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            <span>{isTh ? "กลับไปป้อน Buzz" : "Back to Buzz Hub"}</span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggleCompact />
            <Link
              href="/feedback"
              className="taste-btn thai-safe inline-flex items-center gap-2 rounded-full border border-[#FBBC04] bg-[#FEF7E0] px-4 py-2 text-xs font-bold text-[#451A03] hover:bg-[#FDE68A]"
            >
              <Bug className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>
                {isTh ? "แจ้งบัค / เสนอไอเดีย (+15 แต้ม)" : "Bug Bounty (+15 Pts)"}
              </span>
            </Link>
          </div>
        </div>

        {/* Creative, Natural Hero: What is GSA Buzz? */}
        <header className="relative overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white p-6 md:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF7E0] px-3 py-1 text-xs font-bold text-[#9A4A00] ring-1 ring-[#FBBC04]/50">
              <Zap className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
              <span>
                {isTh ? "คู่มือฉบับไว · GSA Buzz 🐝" : "Quick Playbook · GSA Buzz 🐝"}
              </span>
            </span>
          </div>

          <h1 className="thai-safe mt-3 text-2xl font-extrabold tracking-tight text-[#0F172A] md:text-3xl">
            {isTh
              ? "GSA Buzz 🐝 คืออะไร?"
              : "What Is GSA Buzz 🐝?"}
          </h1>

          <p className="thai-safe mt-2.5 max-w-2xl text-sm leading-relaxed text-[#475569] md:text-base">
            {isTh
              ? "คลับรวมตัวสายคอนเทนต์ของชาว GSA Thailand Batch 2 — พื้นที่ให้เพื่อนต่างมหาลัยทั่วประเทศเข้ามาส่องไอเดียคลิปเด็ด แลกฟีดแบ็กและกำลังใจกันแบบเรียลๆ สะสมแต้มพาสถาบันขึ้นบัลลังก์ #1 ปลดล็อกกรอบแรร์ และช่วยกันเลี้ยงต้นไม้ Buzz Tree ประจำรุ่นให้เติบโตไปด้วยกัน 🐝✨"
              : "The Campus Creator Arena for GSA Thailand Batch 2 — discover creative clips from ambassadors nationwide, exchange genuine feedback, carry your university to the #1 Throne, unlock collector frames, and grow our cohort's Buzz Tree together 🐝✨"}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link
              href="/hub"
              className="taste-btn thai-safe inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
            >
              <span>{isTh ? "ไปส่องคลิปเพื่อนเลย" : "Explore Peer Clips"}</span>
              <ArrowRight className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
            </Link>
            <Link
              href="/community"
              className="taste-btn thai-safe inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              <Trophy className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
              <span>{isTh ? "ดูบัลลังก์มหาลัย" : "View Campus Throne"}</span>
            </Link>
          </div>
        </header>

        {/* Ultra-Scannable 3-Step Playbook */}
        <section
          aria-label={isTh ? "กติกา 3 ข้อสั้นๆ" : "3 Quick Steps"}
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          {/* Step 1 */}
          <article className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#1A73E8]">
                  <Heart className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                </span>
                <span className="tabular-nums rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-bold text-[#174EA6]">
                  01 · ส่องไอเดีย & แลก Kudos
                </span>
              </div>
              <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                {isTh
                  ? "ชมคลิปเพื่อน 25 วิ + ฝากคอมเมนต์จริง"
                  : "Watch 25s + Share Real Feedback"}
              </h2>
              <p className="thai-safe text-xs leading-relaxed text-[#475569]">
                {isTh
                  ? "เปิดดูผลงานเพื่อนร่วมรุ่นใน TikTok / IG / Shorts ให้ครบ 25 วิ ฝากคอมเมนต์หรือกำลังใจจริงในแอป แล้วกลับมากดส่ง Buzz เพื่อรับแต้มเข้ามหาลัยและปลดล็อกตั๋วลงคลิปของคุณ"
                  : "Watch a peer's clip in TikTok, Reels, or Shorts for 25s, leave genuine feedback in the app, then verify Buzz to earn Campus Points & unlock mission tickets."}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] px-3 py-2 text-[11px] font-semibold text-[#475569]">
              {isTh
                ? "✨ คอมเมนต์จริงใจ มีลุ้นรับ Honey จากเจ้าของคลิป (งดเม้นต์ทิพย์ หากโดนแจ้งหัก -30 แต้ม)"
                : "✨ Thoughtful comments earn Honey tips (fake logs incur a -30 pt penalty)"}
            </div>
          </article>

          {/* Step 2 */}
          <article className="flex flex-col justify-between gap-4 rounded-2xl border border-[#FBBC04]/60 bg-[#FFFBEB] p-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBBC04] text-[#451A03]">
                  <Target className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                </span>
                <span className="tabular-nums rounded-full bg-[#FBBC04]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#9A4A00]">
                  02 · โฟกัสแต้มพิเศษ
                </span>
              </div>
              <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                {isTh ? "เก็บแต้มไวจากป้าย x2 และ Buzz Pin" : "Catch 2x Clips & Buzz Pin"}
              </h2>
              <p className="thai-safe text-xs leading-relaxed text-[#78350F]">
                {isTh
                  ? "คลิปเพื่อนใหม่ที่เพิ่งเปิดตัว (ป้าย x2) หรือคลิปที่ติด Buzz Pin ช่องเด่นด้านบน จะมีแต้มพิเศษให้เก็บไวกว่าปกติ ยิ่งเข้าไปทักทายเพื่อนไว ยิ่งพาสถาบันแซงโค้งเร็วขึ้น!"
                  : "Freshly launched clips (2x tag) and featured Buzz Pin clips award extra bonus points. Jumping in early helps your campus climb faster!"}
              </p>
            </div>
            <div className="rounded-xl bg-white/85 px-3 py-2 text-[11px] font-semibold text-[#9A4A00]">
              {isTh
                ? "⚡ Buzz Pin +13 ถึง +20 · ป้าย x2 สูงสุด +20 · ส่งคลิป +15"
                : "⚡ Buzz Pin +13 to +20 · 2x Fresh up to +20 · Submit +15"}
            </div>
          </article>

          {/* Step 3 */}
          <article className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F172A] text-[#FBBC04]">
                  <Crown className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                </span>
                <span className="tabular-nums rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-bold text-[#137333]">
                  03 · ชิงบัลลังก์ & ต้นไม้รุ่น
                </span>
              </div>
              <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                {isTh
                  ? "พามหาลัยครอง #1 & รดน้ำ Buzz Tree"
                  : "Lead Campus #1 & Grow Buzz Tree"}
              </h2>
              <p className="thai-safe text-xs leading-relaxed text-[#475569]">
                {isTh
                  ? "ทุกแต้มที่ทำได้ช่วยดันสถาบันขึ้นบัลลังก์ Top 3 (อันดับ #1 รับสิทธิ์ +Priority คลิปแนะนำพิเศษยกมหาลัย) แถมแปลงเป็นปุ๋ยไปกดรดน้ำต้นไม้ Buzz Tree ให้รุ่นเราโตไปด้วยกัน!"
                  : "Every point powers your campus toward the Top 3 Throne (#1 unlocks +Priority Showcase for every campus peer) and fuels fertilizer for our cohort Buzz Tree!"}
              </p>
            </div>
            <div className="rounded-xl bg-[#E6F4EA] px-3 py-2 text-[11px] font-semibold text-[#137333]">
              {isTh
                ? "🍯 สะสมครบ 5 Honey นำไปปัก Buzz Pin โปรโมตคลิปตัวเองขึ้นช่องเด่นได้"
                : "🍯 Collect 5 Honey to feature your clip in the top Buzz Pin slot"}
            </div>
          </article>
        </section>

        {/* Compact Quick Tips */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex flex-col gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
            <Sparkles className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            <span className="thai-safe text-xs font-bold text-[#0F172A]">
              {isTh ? "Honey หายังไง?" : "How to Earn Honey?"}
            </span>
            <span className="thai-safe text-[11px] text-[#64748B]">
              {isTh ? "ฝากฟีดแบ็กโดนใจ เจ้าของคลิปจะกดมอบ Honey ให้ในกล่อง Kudos" : "Leave thoughtful feedback — creators tip Honey in Kudos Inbox"}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
            <Megaphone className="h-4 w-4 text-[#1A73E8]" aria-hidden="true" />
            <span className="thai-safe text-xs font-bold text-[#0F172A]">
              {isTh ? "ชวนเพื่อนร่วมสถาบัน" : "Invite Campus Friends"}
            </span>
            <span className="thai-safe text-[11px] text-[#64748B]">
              {isTh ? "ส่งลิงก์ชวนเพื่อนม.เดียวกัน รับ +30 แต้ม & ปลดล็อกกรอบแรร์" : "Share your invite link for +30 pts & the Recruiter frame"}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
            <Trophy className="h-4 w-4 text-[#188038]" aria-hidden="true" />
            <span className="thai-safe text-xs font-bold text-[#0F172A]">
              {isTh ? "22 เหรียญ & กรอบแรร์" : "22 Badges & Rare Frames"}
            </span>
            <span className="thai-safe text-[11px] text-[#64748B]">
              {isTh ? "กดรูปดินสอข้างรูปโปรไฟล์ แต่งกรอบและเลือกตราโชว์บน Top 3" : "Tap the pencil on your avatar to customize frames & Top 3 badges"}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
            <Flame className="h-4 w-4 text-[#EA4335]" aria-hidden="true" />
            <span className="thai-safe text-xs font-bold text-[#0F172A]">
              {isTh ? "ส่งกำลังใจ & เช็กอิน" : "Daily Cheers & Streaks"}
            </span>
            <span className="thai-safe text-[11px] text-[#64748B]">
              {isTh ? "ส่งกำลังใจให้เพื่อนในทำเนียบ + เก็บไฟต่อเนื่อง รับแต้มและปุ๋ยต้นไม้ทุกวัน" : "Cheer peers in the directory + keep your daily streak for Tree power"}
            </span>
          </div>
        </section>

        {/* Collapsible Policies Accordion */}
        <section
          aria-label={isTh ? "นโยบายระบบ" : "Policies"}
          className="flex flex-col gap-2.5"
        >
          <h2 className="thai-safe px-1 text-xs font-bold uppercase tracking-wider text-[#64748B]">
            {isTh ? "นโยบายการใช้งาน & ความเป็นส่วนตัว" : "Policies & Fair Play"}
          </h2>

          <details className="group rounded-2xl border border-[#E2E8F0] bg-white px-5 py-3.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-[#0F172A]">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#1A73E8]" aria-hidden="true" />
                <span className="thai-safe">
                  {isTh ? "นโยบายการใช้งานและกฎความยุติธรรม (Fair Play)" : "Terms of Usage & Fair Play"}
                </span>
              </span>
              <ChevronDown className="h-4 w-4 text-[#64748B] transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="thai-safe mt-3 space-y-1.5 border-t border-[#F1F5F9] pt-3 text-xs leading-relaxed text-[#475569]">
              <li>• {isTh ? "สงวนสิทธิ์สำหรับสมาชิก Google Student Ambassador Thailand Batch 2 (รหัส GSATHBxxxx)" : "Exclusively for verified GSA Thailand Batch 2 ambassadors (GSATHBxxxx)."}</li>
              <li>• {isTh ? "ตัวจับเวลา 25 วินาทีทำงานผ่าน Page Visibility API (นับเฉพาะเวลาที่เปิดแอปวิดีโอจริง)" : "The 25-second timer uses the Page Visibility API and pauses immediately if you switch back early."}</li>
              <li>• {isTh ? "หากส่ง Buzz โดยไม่ได้คอมเมนต์ในแอปจริง เจ้าของคลิปสามารถกดแจ้งและหักแต้มมหาลัย -30 pts (บทลงโทษ 3x)" : "Fake Buzzes without real comments can be flagged by the creator for a -30 pts (3x) university penalty."}</li>
            </ul>
          </details>

          <details className="group rounded-2xl border border-[#E2E8F0] bg-white px-5 py-3.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-[#0F172A]">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#188038]" aria-hidden="true" />
                <span className="thai-safe">
                  {isTh ? "นโยบายความเป็นส่วนตัว (Privacy Policy)" : "Privacy Policy"}
                </span>
              </span>
              <ChevronDown className="h-4 w-4 text-[#64748B] transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="thai-safe mt-3 space-y-1.5 border-t border-[#F1F5F9] pt-3 text-xs leading-relaxed text-[#475569]">
              <li>• {isTh ? "จัดเก็บเฉพาะข้อมูลโปรไฟล์ที่จำเป็น: รหัส GSATHB, ชื่อเล่น, มหาวิทยาลัย, ลิงก์คลิป และข้อความ Kudos" : "Stores only essential profile info: GSA ID, nickname, university, clip URLs, and Kudos logs."}</li>
              <li>• {isTh ? "อีเมลบัญชี Google ถูกปกป้องด้วย Row Level Security (RLS) และไม่เปิดเผยในหน้าสาธารณะ" : "Your Google email is protected by Row Level Security (RLS) and never shown publicly."}</li>
              <li>• {isTh ? "ไม่มีการขายหรือส่งต่อข้อมูลให้บุคคลภายนอก และสามารถขอลบข้อมูลได้ตลอดเวลา" : "Zero third-party data sharing; account deletion is available upon request."}</li>
            </ul>
          </details>

          <details className="group rounded-2xl border border-[#E2E8F0] bg-white px-5 py-3.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-[#0F172A]">
              <span className="inline-flex items-center gap-2">
                <Cookie className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                <span className="thai-safe">
                  {isTh ? "นโยบายคุกกี้ (Strictly Necessary Cookies)" : "Cookie Policy"}
                </span>
              </span>
              <ChevronDown className="h-4 w-4 text-[#64748B] transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="thai-safe mt-3 space-y-1.5 border-t border-[#F1F5F9] pt-3 text-xs leading-relaxed text-[#475569]">
              <li>• {isTh ? "ใช้เฉพาะคุกกี้ยืนยันตัวตน Supabase Auth และการตั้งค่าภาษา/หน้าจอ ไม่มีคุกกี้โฆษณาหรือตัวติดตามข้ามเว็บ" : "Uses only Supabase Auth session cookies and UI preferences; zero ad or cross-site tracking cookies."}</li>
            </ul>
          </details>
        </section>

        {/* Bottom CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0F172A] p-5 text-white">
          <p className="thai-safe text-sm font-semibold">
            {isTh
              ? "พร้อมป้อนอาหารอัลกอริทึมแล้วใช่ไหม? ไปลุยกันเลย!"
              : "Ready to feed the algorithm and climb the podium?"}
          </p>
          <Link
            href="/hub"
            className="taste-btn thai-safe inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#FBBC04] px-5 text-xs font-bold text-[#451A03] hover:bg-[#FDE047]"
          >
            <span>{isTh ? "ไปหน้า Buzz Hub" : "Go to Buzz Hub"}</span>
            <ArrowRight className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
