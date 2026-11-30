import type { Metadata } from "next";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bug,
  CheckCircle2,
  Cookie,
  Crown,
  Flame,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trophy,
  Zap,
} from "lucide-react";
import { getServerLocale } from "@/lib/i18n-server";
import { BuzzBoltIcon, HoneyIcon } from "@/components/icons/PlatformIcons";

export const metadata: Metadata = {
  title: "Leader Playbook & Policies — GSA Buzz",
  description:
    "How to dominate the GSA Buzz feed, how Buzz Tickets and Honey work, 11-Week Waterfall rules, and Usage, Privacy & Cookie Policies.",
};

export default async function GuideAndPoliciesPage() {
  const locale = await getServerLocale();
  const isTh = locale === "th";

  return (
    <div className="min-h-dvh bg-[#F8FAFC] px-4 py-8 text-[#0F172A] md:px-8 md:py-12">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        {/* Top Navigation Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/hub"
            className="taste-btn thai-safe inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] shadow-2xs hover:bg-[#F1F5F9]"
          >
            <ArrowLeft className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            <span>{isTh ? "กลับสู่ Buzz Hub" : "Back to Buzz Hub"}</span>
          </Link>

          <Link
            href="/feedback"
            className="taste-btn thai-safe inline-flex items-center gap-2 rounded-full border border-[#FBBC04] bg-[#FEF7E0] px-4 py-2 text-xs font-bold text-[#451A03] hover:bg-[#FDE68A]"
          >
            <Bug className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
            <span>
              {isTh
                ? "แจ้งบัค / เสนอแนะระบบ (รับคะแนนพิเศษจากแอดมิน)"
                : "Report Bug / Suggest Idea (+Admin Bonus)"}
            </span>
          </Link>
        </div>

        {/* Hero Header */}
        <header className="relative overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-[0_2px_12px_rgba(15,23,42,0.03)] md:p-8">
          <div className="flex flex-col gap-3">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#1A73E8]/25 bg-[#E8F0FE] px-3 py-1 text-xs font-bold text-[#174EA6]">
              <BookOpen className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>
                {isTh
                  ? "คัมภีร์ผู้นำ GSA Buzz & นโยบายระบบ (11-Week Campaign)"
                  : "GSA Buzz Leader Playbook & Official Policies"}
              </span>
            </div>

            <h1 className="thai-safe text-2xl font-extrabold tracking-tight text-[#0F172A] md:text-3xl">
              {isTh
                ? "เทคนิคการเป็นผู้นำ ชิงคะแนนดันคลิปขึ้นฟีด และกติกาเศรษฐกิจ GSA Buzz"
                : "How to Dominate the Feed, Master Buzz & Honey, and Win the 11-Week Season"}
            </h1>
            <p className="thai-safe max-w-2xl text-sm leading-relaxed text-[#475569]">
              {isTh
                ? "คู่มือฉบับสมบูรณ์สำหรับ Google Student Ambassadors Batch 2 ทั้ง 500 คน: เข้าใจกลไกตั๋ว Buzz, วิธีหา Honey ขึ้นแท่น Weekly Boss, ทริคดันคลิปให้โดดเด่นบนฟีด และนโยบายการใช้งาน ความเป็นส่วนตัว และคุกกี้"
                : "The complete handbook for 500 Batch 2 Google Student Ambassadors: master Buzz Tickets, earn creator-verified Honey, boost your clips across the 4-Wave Feed, and review our Usage, Privacy, and Cookie policies."}
            </p>
          </div>
        </header>

        {/* SECTION 1: Dual-Currency Tokenomics (What is Buzz? What is Honey?) */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F172A] text-white">
              <Zap className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            </div>
            <h2 className="thai-safe text-xl font-bold text-[#0F172A]">
              {isTh
                ? "1. Buzz คืออะไร? Honey คืออะไร? และหายังไง?"
                : "1. What are Buzz and Honey, and how do you earn them?"}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Buzz Card */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-6">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 rounded-full bg-[#E8F0FE] px-3 py-1 text-xs font-bold text-[#174EA6]">
                    <BuzzBoltIcon className="h-4 w-4" />
                    <span>Buzz (พลังงานปลดล็อกตั๋วลงคลิป)</span>
                  </span>
                  <span className="tabular-nums text-xs font-semibold text-[#64748B]">
                    Max 6 / {isTh ? "วัน" : "day"}
                  </span>
                </div>

                <h3 className="thai-safe text-base font-bold text-[#0F172A]">
                  {isTh
                    ? "ใช้ปลดล็อกสิทธิ์ลงคลิปปัจจุบัน & คลิปย้อนหลัง"
                    : "Utility Energy to Unlock Mission Tickets"}
                </h3>
                <p className="thai-safe text-xs leading-relaxed text-[#475569]">
                  {isTh
                    ? "ทุกครั้งที่คุณกดดูคลิปของเพื่อนผ่านปุ่ม 1. Watch นานอย่างน้อย 25 วินาที แล้วกลับมาพิมพ์คอมเมนต์ Kudos ยืนยัน คุณจะได้รับ 1 Buzz ทันที พร้อมบวกคะแนนให้รัง Buzzer รวม (+1) และแต้มมหาวิทยาลัย (+10 หรือ +15 แต้ม)"
                    : "Every time you watch a peer's clip for at least 25 seconds and leave a verified Kudos comment, you earn 1 Buzz, add +1 to the Global Buzzer Hive, and earn +10 (or +15 Retro) University points."}
                </p>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
                <p className="font-bold text-[#0F172A]">
                  {isTh
                    ? "กติกาตั๋ว 6 ใบต่อสัปดาห์ (ปัจจุบัน 3 + ย้อนหลัง 3):"
                    : "6 Weekly Tickets (3 Current + 3 Backlog):"}
                </p>
                <ul className="thai-safe mt-1.5 space-y-1 text-[#475569]">
                  <li>
                    •{" "}
                    <strong>
                      {isTh ? "ตั๋วสัปดาห์ปัจจุบัน (3 ใบ):" : "Current Week (3):"}
                    </strong>{" "}
                    {isTh
                      ? "ใบที่ 1 ฟรี (0 Buzz) · ใบที่ 2 ใช้ 3 Buzz · ใบที่ 3 ใช้ 6 Buzz"
                      : "Ticket #1 Free (0 Buzz) · #2 at 3 Buzz · #3 at 6 Buzz"}
                  </li>
                  <li>
                    •{" "}
                    <strong>
                      {isTh ? "ตั๋วคลังย้อนหลัง (3 ใบ):" : "Backlog Vault (3):"}
                    </strong>{" "}
                    {isTh
                      ? "ใบที่ 1 ฟรีทันที (0 Buzz) · ใบที่ 2 ใช้ 2 Buzz · ใบที่ 3 ใช้ 4 Buzz"
                      : "Ticket #1 Free (0 Buzz) · #2 at 2 Buzz · #3 at 4 Buzz"}
                  </li>
                </ul>
              </div>
            </div>

            {/* Honey Card */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#FBBC04]/60 bg-white p-6">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 rounded-full bg-[#FEF7E0] px-3 py-1 text-xs font-bold text-[#9A4A00]">
                    <HoneyIcon className="h-4 w-4" />
                    <span>Honey (แต้มเกียรติยศชิงตำแหน่ง Boss)</span>
                  </span>
                  <span className="text-xs font-semibold text-[#9A4A00]">
                    {isTh ? "เจ้าของคลิปมอบให้เท่านั้น" : "Creator-Verified"}
                  </span>
                </div>

                <h3 className="thai-safe text-base font-bold text-[#0F172A]">
                  {isTh
                    ? "ใช้ชิงอันดับ Weekly Boss & แลก Spotlight ปักหมุดคลิป 15 นาที"
                    : "Prestige Merit for Weekly Boss & 15m Spotlight"}
                </h3>
                <p className="thai-safe text-xs leading-relaxed text-[#475569]">
                  {isTh
                    ? "Honey ไม่สามารถปั๊มเองได้จากการกดดูทั่วไป แต่จะได้เมื่อคุณเขียนคอมเมนต์ที่ตอบโจทย์และช่วยเหลือเจ้าของคลิปได้จริง จนเจ้าของคลิปเข้าไปกดมอบรางวัลให้ในหน้า กล่อง Kudos (/inbox)"
                    : "Honey cannot be farmed by passive views. You earn Honey when the clip creator verifies your comment in their Kudos Inbox (/inbox) as genuinely helpful."}
                </p>
              </div>

              <div className="rounded-xl border border-[#FBBC04]/40 bg-[#FEF7E0]/55 p-3.5 text-xs">
                <p className="font-bold text-[#451A03]">
                  {isTh
                    ? "ระดับรางวัล Honey ต่อ 1 คลิปภารกิจ:"
                    : "Honey Rewards per Mission Clip:"}
                </p>
                <ul className="thai-safe mt-1.5 space-y-1 text-[#451A03]">
                  <li className="flex items-center gap-1.5">
                    <Crown className="h-3.5 w-3.5 shrink-0 text-[#B45309]" aria-hidden="true" />
                    <span>
                      <strong>Best Feedback (1 รางวัล/คลิป):</strong>{" "}
                      {isTh
                        ? "รับ +3 Honey และโบนัสมหาวิทยาลัย +20 แต้ม"
                        : "+3 Honey & +20 University Buzz More points"}
                    </span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#188038]" aria-hidden="true" />
                    <span>
                      <strong>Helpful Tip (2 รางวัล/คลิป):</strong>{" "}
                      {isTh
                        ? "รับ +1 Honey และโบนัสมหาวิทยาลัย +10 แต้ม"
                        : "+1 Honey & +10 University Buzz More points"}
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: 5 Leader Techniques to Make Your Clip Jump to the Top of the Feed */}
        <section className="flex flex-col gap-4 rounded-3xl border border-[#E2E8F0] bg-white p-6 md:p-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF7E0] text-[#B45309]">
              <Trophy className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            </div>
            <div>
              <h2 className="thai-safe text-xl font-bold text-[#0F172A]">
                {isTh
                  ? "2. เทคนิคการเป็นผู้นำ: 5 ทริคดันลิงก์คลิปให้โดดเด่นและชิงคะแนนสูงสุด"
                  : "2. Leader Playbook: 5 Pro Tricks to Boost Your Clip & Rank #1"}
              </h2>
              <p className="thai-safe text-xs text-[#475569]">
                {isTh
                  ? "ทำตามขั้นตอนนี้เพื่อให้คลิปของคุณไหลขึ้นคลื่น Wave 1 → Wave 4 และกวาดแต้มเข้ามหาวิทยาลัยได้เร็วที่สุด"
                  : "Follow these strategies to push your clips through Waves 1–4 and maximize your Honey & University score."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <div className="flex items-start gap-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1A73E8] text-xs font-bold text-white">
                1
              </span>
              <div>
                <h3 className="thai-safe text-sm font-bold text-[#0F172A]">
                  {isTh
                    ? "ตั้ง “หัวข้อ + โจทย์คอมเมนต์” ให้เฉพาะเจาะจงในขั้นตอนที่ 2"
                    : "Write a Sharp Topic & Specific Question in Step 2"}
                </h3>
                <p className="thai-safe mt-1 text-xs leading-relaxed text-[#475569]">
                  {isTh
                    ? "โจทย์ของคุณคือสิ่งแรกที่แสดงเด่นสุดกลางการ์ดในฟีด แทนที่จะปล่อยว่าง ให้ถามเจาะจง เช่น “[รีวิว Gemini Live] เปิดคลิป 3 วิแรกน่าหยุดดูไหม หรือควรเพิ่มซับตรงไหน?” เพื่อนจะกล้ากดดูและคอมเมนต์ง่ายขึ้นมาก"
                    : "Your feedback prompt is the centerpiece of your feed card. Ask a concrete question like '[Gemini Live Demo] Does the first 3s hook you?' so peers know exactly what to comment."}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1A73E8] text-xs font-bold text-white">
                2
              </span>
              <div>
                <h3 className="thai-safe text-sm font-bold text-[#0F172A]">
                  {isTh
                    ? "ใช้ตั๋ว Backlog ย้อนหลังให้ครบ 3 ใบ (ได้ป้ายทอง 1.5x ดึงดูดคน)"
                    : "Use All 3 Backlog Vault Tickets (1.5x Retro Magnet)"}
                </h3>
                <p className="thai-safe mt-1 text-xs leading-relaxed text-[#475569]">
                  {isTh
                    ? "ทุกบัญชีได้ตั๋วย้อนหลังใบแรกฟรีทันที! คลิปที่ส่งในคลังย้อนหลังจะมีป้ายทอง [1.5x (+15 pts)] ติดบนการ์ด ทำให้เพื่อนที่กำลังปั๊มแต้มให้มหาวิทยาลัยรีบกดเข้ามาดูคลิปย้อนหลังของคุณก่อนใคร"
                    : "Every account gets Backlog Ticket #1 free! Retro clips carry a golden [1.5x (+15 pts)] badge that attracts peers hunting extra University points."}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1A73E8] text-xs font-bold text-white">
                3
              </span>
              <div>
                <h3 className="thai-safe text-sm font-bold text-[#0F172A]">
                  {isTh
                    ? "แนบลิงก์สำรองครบ 3 แพลตฟอร์ม (TikTok + Reels + Shorts)"
                    : "Attach Multi-Platform Mirror Links (TikTok + Reels + Shorts)"}
                </h3>
                <p className="thai-safe mt-1 text-xs leading-relaxed text-[#475569]">
                  {isTh
                    ? "เพื่อนแต่ละคนถนัดแอปต่างกัน การแนบลิงก์สำรองในขั้นตอนที่ 3 ช่วยให้เพื่อนสลับไปกดดูในแอปที่ตัวเองล็อกอินค้างไว้ได้ทันที ไม่กดข้ามคลิปของคุณ และยังปลดล็อกตราความสำเร็จ ‘ผู้ครองจักรวาล 3 แพลตฟอร์ม’ ด้วย"
                    : "Peers prefer different apps. Attaching mirror links lets supporters watch on their logged-in app without friction and unlocks the Tri-Platform achievement."}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1A73E8] text-xs font-bold text-white">
                4
              </span>
              <div>
                <h3 className="thai-safe text-sm font-bold text-[#0F172A]">
                  {isTh
                    ? "ใช้ 5 Honey เปิดลำแสง Spotlight ปักหมุดบนสุดของเว็บ 15 นาที"
                    : "Burn 5 Spendable Honey for a 15-Minute Spotlight Pin"}
                </h3>
                <p className="thai-safe mt-1 text-xs leading-relaxed text-[#475569]">
                  {isTh
                    ? "เมื่อสะสม Honey พร้อมใช้ครบ 5 แต้ม คุณสามารถกดปุ่ม ‘แลก Spotlight 15 นาที’ เพื่อปักหมุดคลิปไว้บนสุดของหน้า Buzz Hub ให้เพื่อนทุกคนเห็นเป็นคลิปแรก (คะแนนอันดับ Weekly Boss ของคุณไม่ลดลง!)"
                    : "Spend 5 Honey to pin your clip at the very top of Buzz Hub for 15 minutes. Spending Honey never reduces your Weekly Boss leaderboard score!"}
                </p>
              </div>
            </div>
          </div>

          {/* 11-Week Waterfall Lifecycle Banner */}
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FBBC04]/50 bg-[#FEF7E0]/60 p-4">
            <div className="flex items-start gap-3">
              <Archive
                className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309] stroke-[1.9]"
                aria-hidden="true"
              />
              <div>
                <h3 className="thai-safe text-sm font-bold text-[#451A03]">
                  {isTh
                    ? "ระบบหมุนเวียนคลื่น 11 สัปดาห์ (Week 7 → Week 8 → ... → Week 11)"
                    : "11-Week Waterfall Lifecycle (Week 7 → Week 8 → ... → Week 11)"}
                </h3>
                <p className="thai-safe mt-0.5 text-xs text-[#9A4A00]">
                  {isTh
                    ? "เมื่อหมดรอบสัปดาห์ที่ 7 ระบบจะล็อกแชมป์เข้า Hall of Fame และย้ายคลิปสัปดาห์ที่ 7 เข้าสู่คลื่นย้อนหลัง (รับโบนัส 1.5x อัตโนมัติ) เพื่อเปิดทางให้คลื่นสัปดาห์ที่ 8 ขึ้นเป็นคิวหลัก และไล่ระดับต่อไปจนครบ 11 สัปดาห์โดยไม่มีคลิปไหนสูญเปล่า"
                    : "When Week 7 ends, champions are locked into the Hall of Fame and all Week 7 clips shift into the 1.5x Retro Waterfall queue as Week 8 takes center stage—continuing through Week 11."}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: Terms of Usage, Privacy Policy, and Cookie Policy */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Usage Policy */}
          <article className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-[#F1F5F9] px-2.5 py-1 text-xs font-bold text-[#0F172A]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#1A73E8] stroke-[2]" aria-hidden="true" />
              <span>{isTh ? "นโยบายการใช้งาน" : "Terms of Usage"}</span>
            </div>
            <h3 className="thai-safe text-sm font-bold text-[#0F172A]">
              {isTh
                ? "กติกาคอมมูนิตี้ปิดและการป้องกันการฮั้ว 4 ชั้น"
                : "Closed Community & 4-Layer Anti-Collusion"}
            </h3>
            <ul className="thai-safe space-y-2 text-xs leading-relaxed text-[#475569]">
              <li>
                •{" "}
                {isTh
                  ? "สงวนสิทธิ์เฉพาะสมาชิก Google Student Ambassador Thailand Batch 2 ที่มีรหัส GSATHBxxxx เท่านั้น"
                  : "Exclusively for verified GSA Thailand Batch 2 members (GSATHBxxxx)."}
              </li>
              <li>
                •{" "}
                {isTh
                  ? "ต้องรับชมคลิปจริงอย่างน้อย 25 วินาที (ตรวจสอบผ่าน Page Visibility API) และคอมเมนต์อย่างสร้างสรรค์"
                  : "Requires genuine 25-second watch time (verified via Page Visibility API) and constructive feedback."}
              </li>
              <li>
                •{" "}
                {isTh
                  ? "ระบบจำกัดโควตามอบ Honey ข้ามคน (1-on-1 Weekly Lock) และเพดานคนมหาลัยเดียวกันไม่เกิน 30% เพื่อความยุติธรรม"
                  : "Enforces 1-on-1 weekly Honey locks and a 30% intra-university cap for fair play."}
              </li>
            </ul>
          </article>

          {/* Privacy Policy */}
          <article className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-[#E8F0FE] px-2.5 py-1 text-xs font-bold text-[#174EA6]">
              <ShieldCheck className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>{isTh ? "นโยบายความเป็นส่วนตัว" : "Privacy Policy"}</span>
            </div>
            <h3 className="thai-safe text-sm font-bold text-[#0F172A]">
              {isTh
                ? "การคุ้มครองข้อมูลส่วนบุคคลและอีเมล"
                : "Personal Data & Email Protection"}
            </h3>
            <ul className="thai-safe space-y-2 text-xs leading-relaxed text-[#475569]">
              <li>
                •{" "}
                {isTh
                  ? "จัดเก็บเฉพาะข้อมูลที่จำเป็นต่อระบบคิว: รหัส GSA ID, ชื่อเล่น, มหาวิทยาลัย, ลิงก์คลิปภารกิจ และประวัติการส่ง Kudos"
                  : "Stores only essential profile data: GSA ID, nickname, university, mission clip URLs, and Kudos logs."}
              </li>
              <li>
                •{" "}
                {isTh
                  ? "อีเมลบัญชี Google ของคุณถูกปกป้องด้วย Row Level Security (RLS) และไม่ถูกแสดงบนหน้าสาธารณะหรือทำเนียบสมาชิก"
                  : "Your Google email is protected by Row Level Security (RLS) and never shown publicly."}
              </li>
              <li>
                •{" "}
                {isTh
                  ? "ไม่มีการนำข้อมูลไปขายหรือส่งต่อให้บุคคลภายนอก และสามารถแจ้งขอลบข้อมูลได้ตลอดเวลา"
                  : "Zero third-party data selling; you can request account deletion at any time."}
              </li>
            </ul>
          </article>

          {/* Cookie Policy */}
          <article className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-[#FEF7E0] px-2.5 py-1 text-xs font-bold text-[#9A4A00]">
              <Cookie className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>{isTh ? "นโยบายคุกกี้ (Cookies)" : "Cookie Policy"}</span>
            </div>
            <h3 className="thai-safe text-sm font-bold text-[#0F172A]">
              {isTh
                ? "ใช้เฉพาะคุกกี้ที่จำเป็นต่อการทำงาน (Strictly Necessary)"
                : "Strictly Necessary Functional Cookies Only"}
            </h3>
            <ul className="thai-safe space-y-2 text-xs leading-relaxed text-[#475569]">
              <li>
                •{" "}
                {isTh
                  ? "คุกกี้ยืนยันตัวตน (Supabase Auth Session): ใช้จดจำสถานะการล็อกอิน Google OAuth ของคุณให้ปลอดภัย"
                  : "Supabase Auth Session cookies: securely keep you signed in via Google OAuth."}
              </li>
              <li>
                •{" "}
                {isTh
                  ? "คุกกี้และการตั้งค่าหน้าจอ (`gsa_buzz_locale`, `gsa_buzz_sidebar_collapsed`, `gsa_buzz_pref_platform`): จดจำภาษา ไทย/อังกฤษ การหุบแถบด้านซ้าย และแอปวิดีโอที่คุณถนัด"
                  : "UI preference storage (`gsa_buzz_locale`, sidebar state, preferred video app)."}
              </li>
              <li>
                •{" "}
                {isTh
                  ? "ไม่มีการใช้คุกกี้โฆษณาหรือตัวติดตามพฤติกรรมข้ามเว็บไซต์ (No Ad/Tracking Cookies)"
                  : "Zero advertising or cross-site tracking cookies are used."}
              </li>
            </ul>
          </article>
        </section>

        {/* Bottom CTA to Bug Bounty / Feedback */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-[#0F172A] p-6 text-white">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FBBC04] text-[#451A03]">
              <Sparkles className="h-5 w-5 stroke-[2]" aria-hidden="true" />
            </div>
            <div>
              <h3 className="thai-safe text-base font-bold">
                {isTh
                  ? "พบบัคในระบบ หรือมีไอเดียเจ๋งๆ อยากให้เพิ่มใน GSA Buzz?"
                  : "Found a bug or have a feature idea for GSA Buzz?"}
              </h3>
              <p className="thai-safe text-xs text-[#CBD5E1]">
                {isTh
                  ? "ส่งรายงานให้ทีมแอดมินตรวจสอบ รับคะแนนพิเศษ (+Honey และ +Buzz More) เข้าโปรไฟล์และมหาวิทยาลัยของคุณทันทีที่ได้รับการอนุมัติ"
                  : "Submit a report to the admin team and earn bonus Honey & University Buzz More points when approved!"}
              </p>
            </div>
          </div>

          <Link
            href="/feedback"
            className="taste-btn thai-safe inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#FBBC04] px-5 text-xs font-bold text-[#451A03] hover:bg-[#FDE047]"
          >
            <span>
              {isTh ? "ไปหน้าแจ้งบัค & เสนอแนะ" : "Open Bug & Idea Bounty"}
            </span>
            <ArrowRight className="h-4 w-4 stroke-[2]" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
