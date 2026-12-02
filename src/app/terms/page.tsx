import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { getServerLocale } from "@/lib/i18n-server";
import { ThemeToggleCompact } from "@/components/shell/ThemeContext";

export const metadata = {
  title: "Terms of Service — GSA Buzz",
  description:
    "Community participation guidelines for Batch 2 Google Student Ambassadors on GSA Buzz.",
};

const copy = {
  th: {
    back: "กลับสู่ GSA Buzz",
    eyebrow: "ข้อตกลงการใช้งาน",
    title: "ข้อตกลงการใช้งานคอมมูนิตี้ GSA Buzz",
    updated: "อัปเดตล่าสุด: 30 พฤศจิกายน 2026 · [Batch 2] Google Student Ambassador Thailand",
    sections: [
      {
        heading: "1. สิทธิ์การเข้าร่วมคอมมูนิตี้ปิด",
        body: "GSA Buzz จัดทำขึ้นสำหรับสมาชิก [Batch 2] Google Student Ambassador Thailand ที่มีรหัส GSATHBxxxx ที่ถูกต้องเท่านั้น",
      },
      {
        heading: "2. การมีส่วนร่วมอย่างจริงใจ",
        body: "เมื่อช่วยสนับสนุนคลิปของเพื่อน สมาชิกตกลงที่จะรับชมอย่างน้อย 25 วินาที กดถูกใจหรือแสดงความคิดเห็นอย่างสุภาพ และส่งข้อความ Kudos ที่สร้างสรรค์ ห้ามใช้สคริปต์อัตโนมัติ สแปม หรือปั่นลิงก์ซ้ำซ้อน",
      },
      {
        heading: "3. สิทธิ์และมาตรฐานเนื้อหาภารกิจ",
        body: "กรุณาส่งเฉพาะลิงก์วิดีโอสั้นของตนเอง (TikTok, Instagram Reels, YouTube Shorts) ที่สอดคล้องกับมาตรฐานคอมมูนิตี้ของ Google Student Ambassador Thailand",
      },
    ],
  },
  en: {
    back: "Back to GSA Buzz",
    eyebrow: "Terms of Service",
    title: "GSA Buzz Community Terms",
    updated: "Last updated: November 30, 2026 · [Batch 2] Google Student Ambassador Thailand",
    sections: [
      {
        heading: "1. Closed Community Eligibility",
        body: "GSA Buzz is intended solely for active members of [Batch 2] Google Student Ambassador Thailand using an authentic GSATHBxxxx ID.",
      },
      {
        heading: "2. Genuine Peer Engagement",
        body: "When supporting a peer's mission clip, members agree to watch and engage genuinely during the 25-second window and leave constructive, respectful Kudos notes. Automated scripts, spam, or duplicate link farming are prohibited.",
      },
      {
        heading: "3. Mission Content Ownership",
        body: "Submit only your own weekly GSA short-form video links (TikTok, Instagram Reels, YouTube Shorts) and ensure all content aligns with Google Student Ambassador Thailand community standards.",
      },
    ],
  },
} as const;

export default async function TermsPage() {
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
            <FileText className="h-4 w-4 text-tertiary stroke-[1.5]" aria-hidden="true" />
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
