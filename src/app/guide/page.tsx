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

        {/* Playful, Punchy Hero: What is GSA Buzz? */}
        <header className="relative overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white p-6 md:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF7E0] px-3 py-1 text-xs font-bold text-[#9A4A00] ring-1 ring-[#FBBC04]/50">
              <Zap className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
              <span>
                {isTh ? "อ่าน 10 วิ เข้าใจเลย · GSA Buzz 🐝" : "10-Second Playbook · GSA Buzz 🐝"}
              </span>
            </span>
          </div>

          <h1 className="thai-safe mt-3 text-2xl font-extrabold tracking-tight text-[#0F172A] md:text-3xl">
            {isTh
              ? "GSA Buzz 🐝 คืออะไร?"
              : "Wait… What Even Is GSA Buzz 🐝?"}
          </h1>

          <p className="thai-safe mt-2.5 max-w-2xl text-sm leading-relaxed text-[#475569] md:text-base">
            {isTh
              ? "สนามประลองปั่นแต้มของชาว GSA Thailand Batch 2 — ฉากหน้าคือศึกทวงบัลลังก์มหาลัย แย่ง Top 3 ปาดหน้าเพื่อนกันแบบไม่มีใครยอมใคร ส่วนเบื้องหลังทำไมยิ่งปั่นแล้วคลิปทุกคนยิ่งพุ่ง... ลองกดส่องคลิปเพื่อนสัก 1 คลิป เดี๋ยวก็อ๋อเอง 😉"
              : "The underground score arena for GSA Thailand Batch 2 — on the surface it's an all-out campus turf war for the #1 Throne & Top 3 bragging rights. Why does everyone's clip blow up along the way? Watch 1 clip and you'll get it immediately 😉"}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link
              href="/hub"
              className="taste-btn thai-safe inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
            >
              <span>{isTh ? "ไปลองปั่นสักคลิปเลย" : "Jump In & Try 1 Clip"}</span>
              <ArrowRight className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
            </Link>
            <Link
              href="/community"
              className="taste-btn thai-safe inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              <Trophy className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
              <span>{isTh ? "แอบส่องตารางอันดับ" : "Peek at the Throne"}</span>
            </Link>
          </div>
        </header>

        {/* Ultra-Scannable 3-Step Playbook */}
        <section
          aria-label={isTh ? "กติกา 3 ข้อสั้นๆ" : "3 Quick Moves"}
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
                  01 · กดปั่น
                </span>
              </div>
              <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                {isTh
                  ? "ส่อง 25 วิ + เม้นต์จริง = แต้มเข้า"
                  : "Watch 25s + Real Comment = Points"}
              </h2>
              <p className="thai-safe text-xs leading-relaxed text-[#475569]">
                {isTh
                  ? "กดเปิดคลิปเพื่อนใน TikTok / IG / Shorts ดูให้ครบ 25 วิ กดใจ + เม้นต์จริง แล้วกลับมากดส่ง Buzz แต้มพุ่งเข้ากระเป๋า + ปลดล็อกตั๋วลงคลิปตัวเอง!"
                  : "Open a clip in the real app, watch 25s, drop a genuine like & comment, then verify Buzz to score points & unlock your own mission tickets."}
              </p>
            </div>
            <div className="rounded-xl bg-[#FCE8E6] px-3 py-2 text-[11px] font-semibold text-[#A50E0E]">
              {isTh
                ? "⚠️ อย่าแอบเนียนไม่เม้นต์นะ โดนกดแจ้งหัก -30 แต้มทันที!"
                : "⚠️ No fake comments — getting flagged costs -30 pts!"}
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
                  02 · ล่าแต้มล้น
                </span>
              </div>
              <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                {isTh ? "เจอ Buzz Pin / ป้าย x2 = รีบคว้า!" : "Spot Buzz Pin / 2x Tag = Grab Fast!"}
              </h2>
              <p className="thai-safe text-xs leading-relaxed text-[#78350F]">
                {isTh
                  ? "คลิปที่ติด Buzz Pin (จ่าย Honey ปักหมุด) หรือคลิปใหม่ป้าย x2 แจกแต้มล้นสูงสุด +20 แต้ม! ใครกดไวได้แต้มเยอะกว่า ใครช้าโดนเพื่อนปาดหน้าไปก่อนนะ"
                  : "Buzz Pin clips & fresh 2x Bounty clips pay up to +20 overflow points. Early birds scoop the biggest bonus before slots run out."}
              </p>
            </div>
            <div className="rounded-xl bg-white/85 px-3 py-2 text-[11px] font-semibold text-[#9A4A00]">
              {isTh
                ? "🔥 Buzz Pin +20/+15/+13 · ลงคลิป +15 · ปกติ +10"
                : "🔥 Buzz Pin +20/+15/+13 · Submit +15 · Standard +10"}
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
                  03 · แย่งบัลลังก์
                </span>
              </div>
              <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                {isTh
                  ? "พามหาลัยขึ้น #1 + รดน้ำต้นไม้รุ่น"
                  : "Take the #1 Throne & Grow the Tree"}
              </h2>
              <p className="thai-safe text-xs leading-relaxed text-[#475569]">
                {isTh
                  ? "มหาลัยอันดับ 1 ได้บัฟ +Priority คลิปเด้งขึ้นคิวหน้ายกแก๊ง! แถมทุกแต้มที่ทำได้เอาไปกดใส่ปุ๋ยต้นไม้ Buzz Tree ให้รุ่นเราโตไปด้วยกันได้ด้วย"
                  : "The #1 campus unlocks +Priority Queue for every member, and every point you score becomes fertilizer you can pour on the cohort Buzz Tree!"}
              </p>
            </div>
            <div className="rounded-xl bg-[#E6F4EA] px-3 py-2 text-[11px] font-semibold text-[#137333]">
              {isTh
                ? "🍯 สะสม 5 Honey = ปัก Buzz Pin ดันคลิปตัวเองขึ้นบนสุด"
                : "🍯 5 Honey = Buzz Pin your own clip to the top slot"}
            </div>
          </article>
        </section>

        {/* Compact Secret Tricks Cheat Sheet */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex flex-col gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
            <Sparkles className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            <span className="thai-safe text-xs font-bold text-[#0F172A]">
              {isTh ? "Honey หายังไง?" : "How to Get Honey?"}
            </span>
            <span className="thai-safe text-[11px] text-[#64748B]">
              {isTh ? "เม้นต์โดนใจ เจ้าของคลิปแจกให้ในกล่อง Kudos" : "Drop awesome comments — creators tip Honey in Inbox"}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
            <Megaphone className="h-4 w-4 text-[#1A73E8]" aria-hidden="true" />
            <span className="thai-safe text-xs font-bold text-[#0F172A]">
              {isTh ? "ชวนเพื่อนม.เดียวกัน" : "Recruit Your Campus"}
            </span>
            <span className="thai-safe text-[11px] text-[#64748B]">
              {isTh ? "ส่งลิงก์ชวน รับ +30 แต้ม & ปลดล็อกกรอบ" : "Invite peers for +30 pts & unlock Recruiter frame"}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
            <Trophy className="h-4 w-4 text-[#188038]" aria-hidden="true" />
            <span className="thai-safe text-xs font-bold text-[#0F172A]">
              {isTh ? "22 เหรียญ + กรอบแรร์" : "22 Badges + Rare Frames"}
            </span>
            <span className="thai-safe text-[11px] text-[#64748B]">
              {isTh ? "กดรูปดินสอข้างรูปโปรไฟล์เพื่อแต่งโชว์ใน Top 3" : "Tap the pencil on your avatar to flex on Top 3"}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
            <Flame className="h-4 w-4 text-[#EA4335]" aria-hidden="true" />
            <span className="thai-safe text-xs font-bold text-[#0F172A]">
              {isTh ? "เช็กอิน & แชร์สตอรี่" : "Streak & Story Flex"}
            </span>
            <span className="thai-safe text-[11px] text-[#64748B]">
              {isTh ? "เข้าทุกวันไฟติด + แชร์ตาราง Top 10 รับ +10 แต้ม" : "Keep your daily fire alive + Story share = +10 pts"}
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
