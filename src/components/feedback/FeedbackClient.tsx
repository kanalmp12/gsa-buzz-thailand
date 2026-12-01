"use client";

import { useEffect, useId, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "@yusufceng1z/ding-react";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Bug,
  CheckCircle2,
  Clock,
  Lightbulb,
  Send,
  Wrench,
} from "lucide-react";
import { submitSystemFeedbackAction } from "@/app/actions";
import { useLocale } from "@/components/i18n/LocaleContext";
import { BuzzBoltIcon, HoneyIcon } from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import { formatRelativeBangkok } from "@/lib/buzz";
import {
  mergeFeedbackWithLocalBackup,
  saveLocalFeedback,
  syncLocalBonusPointsToServer,
} from "@/lib/local-backup";
import type { SystemFeedbackItem, SystemFeedbackType } from "@/types/buzz";

interface FeedbackClientProps {
  initialHistory: SystemFeedbackItem[];
}

export function FeedbackClient({ initialHistory }: FeedbackClientProps) {
  const { locale } = useLocale();
  const { profile, setWallet } = useAppShell();
  const isTh = locale === "th";

  const [category, setCategory] = useState<SystemFeedbackType>("BUG");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [pageContext, setPageContext] = useState("/hub");
  const [history, setHistory] = useState<SystemFeedbackItem[]>(initialHistory);
  const [isPending, startTransition] = useTransition();

  // Post-interaction validation state (never flashes red before blur or submit)
  const [titleTouched, setTitleTouched] = useState(false);
  const [detailsTouched, setDetailsTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const pageId = useId();
  const titleId = useId();
  const titleHintId = useId();
  const titleErrorId = useId();
  const detailsId = useId();
  const detailsHintId = useId();
  const detailsErrorId = useId();

  useEffect(() => {
    setHistory(mergeFeedbackWithLocalBackup(profile.uid, initialHistory));
  }, [profile.uid, initialHistory]);

  const categories: {
    id: SystemFeedbackType;
    titleTh: string;
    titleEn: string;
    descTh: string;
    descEn: string;
    rewardText: string;
    bonusPoints: number;
    icon: typeof Bug;
  }[] = [
    {
      id: "BUG",
      titleTh: "แจ้งบัคระบบ",
      titleEn: "Bug Report",
      descTh: "ปุ่มกดไม่ได้ Error หรือแต้มไม่ตรง",
      descEn: "Broken control, error, or score mismatch",
      rewardText: "+30 pts",
      bonusPoints: 30,
      icon: Bug,
    },
    {
      id: "SUGGESTION",
      titleTh: "เสนอฟีเจอร์",
      titleEn: "Feature Idea",
      descTh: "ไอเดียระบบใหม่ให้ช่วยกันได้สนุกขึ้น",
      descEn: "New capability for the community",
      rewardText: "+25 pts",
      bonusPoints: 25,
      icon: Lightbulb,
    },
    {
      id: "UX_IDEA",
      titleTh: "ปรับ UX / หน้าจอ",
      titleEn: "UX Polish",
      descTh: "จุดที่ยังงงหรืออยากให้ใช้ง่ายขึ้น",
      descEn: "Clarity, layout, or mobile flow",
      rewardText: "+15 pts",
      bonusPoints: 15,
      icon: Wrench,
    },
  ];

  const cleanTitle = title.trim();
  const cleanDetails = details.trim();
  const titleInvalid =
    (titleTouched || submitAttempted) && cleanTitle.length < 3;
  const detailsInvalid =
    (detailsTouched || submitAttempted) && cleanDetails.length < 10;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitAttempted(true);
    setTitleTouched(true);
    setDetailsTouched(true);

    if (cleanTitle.length < 3) {
      document.getElementById(titleId)?.focus();
      return;
    }
    if (cleanDetails.length < 10) {
      document.getElementById(detailsId)?.focus();
      return;
    }

    const activeCat = categories.find((c) => c.id === category);
    const bonusPts = activeCat?.bonusPoints ?? 15;

    startTransition(async () => {
      let savedItem: SystemFeedbackItem | null = null;
      try {
        const res = await submitSystemFeedbackAction({
          category,
          title: cleanTitle,
          details: cleanDetails,
          page_context: pageContext,
        });
        if (res.ok && res.data) {
          savedItem = res.data;
        }
      } catch {
        savedItem = null;
      }

      const finalItem: SystemFeedbackItem = savedItem ?? {
        feedback_id: `local-fb-${Date.now()}`,
        user_uid: profile.uid,
        gsa_id: profile.gsa_id ?? "GSATHB0000",
        nickname:
          profile.nickname ?? profile.email.split("@")[0] ?? "Ambassador",
        university: profile.university ?? null,
        category,
        title: cleanTitle,
        details: cleanDetails,
        status: "PENDING",
        bonus_honey_awarded: 0,
        bonus_buzz_more_awarded: bonusPts,
        created_at: new Date().toISOString(),
      };

      saveLocalFeedback(profile.uid, finalItem, profile.university, bonusPts);
      void syncLocalBonusPointsToServer(profile.uid);
      setHistory((prev) => [
        finalItem,
        ...prev.filter((item) => item.feedback_id !== finalItem.feedback_id),
      ]);
      setWallet((prev) => ({
        ...prev,
        weekly_buzz_more: prev.weekly_buzz_more + bonusPts,
        season_buzz_more: prev.season_buzz_more + bonusPts,
      }));
      setTitle("");
      setDetails("");
      setTitleTouched(false);
      setDetailsTouched(false);
      setSubmitAttempted(false);
      toast.success(
        isTh
          ? `ส่งรายงานเรียบร้อย (+${bonusPts} แต้มมหาลัย)`
          : `Report submitted (+${bonusPts} university pts)`,
        { duration: 5000 },
      );
    });
  }

  return (
    <div className="flex flex-col gap-6 pb-10">
      {/* Top Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/hub"
          className="taste-btn thai-safe inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
        >
          <ArrowLeft className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          <span>{isTh ? "กลับหน้าหลัก" : "Back to Hub"}</span>
        </Link>

        <Link
          href="/guide"
          className="taste-btn thai-safe inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#1A73E8] hover:bg-[#F0F7FF]"
        >
          <BookOpen className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          <span>{isTh ? "คัมภีร์การเล่น" : "Playbook"}</span>
        </Link>
      </div>

      {/* Editorial Header (Calm Neutral Surface, Clear Reward Summary) */}
      <header className="taste-enter-1 flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h1 className="thai-safe text-xl font-bold tracking-[-0.02em] text-[#0F172A] sm:text-2xl">
              {isTh
                ? "แจ้งบัคและเสนอแนะปรับปรุงเว็บ"
                : "Report a Bug or Suggest an Improvement"}
            </h1>
            <p className="thai-safe mt-1 max-w-2xl text-xs leading-relaxed text-[#64748B]">
              {isTh
                ? "ทุกปัญหาที่เจอหรือไอเดียที่ส่งเข้ามาช่วยให้ GSA Buzz ใช้งานง่ายขึ้นสำหรับเพื่อนทุกคน พร้อมรับแต้มมหาวิทยาลัยทันทีและลุ้นโบนัส Honey จากแอดมิน"
                : "Every actionable bug report or UX idea improves GSA Buzz for the community and earns instant university points plus admin Honey review."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-[#0F172A]">
              <BuzzBoltIcon className="h-3.5 w-3.5" />
              <span>+15 ถึง +30 pts</span>
            </span>
            <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-[#FEF7E0] px-3 py-1 text-[#9A4A00]">
              <HoneyIcon className="h-3.5 w-3.5" />
              <span>{isTh ? "โบนัส +1–3 Honey" : "+1–3 Honey bonus"}</span>
            </span>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Clean Submission Form */}
        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="taste-enter-2 flex flex-col gap-5 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            {/* Category Selector */}
            <fieldset className="flex flex-col gap-2.5 border-0 p-0">
              <legend className="thai-safe text-xs font-semibold text-[#0F172A]">
                {isTh ? "เลือกประเภทเรื่องที่ต้องการแจ้ง" : "Report Category"}
              </legend>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {categories.map((item) => {
                  const Icon = item.icon;
                  const active = category === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategory(item.id)}
                      className={`taste-btn flex cursor-pointer flex-col justify-between gap-2.5 rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                        active
                          ? "border-[#0F172A] bg-[#F8FAFC] ring-1 ring-[#0F172A]/10"
                          : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                            active
                              ? "bg-[#0F172A] text-white"
                              : "bg-[#F1F5F9] text-[#475569]"
                          }`}
                        >
                          <Icon className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                        </div>
                        <span className="tabular-nums rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                          {item.rewardText}
                        </span>
                      </div>
                      <div>
                        <p className="thai-safe text-xs font-bold text-[#0F172A]">
                          {isTh ? item.titleTh : item.titleEn}
                        </p>
                        <p className="thai-safe mt-0.5 text-[11px] text-[#64748B]">
                          {isTh ? item.descTh : item.descEn}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Related Area */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={pageId}
                className="thai-safe text-xs font-semibold text-[#0F172A]"
              >
                {isTh ? "หน้าที่พบปัญหาหรืออยากให้ปรับ" : "Related Page"}
              </label>
              <select
                id={pageId}
                value={pageContext}
                onChange={(e) => setPageContext(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] transition-colors focus:border-[#1A73E8] focus:outline-none"
              >
                <option value="/hub">
                  {isTh ? "หน้าแรกช่วยดันคลิป (Buzz Hub)" : "Buzz Hub"}
                </option>
                <option value="/submit">
                  {isTh ? "หน้าต่างลงคลิปภารกิจ (Submit)" : "Submit Clip"}
                </option>
                <option value="/community">
                  {isTh ? "อันดับมหาลัย & ทำเนียบ (Rankings)" : "Rankings & Directory"}
                </option>
                <option value="/profile">
                  {isTh ? "หน้าโปรไฟล์ & กรอบ (Profile)" : "Profile & Frames"}
                </option>
                <option value="/tree">
                  {isTh ? "ต้นไม้ Buzz Tree" : "Buzz Tree"}
                </option>
                <option value="other">
                  {isTh ? "อื่นๆ / ภาพรวมทั้งเว็บ" : "Other / General"}
                </option>
              </select>
            </div>

            {/* Summary Title (Post-Interaction Validation) */}
            <div className="gsa-field-group flex flex-col gap-1">
              <label
                htmlFor={titleId}
                className="thai-safe text-xs font-semibold text-[#0F172A]"
              >
                {isTh ? "หัวข้อสั้นๆ" : "Short Summary"}
              </label>
              <span id={titleHintId} className="thai-safe text-[11px] text-[#64748B]">
                {isTh
                  ? "สรุปปัญหาหรือไอเดียใน 1 บรรทัด (อย่างน้อย 3 ตัวอักษร)"
                  : "Summarize the issue or idea in one line (at least 3 characters)."}
              </span>
              <input
                id={titleId}
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => setTitleTouched(true)}
                aria-invalid={titleInvalid ? "true" : "false"}
                aria-describedby={
                  titleInvalid ? `${titleHintId} ${titleErrorId}` : titleHintId
                }
                placeholder={
                  isTh
                    ? "เช่น อยากให้กรองคลิปตามแพลตฟอร์ม หรือปุ่มบน iPhone กดไม่ติด"
                    : "e.g. Filter clips by platform, or button issue on Safari"
                }
                className={`gsa-field-input thai-safe mt-0.5 min-h-[46px] w-full rounded-xl border bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-xs placeholder:text-[#94A3B8] transition-colors focus:border-[#1A73E8] focus:outline-none ${
                  titleInvalid
                    ? "user-invalid-fallback border-[#DC2626] bg-[#FEF2F2]"
                    : "border-[#CBD5E1]"
                }`}
              />
              {titleInvalid ? (
                <div
                  id={titleErrorId}
                  role="alert"
                  className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]"
                >
                  <AlertCircle
                    className="h-3.5 w-3.5 shrink-0 stroke-[2]"
                    aria-hidden="true"
                  />
                  <span className="thai-safe">
                    {isTh
                      ? "กรุณากรอกหัวข้ออย่างน้อย 3 ตัวอักษร"
                      : "Please enter a title of at least 3 characters."}
                  </span>
                </div>
              ) : null}
            </div>

            {/* Detailed Description (Post-Interaction Validation) */}
            <div className="gsa-field-group flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={detailsId}
                  className="thai-safe text-xs font-semibold text-[#0F172A]"
                >
                  {isTh ? "รายละเอียดเพิ่มเติม" : "Details"}
                </label>
                <span className="tabular-nums text-[11px] text-[#94A3B8]">
                  {cleanDetails.length}/1500
                </span>
              </div>
              <span id={detailsHintId} className="thai-safe text-[11px] text-[#64748B]">
                {isTh
                  ? "บอกขั้นตอนที่เจอหรืออุปกรณ์ที่ใช้ (อย่างน้อย 10 ตัวอักษร)"
                  : "Include steps, device, or how the idea should work (at least 10 characters)."}
              </span>
              <textarea
                id={detailsId}
                rows={4}
                required
                minLength={10}
                maxLength={1500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                onBlur={() => setDetailsTouched(true)}
                aria-invalid={detailsInvalid ? "true" : "false"}
                aria-describedby={
                  detailsInvalid
                    ? `${detailsHintId} ${detailsErrorId}`
                    : detailsHintId
                }
                placeholder={
                  isTh
                    ? "อธิบายสิ่งที่เกิดขึ้น หรือสิ่งที่อยากให้ปรับปรุง..."
                    : "Describe what happened or how your proposed improvement should work..."
                }
                className={`gsa-field-input thai-safe mt-0.5 w-full resize-none rounded-xl border bg-white p-3.5 text-sm text-[#0F172A] placeholder:text-xs placeholder:text-[#94A3B8] transition-colors focus:border-[#1A73E8] focus:outline-none ${
                  detailsInvalid
                    ? "user-invalid-fallback border-[#DC2626] bg-[#FEF2F2]"
                    : "border-[#CBD5E1]"
                }`}
              />
              {detailsInvalid ? (
                <div
                  id={detailsErrorId}
                  role="alert"
                  className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]"
                >
                  <AlertCircle
                    className="h-3.5 w-3.5 shrink-0 stroke-[2]"
                    aria-hidden="true"
                  />
                  <span className="thai-safe">
                    {isTh
                      ? "กรุณาอธิบายรายละเอียดอย่างน้อย 10 ตัวอักษรเพื่อให้ทีมแก้ได้ตรงจุด"
                      : "Please provide at least 10 characters so the team can act on it."}
                  </span>
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-end pt-1">
              <button
                type="submit"
                disabled={isPending}
                className="taste-btn thai-safe inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-full bg-[#1A73E8] px-6 text-xs font-bold text-white shadow-[0_2px_8px_rgba(26,115,232,0.25)] hover:bg-[#1557B0] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                <span>
                  {isPending
                    ? isTh
                      ? "กำลังส่ง..."
                      : "Submitting..."
                    : isTh
                      ? "ส่งรายงาน"
                      : "Submit Report"}
                </span>
              </button>
            </div>
          </form>
        </div>

        {/* Right: Submitted Reports History */}
        <div className="lg:col-span-5">
          <section
            aria-label={isTh ? "ประวัติการแจ้งของคุณ" : "Your submitted reports"}
            className="taste-enter-3 flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                {isTh ? "รายงานที่คุณส่งไว้" : "Your Reports"}
              </h2>
              <span className="tabular-nums rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-semibold text-[#0F172A]">
                {history.length}
              </span>
            </div>

            {history.length > 0 ? (
              <div className="flex flex-col gap-3">
                {history.map((item) => {
                  const isRewarded = item.status === "REWARDED";
                  return (
                    <article
                      key={item.feedback_id}
                      className="gsa-card-rise flex flex-col gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#475569]">
                          {item.category}
                        </span>
                        {isRewarded ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-semibold text-[#137333]">
                            <CheckCircle2
                              className="h-3 w-3 stroke-[2.2]"
                              aria-hidden="true"
                            />
                            <span>
                              {isTh ? "รับโบนัสแล้ว" : "Rewarded"}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[11px] font-semibold text-[#9A4A00]">
                            <Clock
                              className="h-3 w-3 stroke-[2]"
                              aria-hidden="true"
                            />
                            <span>
                              {isTh ? "รอตรวจสอบ" : "Pending"}
                            </span>
                          </span>
                        )}
                      </div>

                      <p className="thai-safe text-sm font-semibold text-[#0F172A]">
                        {item.title}
                      </p>
                      <p className="thai-safe line-clamp-3 text-xs leading-relaxed text-[#475569]">
                        {item.details}
                      </p>

                      {isRewarded ? (
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 rounded-lg border border-[#FBBC04]/45 bg-[#FEF7E0] px-2.5 py-1 text-xs font-semibold text-[#451A03]">
                          <span className="inline-flex items-center gap-1">
                            <HoneyIcon className="h-3.5 w-3.5" />+
                            {item.bonus_honey_awarded} Honey
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <BuzzBoltIcon className="h-3.5 w-3.5" />+
                            {item.bonus_buzz_more_awarded} pts
                          </span>
                        </div>
                      ) : null}

                      <span className="text-[11px] text-[#94A3B8]">
                        {formatRelativeBangkok(item.created_at, locale)}
                      </span>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-6 py-10 text-center">
                <Bug
                  className="h-6 w-6 text-[#94A3B8] stroke-[1.75]"
                  aria-hidden="true"
                />
                <p className="thai-safe text-sm font-semibold text-[#0F172A]">
                  {isTh ? "ยังไม่มีประวัติการส่งรายงาน" : "No reports yet"}
                </p>
                <p className="thai-safe max-w-xs text-xs text-[#64748B]">
                  {isTh
                    ? "ส่งรายงานบัคหรือไอเดียด้านซ้ายเพื่อช่วยพัฒนาเว็บและรับแต้มมหาลัย"
                    : "Submit your first report on the left to help improve GSA Buzz."}
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
