"use client";

import { ExternalLink, Heart, MessageSquareText, Play, X } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";

interface FirstTimeGuideModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Calm, plain-language 3-step interactive onboarding guide for new ambassadors.
 * Explicitly clarifies that likes & comments must be posted inside the real app
 * (TikTok / IG Reels / YouTube Shorts), not only on this website.
 */
export function FirstTimeGuideModal({ open, onClose }: FirstTimeGuideModalProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";

  if (!open) return null;

  const steps = isTh
    ? [
        {
          num: "01",
          icon: <Play className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />,
          title: "แตะคลิปเพื่อเปิดดูในแอปจริง 25 วินาที",
          desc: "กดปุ่มเปิดแอปใต้คลิป (TikTok, IG Reels หรือ Shorts) แล้วดูให้ครบ 25 วินาที ระบบจะจับเวลาอัตโนมัติระหว่างที่คุณอยู่ในแอปจริง",
        },
        {
          num: "02",
          icon: <Heart className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />,
          title: "กดไลก์และคอมเมนต์จริงใน TikTok / IG Reels ด้วย",
          desc: "สำคัญมาก: ต้องกดหัวใจและพิมพ์คอมเมนต์จริงในแพลตฟอร์มนั้น (ไม่ใช่พิมพ์แค่ในเว็บนี้) เพื่อส่งสัญญาณให้อัลกอริทึมดันคลิปเพื่อนขึ้นฟีด",
        },
        {
          num: "03",
          icon: <MessageSquareText className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />,
          title: "กลับมาวางคอมเมนต์เดิมในเว็บแล้วกดส่ง Buzz",
          desc: "นำคอมเมนต์ที่คุณเพิ่งไปเม้นต์มาวางยืนยันในเว็บ เจ้าของคลิปจะตรวจสอบและแจก Honey + แต้มมหาลัยให้คุณ พร้อมปลดล็อกตั๋วส่งคลิปของคุณ",
        },
      ]
    : [
        {
          num: "01",
          icon: <Play className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />,
          title: "Tap the clip to open in the real app for 25s",
          desc: "Open the clip in TikTok, Instagram Reels or Shorts and watch for 25 seconds. The timer counts while you are in the real app.",
        },
        {
          num: "02",
          icon: <Heart className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />,
          title: "Like and comment inside TikTok / IG Reels first",
          desc: "Important: post a genuine like and comment directly inside the social app, not only on this website, so the algorithm boosts your peer.",
        },
        {
          num: "03",
          icon: <MessageSquareText className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />,
          title: "Return, paste the same comment, and send Buzz",
          desc: "Paste your comment here so the creator can verify it, award Honey and points, and unlock your weekly mission tickets.",
        },
      ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={isTh ? "วิธีใช้งาน GSA Buzz" : "How GSA Buzz works"}
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.2)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#F1F5F9] px-6 py-4">
          <div>
            <h2 className="thai-safe text-base font-semibold text-[#0F172A]">
              {isTh ? "วิธีช่วยดันคลิปเพื่อนใน 3 ขั้นตอน" : "How GSA Buzz works in 3 steps"}
            </h2>
            <p className="thai-safe mt-0.5 text-xs text-[#64748B]">
              {isTh
                ? "อ่าน 30 วินาทีก่อนเริ่ม เพื่อรับแต้มครบและไม่พลาดการคอมเมนต์ในแอปจริง"
                : "A 30-second guide so every Buzz counts toward your campus"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4 stroke-[1.75]" />
          </button>
        </div>

        <div className="flex flex-col gap-3 overflow-y-auto p-6">
          {steps.map((s, idx) => (
            <div
              key={s.num}
              className={`flex items-start gap-3.5 rounded-xl border p-4 ${
                idx === 1
                  ? "border-[#1A73E8]/25 bg-[#F0F7FF]"
                  : "border-[#E2E8F0] bg-[#FAFAFA]"
              }`}
            >
              <span
                className={`tabular-nums flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                  idx === 1
                    ? "bg-[#1A73E8] text-white"
                    : "bg-white text-[#475569] ring-1 ring-[#E2E8F0]"
                }`}
              >
                {s.num}
              </span>
              <div className="min-w-0 flex-1">
                <p className="thai-safe flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                  <span>{s.title}</span>
                </p>
                <p className="thai-safe mt-1 text-xs leading-relaxed text-[#475569]">
                  {s.desc}
                </p>
              </div>
            </div>
          ))}

          <div className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-xs text-[#475569]">
            <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B] stroke-[1.75]" aria-hidden="true" />
            <p className="thai-safe leading-relaxed">
              {isTh
                ? "ทิป: มหาวิทยาลัยที่มีแอมบาสเดอร์คนเดียวหรือคนน้อยจะใช้ระบบคะแนนสมดุล (Power Score) เพื่อให้ทุกคนแข่งขันได้อย่างเท่าเทียม"
                : "Tip: Campus standings use Fair Power Score so solo ambassadors and smaller campuses compete equally."}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#F1F5F9] bg-[#FAFAFA] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="thai-safe inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-xl bg-[#0F172A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1E293B] sm:w-auto"
          >
            {isTh ? "เข้าใจแล้ว เริ่มช่วยเพื่อนเลย" : "Got it, start supporting"}
          </button>
        </div>
      </div>
    </div>
  );
}
