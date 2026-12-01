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

        {/* Ultra-Simple Hero */}
        <header className="rounded-3xl border border-[#E2E8F0] bg-white p-6 md:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F0FE] px-3 py-1 text-xs font-bold text-[#174EA6]">
            <Zap className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
            <span>
              {isTh ? "อ่านจบใน 15 วินาที · GSA Buzz Batch 2" : "15-Second Playbook · GSA Buzz"}
            </span>
          </span>
          <h1 className="thai-safe mt-3 text-2xl font-bold tracking-tight text-[#0F172A] md:text-3xl">
            {isTh
              ? "เล่น GSA Buzz ยังไงให้คลิปแมส และพามหาลัยขึ้นอันดับ 1?"
              : "How to Go Viral & Carry Your University to #1 in 3 Steps"}
          </h1>
          <p className="thai-safe mt-1.5 text-sm text-[#64748B]">
            {isTh
              ? "กติกาสั้นๆ 3 ข้อที่ชาว #TeamGoogle ใช้ป้อนอาหารอัลกอริทึมไปด้วยกัน"
              : "Three simple rules 500 #TeamGoogle ambassadors use to feed the algorithm together."}
          </p>
        </header>

        {/* Visual 3-Step Playbook */}
        <section
          aria-label={isTh ? "กติกา 3 ขั้นตอน" : "3-Step Playbook"}
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          {/* Step 1 */}
          <article className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#1A73E8]">
                  <Heart className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                </span>
                <span className="tabular-nums text-xs font-bold text-[#1A73E8]">
                  STEP 01
                </span>
              </div>
              <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                {isTh
                  ? "ดู & เม้นต์จริงในแอป (25 วิ)"
                  : "Watch & Comment in Real App (25s)"}
              </h2>
              <p className="thai-safe text-xs leading-relaxed text-[#475569]">
                {isTh
                  ? "กดเปิดคลิปเพื่อนใน TikTok / IG / Shorts จริง ดูครบ 25 วิ กดไลก์ + เม้นต์จริง แล้วกลับมากดส่ง Buzz เพื่อรับแต้มแบกมหาลัย + ปลดล็อกตั๋วลงคลิป"
                  : "Open the peer's clip in TikTok/IG/Shorts, watch 25s, drop a real like & comment, then verify Buzz to earn University Pts & unlock mission tickets."}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] px-3 py-2 text-[11px] font-semibold text-[#0F172A]">
              {isTh
                ? "ช่วยได้ไม่จำกัด/วัน · เม้นต์ปลอมหัก -30 pts"
                : "Unlimited daily · Fake comment = -30 pts"}
            </div>
          </article>

          {/* Step 2 */}
          <article className="flex flex-col justify-between gap-4 rounded-2xl border border-[#FBBC04]/60 bg-[#FFFBEB] p-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBBC04] text-[#451A03]">
                  <Target className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                </span>
                <span className="tabular-nums text-xs font-bold text-[#9A4A00]">
                  STEP 02
                </span>
              </div>
              <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                {isTh ? "คลิป 0–2 Buzz = ค่าหัว x2" : "0–2 Buzz Clips = 2x Bounty"}
              </h2>
              <p className="thai-safe text-xs leading-relaxed text-[#78350F]">
                {isTh
                  ? "คลิปเพื่อนใหม่ที่เพิ่งลง (0–2 Buzz) จะติดป้ายค่าหัว x2 รีบช่วยเพื่อนใหม่รับทันที +20 ถึง +30 แต้ม เพื่อปั่นมหาลัยขึ้นโพเดียมเร็วสุด!"
                  : "Fresh clips with 0–2 Buzzes trigger a 2x Bounty (+20/+30 pts). Jump in early to rocket your university up the podium."}
              </p>
            </div>
            <div className="rounded-xl bg-white/80 px-3 py-2 text-[11px] font-semibold text-[#9A4A00]">
              {isTh
                ? "ส่งคลิป +15 · ช่วยเพื่อน +10 (+20 x2) · ย้อนหลัง 1.5x"
                : "Submit +15 · Support +10 (+20 2x) · Retro 1.5x"}
            </div>
          </article>

          {/* Step 3 */}
          <article className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F172A] text-[#FBBC04]">
                  <Crown className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                </span>
                <span className="tabular-nums text-xs font-bold text-[#188038]">
                  STEP 03
                </span>
              </div>
              <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                {isTh
                  ? "แข่งกันช่วย = คลิปแมสยกแก๊ง"
                  : "Compete to Help = Everyone Goes Viral"}
              </h2>
              <p className="thai-safe text-xs leading-relaxed text-[#475569]">
                {isTh
                  ? "ใครช่วยเพื่อนเยอะสุดของวันขึ้นบัลลังก์ King of the Day ดันคลิปโชว์หน้าสุด ส่วนมหาลัยอันดับ 1 ได้บัฟ +Priority คิวดันคลิปไวพิเศษทั้งสถาบัน!"
                  : "Top daily helper claims King of the Day on the Hub hero. The #1 University unlocks +Priority Queue Buff for every campus member!"}
              </p>
            </div>
            <div className="rounded-xl bg-[#E6F4EA] px-3 py-2 text-[11px] font-semibold text-[#137333]">
              {isTh
                ? "5 Honey = ปักหมุด VIP การันตี 10 Buzz จริง"
                : "5 Honey = VIP Pin guaranteed 10 real Buzzes"}
            </div>
          </article>
        </section>

        {/* Compact Bonus Cheat Sheet */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex flex-col gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
            <Sparkles className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            <span className="thai-safe text-xs font-bold text-[#0F172A]">
              {isTh ? "แจก Honey ให้เพื่อน" : "Award Honey"}
            </span>
            <span className="thai-safe text-[11px] text-[#64748B]">
              {isTh ? "กดในกล่อง Kudos (+10/+20 pts)" : "In Kudos Inbox (+10/+20 pts)"}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
            <Megaphone className="h-4 w-4 text-[#1A73E8]" aria-hidden="true" />
            <span className="thai-safe text-xs font-bold text-[#0F172A]">
              {isTh ? "ชวนเพื่อนม.เดียวกัน" : "Campus Referral"}
            </span>
            <span className="thai-safe text-[11px] text-[#64748B]">
              {isTh ? "แชร์ ?ref= รับ +30 แต้ม/คน" : "Share ?ref= for +30 pts/peer"}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
            <Trophy className="h-4 w-4 text-[#188038]" aria-hidden="true" />
            <span className="thai-safe text-xs font-bold text-[#0F172A]">
              {isTh ? "ปลดล็อก 22 เหรียญ" : "Unlock 22 Badges"}
            </span>
            <span className="thai-safe text-[11px] text-[#64748B]">
              {isTh ? "รับโบนัส +15 ถึง +50 pts" : "+15 to +50 Uni Pts per badge"}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
            <Flame className="h-4 w-4 text-[#EA4335]" aria-hidden="true" />
            <span className="thai-safe text-xs font-bold text-[#0F172A]">
              {isTh ? "เชียร์เพื่อนในทำเนียบ" : "Cheer Directory Peers"}
            </span>
            <span className="thai-safe text-[11px] text-[#64748B]">
              {isTh ? "กดเชียร์เพื่อน +5 แต้ม/คน/วัน" : "Tap Cheer for +5 Uni Pts/day"}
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
