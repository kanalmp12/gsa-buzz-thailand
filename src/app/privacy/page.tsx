import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getServerLocale } from "@/lib/i18n-server";
import { ThemeToggleCompact } from "@/components/shell/ThemeContext";

export const metadata = {
  title: "Privacy Policy — GSA Buzz",
  description:
    "How GSA Buzz handles Google Sign-In data, ambassador profiles, and peer support logs.",
};

const copy = {
  th: {
    back: "กลับสู่ GSA Buzz",
    eyebrow: "นโยบายความเป็นส่วนตัว",
    title: "นโยบายความเป็นส่วนตัว GSA Buzz",
    updated: "อัปเดตล่าสุด: 30 พฤศจิกายน 2026 · [Batch 2] Google Student Ambassador Thailand",
    sections: [
      {
        heading: "1. ข้อมูลที่เราจัดเก็บ",
        body: "เมื่อคุณเข้าสู่ระบบด้วย Google และตั้งค่าโปรไฟล์ GSA Buzz จะจัดเก็บรหัสบัญชี Google, อีเมล, URL รูปโปรไฟล์, รหัส GSA ID (GSATHBxxxx), ชื่อเล่น, มหาวิทยาลัย, ช่องทางโซเชียล (ไม่บังคับ), ลิงก์คลิปภารกิจที่ส่ง และข้อความ Kudos",
      },
      {
        heading: "2. วัตถุประสงค์ในการใช้งานข้อมูล",
        body: "ข้อมูลของคุณใช้เพื่อบริหารจัดการคิวช่วยดันคลิป 3-for-1 ติดตามตั๋วภารกิจประจำสัปดาห์ ส่งมอบข้อความ Kudos ให้เจ้าของคลิป และแสดงอันดับผู้ช่วยประจำสัปดาห์และทำเนียบแอมบาสเดอร์ภายในสำหรับสมาชิก Batch 2 ที่ยืนยันตัวตนแล้วเท่านั้น",
      },
      {
        heading: "3. ความเป็นส่วนตัวของอีเมลและการแชร์ข้อมูล",
        body: "อีเมลของคุณถูกเก็บรักษาเป็นส่วนตัวด้วยระบบ Row Level Security ของฐานข้อมูล และจะไม่ถูกเปิดเผยในทำเนียบแอมบาสเดอร์ อันดับผู้ช่วย หรือหน้าสาธารณะ เราไม่ขาย เช่า หรือส่งต่อข้อมูลส่วนบุคคลให้บุคคลภายนอก",
      },
      {
        heading: "4. การขอลบข้อมูล",
        body: "คุณสามารถติดต่อทีมผู้ดูแล GSA Buzz Batch 2 ในกลุ่มคอมมูนิตี้หลักได้ทุกเมื่อเพื่อขอลบโปรไฟล์และประวัติการใช้งานของคุณ",
      },
    ],
  },
  en: {
    back: "Back to GSA Buzz",
    eyebrow: "Privacy Policy",
    title: "GSA Buzz Privacy Policy",
    updated: "Last updated: November 30, 2026 · [Batch 2] Google Student Ambassador Thailand",
    sections: [
      {
        heading: "1. Data We Collect",
        body: "When you sign in with Google and complete onboarding, GSA Buzz stores your Google account identifier, email address, display avatar URL, GSA ID (GSATHBxxxx), nickname, university, optional social links, submitted mission video links, and Kudos support notes.",
      },
      {
        heading: "2. How We Use Your Data",
        body: "Your data is used strictly to operate the closed peer-support queue, track weekly 3-for-1 mission tickets, deliver Kudos notes to clip creators, and display the internal Weekly Top Supporters Leaderboard and Ambassador Directory to verified Batch 2 members.",
      },
      {
        heading: "3. Email Privacy and Data Sharing",
        body: "Your email address is kept private to your account via database Row Level Security and is never exposed in the Ambassador Directory, Leaderboard, or public pages. We never sell, rent, or share personal data with third-party advertisers.",
      },
      {
        heading: "4. Data Deletion",
        body: "You may request deletion of your GSA Buzz profile and associated activity at any time by contacting the GSA Buzz Batch 2 coordinator team in the official community group.",
      },
    ],
  },
} as const;

export default async function PrivacyPage() {
  const locale = await getServerLocale();
  const c = copy[locale];

  return (
    <div className="min-h-dvh bg-surface-container-low px-4 py-10 text-on-surface md:px-8">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="thai-safe inline-flex w-fit items-center gap-2 rounded-xl border border-[rgba(26,26,24,0.08)] bg-white px-4 py-2 text-sm font-medium text-[#1A73E8] transition-colors hover:bg-[#F1F1EE]"
          >
            <ArrowLeft className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            <span>{c.back}</span>
          </Link>
          <ThemeToggleCompact />
        </div>

        <article className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 md:p-8">
          <div className="mb-3 inline-flex items-center gap-2 text-xs font-medium text-on-surface-variant">
            <ShieldCheck className="h-4 w-4 text-primary stroke-[1.5]" aria-hidden="true" />
            <span className="thai-safe">{c.eyebrow}</span>
          </div>

          <h1 className="thai-safe text-2xl font-semibold tracking-tight text-on-surface">
            {c.title}
          </h1>
          <p className="thai-safe mt-2 text-xs text-muted">
            {c.updated}
          </p>

          <div className="thai-safe mt-6 space-y-5 text-sm leading-relaxed text-on-surface-variant">
            {c.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-base font-medium text-on-surface">
                  {section.heading}
                </h2>
                <p className="mt-2">{section.body}</p>
              </section>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
