"use client";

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
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import {
  M3eShapeMedallion,
  getSegPos,
} from "@/components/profile/M3eExpressivePrimitives";
import type { Locale } from "@/lib/i18n";

export function GuideClient({ locale }: { locale: Locale }) {
  const isTh = locale === "th";

  const policies = [
    {
      id: "terms",
      icon: CheckCircle2,
      iconClass: "text-primary",
      title: isTh
        ? "นโยบายการใช้งานและกฎความยุติธรรม (Fair Play)"
        : "Terms of Usage & Fair Play",
      bullets: isTh
        ? [
            "สงวนสิทธิ์สำหรับสมาชิก Google Student Ambassador Thailand Batch 2 (รหัส GSATHBxxxx)",
            "ตัวจับเวลา 25 วินาทีทำงานผ่าน Page Visibility API (นับเฉพาะเวลาที่เปิดแอปวิดีโอจริง)",
            "หากส่ง Buzz โดยไม่ได้คอมเมนต์ในแอปจริง เจ้าของคลิปสามารถกดแจ้งและหักแต้มมหาลัย -30 pts (บทลงโทษ 3x)",
          ]
        : [
            "Exclusively for verified GSA Thailand Batch 2 ambassadors (GSATHBxxxx).",
            "The 25-second timer uses the Page Visibility API and pauses immediately if you switch back early.",
            "Fake Buzzes without real comments can be flagged by the creator for a -30 pts (3x) university penalty.",
          ],
    },
    {
      id: "privacy",
      icon: ShieldCheck,
      iconClass: "text-secondary",
      title: isTh
        ? "นโยบายความเป็นส่วนตัว (Privacy Policy)"
        : "Privacy Policy",
      bullets: isTh
        ? [
            "จัดเก็บเฉพาะข้อมูลโปรไฟล์ที่จำเป็น: รหัส GSATHB, ชื่อเล่น, มหาวิทยาลัย, ลิงก์คลิป และข้อความ Kudos",
            "อีเมลบัญชี Google ถูกปกป้องด้วย Row Level Security (RLS) และไม่เปิดเผยในหน้าสาธารณะ",
            "ไม่มีการขายหรือส่งต่อข้อมูลให้บุคคลภายนอก และสามารถขอลบข้อมูลได้ตลอดเวลา",
          ]
        : [
            "Stores only essential profile info: GSA ID, nickname, university, clip URLs, and Kudos logs.",
            "Your Google email is protected by Row Level Security (RLS) and never shown publicly.",
            "Zero third-party data sharing; account deletion is available upon request.",
          ],
    },
    {
      id: "cookies",
      icon: Cookie,
      iconClass: "text-tertiary",
      title: isTh
        ? "นโยบายคุกกี้ (Strictly Necessary Cookies)"
        : "Cookie Policy",
      bullets: isTh
        ? [
            "ใช้เฉพาะคุกกี้ยืนยันตัวตน Supabase Auth และการตั้งค่าภาษา/หน้าจอ ไม่มีคุกกี้โฆษณาหรือตัวติดตามข้ามเว็บ",
          ]
        : [
            "Uses only Supabase Auth session cookies and UI preferences; zero ad or cross-site tracking cookies.",
          ],
    },
  ];

  return (
    <div className="text-on-surface">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 pb-10">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/hub"
            className="m3e-morph-pill thai-safe inline-flex min-h-[48px] items-center gap-2 rounded-full bg-surface-container-lowest px-4 text-xs font-semibold text-on-surface hover:bg-surface-container"
          >
            <ArrowLeft className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            <span>{isTh ? "กลับไปป้อน Buzz" : "Back to Buzz Hub"}</span>
          </Link>

          <Link
            href="/feedback"
            className="m3e-morph-pill thai-safe inline-flex min-h-[48px] items-center gap-2 rounded-full bg-honey-container px-4 text-xs font-semibold text-on-honey-container hover:bg-honey-subtle"
          >
            <Bug className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            <span>
              {isTh ? "แจ้งบัค / เสนอไอเดีย (+15 แต้ม)" : "Bug Bounty (+15 Pts)"}
            </span>
          </Link>
        </div>

        {/* Hero */}
        <header className="rounded-[32px] bg-surface-container-lowest p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3.5">
            <M3eShapeMedallion
              shape="12-sided-cookie"
              hoverShape="very-sunny"
              size={52}
              containerColor="#FBBC04"
              color="#2B1D00"
            >
              <Zap className="h-6 w-6 stroke-[2]" aria-hidden="true" />
            </M3eShapeMedallion>

            <span className="thai-safe inline-flex items-center rounded-full bg-primary-container px-3.5 py-1 text-xs font-bold text-on-primary-container">
              {isTh ? "อ่านจบใน 15 วินาที" : "15s Playbook"}
            </span>
          </div>

          <h1 className="thai-safe mt-4 text-2xl font-bold tracking-tight text-on-surface sm:text-3xl">
            {isTh
              ? "เล่น GSA Buzz ยังไงให้คลิปแมส และพามหาลัยขึ้นอันดับ 1?"
              : "How to Go Viral & Carry Your University to #1 in 3 Steps"}
          </h1>
          <p className="thai-safe mt-2 text-sm text-on-surface-variant">
            {isTh
              ? "กติกาสั้นๆ 3 ข้อที่ชาว #TeamGoogle ใช้ป้อนอาหารอัลกอริทึมไปด้วยกัน"
              : "Three simple rules 500 #TeamGoogle ambassadors use to feed the algorithm together."}
          </p>
        </header>

        {/* 3-Step Playbook */}
        <section
          aria-label={isTh ? "กติกา 3 ขั้นตอน" : "3-Step Playbook"}
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          {/* Step 01 */}
          <article className="flex flex-col justify-between gap-4 rounded-[28px] bg-surface-container-lowest p-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <M3eShapeMedallion
                  shape="4-leaf-clover"
                  size={44}
                  containerColor="var(--md-sys-color-primary-container)"
                  color="var(--md-sys-color-on-primary-container)"
                >
                  <Heart className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                </M3eShapeMedallion>
                <span className="tabular-nums rounded-full bg-primary-container px-3 py-1 text-xs font-bold text-on-primary-container">
                  01
                </span>
              </div>

              <h2 className="thai-safe text-base font-bold text-on-surface">
                {isTh
                  ? "ดู & เม้นต์จริงในแอป (25 วิ)"
                  : "Watch & Comment in Real App (25s)"}
              </h2>
              <p className="thai-safe text-xs leading-relaxed text-on-surface-variant">
                {isTh
                  ? "กดเปิดคลิปเพื่อนใน TikTok / IG / Shorts จริง ดูครบ 25 วิ กดไลก์ + เม้นต์จริง แล้วกลับมากดส่ง Buzz เพื่อรับแต้มแบกมหาลัย + ปลดล็อกตั๋วลงคลิป"
                  : "Open the peer's clip in TikTok/IG/Shorts, watch 25s, drop a real like & comment, then verify Buzz to earn University Pts & unlock mission tickets."}
              </p>
            </div>

            <div className="thai-safe rounded-[18px] bg-surface-container-low px-3.5 py-2.5 text-xs font-semibold text-on-surface">
              {isTh
                ? "ช่วยได้ไม่จำกัด/วัน · เม้นต์ปลอมหัก -30 pts"
                : "Unlimited daily · Fake comment = -30 pts"}
            </div>
          </article>

          {/* Step 02 */}
          <article className="flex flex-col justify-between gap-4 rounded-[28px] bg-[#FBBC04]/16 p-5 text-on-surface">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <M3eShapeMedallion
                  shape="sunny"
                  size={44}
                  containerColor="#FBBC04"
                  color="#2B1D00"
                >
                  <Target className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                </M3eShapeMedallion>
                <span className="tabular-nums rounded-full bg-surface-container-lowest/90 px-3 py-1 text-xs font-bold text-on-surface">
                  02
                </span>
              </div>

              <h2 className="thai-safe text-base font-bold text-on-surface">
                {isTh ? "คลิป 0–2 Buzz = โบนัส Bounty +5" : "0–2 Buzz Clips = +5 Bounty"}
              </h2>
              <p className="thai-safe text-xs leading-relaxed text-on-surface-variant">
                {isTh
                  ? "คลิปเพื่อนใหม่ที่เพิ่งลง (0–2 Buzz) ได้โบนัส Bounty เพิ่ม +5 แต้ม รีบช่วยก่อนคลิปโตเพื่อพามหาลัยขึ้นโพเดียม"
                  : "Fresh clips with 0–2 Buzzes add a +5 Bounty bonus. Jump in early to move your university up the podium."}
              </p>
            </div>

            <div className="thai-safe rounded-[18px] bg-surface-container-lowest/90 px-3.5 py-2.5 text-xs font-semibold text-on-surface">
              {isTh
                ? "ส่งคลิป +15 · ช่วยเพื่อน +10 (Bounty +5) · ย้อนหลัง +15"
                : "Submit +15 · Support +10 (+5 early Bounty) · Retro +15"}
            </div>
          </article>

          {/* Step 03 */}
          <article className="flex flex-col justify-between gap-4 rounded-[28px] bg-secondary-container/60 p-5 text-on-surface">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <M3eShapeMedallion
                  shape="6-sided-cookie"
                  size={44}
                  containerColor="var(--md-sys-color-secondary)"
                  color="var(--md-sys-color-on-secondary)"
                >
                  <Crown className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                </M3eShapeMedallion>
                <span className="tabular-nums rounded-full bg-surface-container-lowest/90 px-3 py-1 text-xs font-bold text-on-surface">
                  03
                </span>
              </div>

              <h2 className="thai-safe text-base font-bold text-on-surface">
                {isTh
                  ? "แข่งกันช่วย = คลิปแมสยกแก๊ง"
                  : "Compete to Help = Everyone Goes Viral"}
              </h2>
              <p className="thai-safe text-xs leading-relaxed text-on-surface-variant">
                {isTh
                  ? "ใครช่วยเพื่อนเยอะสุดของวันขึ้นบัลลังก์ King of the Day ดันคลิปโชว์หน้าสุด ส่วนมหาลัยอันดับ 1 ได้บัฟ +Priority คิวดันคลิปไวพิเศษทั้งสถาบัน"
                  : "Top daily helper claims King of the Day on the Hub hero. The #1 University unlocks +Priority Queue Buff for every campus member."}
              </p>
            </div>

            <div className="thai-safe rounded-[18px] bg-surface-container-lowest/90 px-3.5 py-2.5 text-xs font-semibold text-on-surface">
              {isTh
                ? "5 Honey = ปักหมุด VIP การันตี 10 Buzz จริง"
                : "5 Honey = VIP Pin guaranteed 10 real Buzzes"}
            </div>
          </article>
        </section>

        {/* 4-Up Bonus Cheat Sheet */}
        <section
          aria-label={isTh ? "โบนัสเพิ่มเติม" : "Bonus Cheat Sheet"}
          className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          <div className="m3e-morph-tile flex flex-col gap-2.5 rounded-[24px] bg-surface-container-lowest p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-honey-container text-on-honey-container">
              <HoneyIcon className="h-4 w-4" />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="thai-safe text-xs font-bold text-on-surface">
                {isTh ? "แจก Honey ให้เพื่อน" : "Award Honey"}
              </span>
              <span className="thai-safe text-xs text-on-surface-variant">
                {isTh ? "กดในกล่อง Kudos (+10 และ Bounty +5)" : "In Kudos Inbox (+10 and +5 early Bounty)"}
              </span>
            </div>
          </div>

          <div className="m3e-morph-tile flex flex-col gap-2.5 rounded-[24px] bg-surface-container-lowest p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
              <Megaphone className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="thai-safe text-xs font-bold text-on-surface">
                {isTh ? "ชวนเพื่อนม.เดียวกัน" : "Campus Referral"}
              </span>
              <span className="thai-safe text-xs text-on-surface-variant">
                {isTh ? "แชร์ ?ref= รับ +30 แต้ม/คน" : "Share ?ref= for +30 pts/peer"}
              </span>
            </div>
          </div>

          <div className="m3e-morph-tile flex flex-col gap-2.5 rounded-[24px] bg-surface-container-lowest p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
              <Trophy className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="thai-safe text-xs font-bold text-on-surface">
                {isTh ? "ปลดล็อก 22 เหรียญ" : "Unlock 22 Badges"}
              </span>
              <span className="thai-safe text-xs text-on-surface-variant">
                {isTh ? "รับโบนัส +15 ถึง +50 pts" : "+15 to +50 Uni Pts per badge"}
              </span>
            </div>
          </div>

          <div className="m3e-morph-tile flex flex-col gap-2.5 rounded-[24px] bg-surface-container-lowest p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-error-container text-on-error-container">
              <Flame className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="thai-safe text-xs font-bold text-on-surface">
                {isTh ? "เชียร์เพื่อนในทำเนียบ" : "Cheer Directory Peers"}
              </span>
              <span className="thai-safe text-xs text-on-surface-variant">
                {isTh ? "กดเชียร์เพื่อน +5 แต้ม/คน/วัน" : "Tap Cheer for +5 Uni Pts/day"}
              </span>
            </div>
          </div>
        </section>

        {/* Policies Accordion */}
        <section aria-labelledby="policies-heading" className="flex flex-col">
          <h2
            id="policies-heading"
            className="thai-safe mb-2.5 px-4 text-xs font-bold tracking-wide text-primary"
          >
            {isTh ? "นโยบายการใช้งาน & ความเป็นส่วนตัว" : "Policies & Fair Play"}
          </h2>

          <div className="flex flex-col gap-[3px]">
            {policies.map((policy, idx) => {
              const Icon = policy.icon;
              return (
                <details
                  key={policy.id}
                  data-seg-pos={getSegPos(idx, policies.length)}
                  className="m3e-segmented-tile m3e-details-expand group bg-surface-container-lowest px-5 py-4"
                >
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-on-surface [&::-webkit-details-marker]:hidden">
                    <span className="inline-flex items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 stroke-[2] ${policy.iconClass}`}
                        aria-hidden="true"
                      />
                      <span className="thai-safe">{policy.title}</span>
                    </span>
                    <ChevronDown
                      className="h-4 w-4 shrink-0 text-on-surface-variant transition-transform duration-200 group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>

                  <div className="mt-3 rounded-[18px] bg-surface-container-low p-4">
                    <ul className="thai-safe space-y-2 text-xs leading-relaxed text-on-surface-variant">
                      {policy.bullets.map((bullet, bulletIdx) => (
                        <li key={bulletIdx} className="flex items-start gap-2">
                          <span aria-hidden="true">•</span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] bg-inverse-surface p-6 text-[var(--md-sys-color-inverse-on-surface)]">
          <div className="flex flex-col gap-1">
            <p className="thai-safe text-base font-bold">
              {isTh
                ? "พร้อมป้อนอาหารอัลกอริทึมแล้วหรือยัง?"
                : "Ready to feed the algorithm and climb the podium?"}
            </p>
            <p className="thai-safe text-xs opacity-80">
              {isTh
                ? "กลับไปที่ฟีดเพื่อเริ่มช่วยเพื่อนได้เลย"
                : "Jump back into the feed to support peers and earn University Pts."}
            </p>
          </div>
          <Link
            href="/hub"
            className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-full px-6 text-sm font-bold"
          >
            <span>{isTh ? "ไปหน้า Buzz Hub" : "Go to Buzz Hub"}</span>
            <ArrowRight className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
