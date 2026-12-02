"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "@yusufceng1z/ding-react";
import { ActionLoadingIndicator } from "@/components/shared/ActionLoadingIndicator";
import {
  ArrowLeft,
  BookOpen,
  Bug,
  CheckCircle2,
  ChevronDown,
  Clock,
  Lightbulb,
  Send,
  Wrench,
} from "lucide-react";
import { submitSystemFeedbackAction } from "@/app/actions";
import { useLocale } from "@/components/i18n/LocaleContext";
import { BuzzBoltIcon, HoneyIcon } from "@/components/icons/PlatformIcons";
import {
  M3eShapeMedallion,
  getSegPos,
} from "@/components/profile/M3eExpressivePrimitives";
import { formatRelativeBangkok } from "@/lib/buzz";
import type { SystemFeedbackItem, SystemFeedbackType } from "@/types/buzz";

interface FeedbackClientProps {
  initialHistory: SystemFeedbackItem[];
}

export function FeedbackClient({ initialHistory }: FeedbackClientProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";

  const [category, setCategory] = useState<SystemFeedbackType>("BUG");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [pageContext, setPageContext] = useState("/hub");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [history, setHistory] = useState<SystemFeedbackItem[]>(initialHistory);
  const [isPending, startTransition] = useTransition();

  const titleInputRef = useRef<HTMLInputElement>(null);
  const detailsRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setHistory(initialHistory);
  }, [initialHistory]);

  const categories: {
    id: SystemFeedbackType;
    titleTh: string;
    titleEn: string;
    descTh: string;
    descEn: string;
    rewardBadge: string;
    bonusPoints: number;
    icon: typeof Bug;
  }[] = [
    {
      id: "BUG",
      titleTh: "แจ้งบัคระบบ",
      titleEn: "Bug Report",
      descTh: "ปุ่มกดไม่ได้ Error หรือคำนวณแต้มผิดพลาด",
      descEn: "Broken UI, unexpected errors, or score issues",
      rewardBadge: "+3 Honey · +30 Buzz",
      bonusPoints: 30,
      icon: Bug,
    },
    {
      id: "SUGGESTION",
      titleTh: "เสนอฟีเจอร์ใหม่",
      titleEn: "Feature Idea",
      descTh: "ไอเดียช่วยให้เพื่อน 500 คนซัพพอร์ตกันสนุกขึ้น",
      descEn: "New tools to help 500 ambassadors connect",
      rewardBadge: "+2 Honey · +25 Buzz",
      bonusPoints: 25,
      icon: Lightbulb,
    },
    {
      id: "UX_IDEA",
      titleTh: "ปรับปรุงหน้าจอ UX",
      titleEn: "UX & Design",
      descTh: "จุดที่อ่านงงบนมือถือ/ไอแพด หรืออยากให้ใช้ง่ายขึ้น",
      descEn: "Layout, mobile/iPad usability, or clarity",
      rewardBadge: "+1 Honey · +15 Buzz",
      bonusPoints: 15,
      icon: Wrench,
    },
  ];

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDetails = details.trim();

    const titleMsg =
      cleanTitle.length < 3
        ? isTh
          ? "กรุณาระบุหัวข้อสั้นๆ อย่างน้อย 3 ตัวอักษร"
          : "Please enter a short title (at least 3 characters)."
        : null;
    const detailsMsg =
      cleanDetails.length < 10
        ? isTh
          ? "กรุณาอธิบายรายละเอียดอย่างน้อย 10 ตัวอักษร"
          : "Please describe the details (at least 10 characters)."
        : null;

    if (titleMsg || detailsMsg) {
      setTitleError(titleMsg);
      setDetailsError(detailsMsg);
      if (titleMsg) {
        titleInputRef.current?.focus();
        toast.warning(titleMsg);
      } else if (detailsMsg) {
        detailsRef.current?.focus();
        toast.warning(detailsMsg);
      }
      return;
    }

    setTitleError(null);
    setDetailsError(null);

    startTransition(async () => {
      try {
        const result = await submitSystemFeedbackAction({
          category,
          title: cleanTitle,
          details: cleanDetails,
          page_context: pageContext,
        });
        if (!result.ok || !result.data) {
          toast.error(result.error ?? (isTh ? "ส่งข้อเสนอแนะไม่สำเร็จ" : "Could not submit feedback."));
          return;
        }
        const saved = result.data;
        setHistory((prev) => [saved, ...prev.filter((item) => item.feedback_id !== saved.feedback_id)]);
        setTitle("");
        setDetails("");
        toast.success(isTh ? "ส่งข้อเสนอแนะเรียบร้อย" : "Feedback submitted", { duration: 5500 });
      } catch {
        toast.error(isTh ? "ส่งข้อเสนอแนะไม่สำเร็จ กรุณาลองอีกครั้ง" : "Could not submit feedback. Try again.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-6 pb-10">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/hub"
          className="m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-lowest px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container"
        >
          <ArrowLeft className="h-4 w-4 stroke-[2]" aria-hidden="true" />
          <span>{isTh ? "กลับหน้า Buzz Hub" : "Back to Buzz Hub"}</span>
        </Link>

        <Link
          href="/guide"
          className="m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-lowest px-4 py-2 text-xs font-semibold text-primary hover:bg-primary-container hover:text-on-primary-container"
        >
          <BookOpen className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          <span>
            {isTh
              ? "อ่านคัมภีร์ขึ้นฟีด & นโยบายระบบ"
              : "Leader Playbook & Policies"}
          </span>
        </Link>
      </div>

      {/* Hero Banner */}
      <section className="rounded-[32px] bg-surface-container-lowest p-6 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <M3eShapeMedallion
              shape="12-sided-cookie"
              hoverShape="very-sunny"
              size={52}
              containerColor="#FBBC04"
              color="#2B1D00"
            >
              <Bug className="h-6 w-6 stroke-[2]" />
            </M3eShapeMedallion>

            <div className="min-w-0">
              <h1 className="thai-safe text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
                {isTh
                  ? "แจ้งบัคระบบ & เสนอไอเดียพัฒนา"
                  : "Bug Bounty & System Feedback"}
              </h1>
              <p className="thai-safe mt-1 text-xs leading-relaxed text-on-surface-variant sm:text-sm">
                {isTh
                  ? "ทุกบัคหรือไอเดียที่ทีมแอดมินยืนยัน รับโบนัส Honey และแต้ม Buzz More ให้มหาวิทยาลัยของคุณทันที"
                  : "Report bugs or UX ideas to earn Admin Honey bonuses and Buzz More points for your university."}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-honey-container px-3 py-1 text-xs font-semibold text-on-honey-container">
                  <HoneyIcon className="h-3.5 w-3.5" />
                  <span>+1–3 Honey</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-honey-container px-3 py-1 text-xs font-semibold text-on-honey-container">
                  <BuzzBoltIcon className="h-3.5 w-3.5" />
                  <span>+15–30 Buzz More</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Submission Form */}
        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            noValidate
            aria-label={
              isTh
                ? "แบบฟอร์มแจ้งบัคและเสนอแนะไอเดีย"
                : "Bug report and feedback submission form"
            }
            className="flex flex-col gap-5 rounded-[28px] bg-surface-container-lowest p-6"
          >
            {/* Step 1: Category Selection */}
            <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
              <legend className="thai-safe mb-2.5 text-xs font-semibold text-primary">
                {isTh
                  ? "1. เลือกประเภทสิ่งที่ต้องการแจ้ง"
                  : "1. Choose Report Category"}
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
                      className={`m3e-morph-tile flex flex-col justify-between gap-3 rounded-[22px] p-4 text-left ${
                        active
                          ? "bg-[#FBBC04]/18 ring-inset ring-2 ring-[#FBBC04]"
                          : "bg-surface-container-low hover:bg-surface-container"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span
                          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                            active
                              ? "bg-[#FBBC04] text-[#2B1D00]"
                              : "bg-surface-container-lowest text-on-surface-variant"
                          }`}
                        >
                          <Icon className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            active
                              ? "bg-surface-container-lowest text-on-honey-container"
                              : "bg-honey-container text-on-honey-container"
                          }`}
                        >
                          {item.rewardBadge}
                        </span>
                      </div>

                      <div>
                        <p className="thai-safe text-xs font-semibold text-on-surface">
                          {isTh ? item.titleTh : item.titleEn}
                        </p>
                        <p className="thai-safe mt-1 text-[11px] leading-snug text-on-surface-variant">
                          {isTh ? item.descTh : item.descEn}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Step 2: Which page / area */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="fb-page"
                className="thai-safe text-xs font-semibold text-on-surface"
              >
                {isTh
                  ? "2. หน้าหรือส่วนที่เกี่ยวข้อง"
                  : "2. Related Page or Feature"}
              </label>
              <div className="relative">
                <select
                  id="fb-page"
                  name="page_context"
                  value={pageContext}
                  onChange={(e) => setPageContext(e.target.value)}
                  style={{
                    appearance: "none",
                    WebkitAppearance: "none",
                    MozAppearance: "none",
                  }}
                  className="m3e-select-clean thai-safe min-h-[48px] w-full rounded-[18px] bg-surface-container-low pl-4 pr-10 text-sm text-on-surface outline-none transition-colors focus:bg-surface-container-lowest focus:ring-inset focus:ring-2 focus:ring-[#FBBC04]"
                >
                  <option value="/hub">
                    {isTh
                      ? "หน้าฟีดหลัก & คิวช่วยดันคลิป (Buzz Hub)"
                      : "Buzz Hub & Waterfall Queue"}
                  </option>
                  <option value="/submit">
                    {isTh
                      ? "หน้าต่างส่งลิงก์ภารกิจ / คลังย้อนหลัง (Submit Mission)"
                      : "Submit Mission & Backlog Vault"}
                  </option>
                  <option value="/community">
                    {isTh
                      ? "หน้าตารางอันดับ 3 ระดับ & ทำเนียบ (Leaderboards & Community)"
                      : "3-Tier Leaderboards & Community"}
                  </option>
                  <option value="/inbox">
                    {isTh
                      ? "หน้ากล่อง Kudos & การมอบ Honey (Kudos Inbox)"
                      : "Kudos Inbox & Honey Awards"}
                  </option>
                  <option value="/profile">
                    {isTh
                      ? "หน้าโปรไฟล์ & ตราความสำเร็จ (Profile & Achievements)"
                      : "Profile & Achievements"}
                  </option>
                  <option value="other">
                    {isTh ? "อื่นๆ / ภาพรวมทั้งเว็บ" : "Other / General"}
                  </option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant stroke-[2]"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Step 3: Short Title */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="fb-title"
                className="thai-safe text-xs font-semibold text-on-surface"
              >
                {isTh
                  ? "3. หัวข้อสั้นๆ (สรุปปัญหาหรือไอเดีย)"
                  : "3. Short Summary Title"}
              </label>
              <input
                id="fb-title"
                name="title"
                ref={titleInputRef}
                type="text"
                required
                minLength={3}
                maxLength={120}
                enterKeyHint="next"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (titleError) setTitleError(null);
                }}
                aria-invalid={Boolean(titleError)}
                aria-describedby={titleError ? "fb-title-error" : undefined}
                placeholder={
                  isTh
                    ? "เช่น อยากให้มีตัวกรองคลิปตามมหาวิทยาลัย หรือ พบบัคปุ่ม..."
                    : "e.g. Add university filter on Wave Feed, or button issue on iPad..."
                }
                className={`thai-safe min-h-[48px] w-full rounded-[18px] bg-surface-container-low px-4 text-sm text-on-surface outline-none transition-colors placeholder:text-xs placeholder:text-on-surface-variant/65 focus:bg-surface-container-lowest ${
                  titleError
                    ? "ring-inset ring-2 ring-error"
                    : "focus:ring-inset focus:ring-2 focus:ring-[#FBBC04]"
                }`}
              />
              {titleError ? (
                <p
                  id="fb-title-error"
                  role="alert"
                  className="thai-safe px-1 text-xs font-medium text-error"
                >
                  {titleError}
                </p>
              ) : null}
            </div>

            {/* Step 4: Detailed Description */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="fb-details"
                  className="thai-safe text-xs font-semibold text-on-surface"
                >
                  {isTh
                    ? "4. รายละเอียด (ขั้นตอนที่เจอปัญหา หรือสิ่งที่อยากให้ปรับ)"
                    : "4. Details & Steps to Reproduce"}
                </label>
                <span className="tabular-nums text-xs text-muted">
                  {details.trim().length}/1500
                </span>
              </div>
              <textarea
                id="fb-details"
                name="details"
                ref={detailsRef}
                rows={4}
                required
                minLength={10}
                maxLength={1500}
                value={details}
                onChange={(e) => {
                  setDetails(e.target.value);
                  if (detailsError) setDetailsError(null);
                }}
                aria-invalid={Boolean(detailsError)}
                aria-describedby={detailsError ? "fb-details-error" : undefined}
                placeholder={
                  isTh
                    ? "อธิบายสิ่งที่เกิดขึ้น อุปกรณ์ที่ใช้ (เช่น iPad Safari / มือถือ) หรือไอเดียที่อยากเสนอ..."
                    : "Describe what happened, your device/browser, or how your proposed feature should work..."
                }
                className={`thai-safe w-full resize-y rounded-[18px] bg-surface-container-low p-4 text-sm text-on-surface outline-none transition-colors placeholder:text-xs placeholder:text-on-surface-variant/65 focus:bg-surface-container-lowest ${
                  detailsError
                    ? "ring-inset ring-2 ring-error"
                    : "focus:ring-inset focus:ring-2 focus:ring-[#FBBC04]"
                }`}
              />
              {detailsError ? (
                <p
                  id="fb-details-error"
                  role="alert"
                  className="thai-safe px-1 text-xs font-medium text-error"
                >
                  {detailsError}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-end pt-1">
              <button
                type="submit"
                disabled={isPending}
                aria-busy={isPending}
                className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-6 text-sm font-bold shadow-xs"
              >
                {isPending ? (
                  <ActionLoadingIndicator />
                ) : (
                  <Send className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                )}
                <span>
                  {isPending
                    ? isTh
                      ? "กำลังส่งรายงาน..."
                      : "Submitting..."
                    : isTh
                      ? "ส่งรายงานเพื่อรับคะแนนพิเศษ"
                      : "Submit Report for Admin Bounty"}
                </span>
              </button>
            </div>
          </form>
        </div>

        {/* Right: My Submitted Reports & Bounty Status */}
        <div className="lg:col-span-5">
          <div className="flex h-full flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="thai-safe text-base font-bold text-on-surface">
                {isTh
                  ? "ประวัติการแจ้งบัค & โบนัสของคุณ"
                  : "Your Submitted Reports & Bounties"}
              </h2>
              <span className="tabular-nums rounded-full bg-surface-container-low px-3 py-1 text-xs font-bold text-on-surface">
                {history.length}
              </span>
            </div>

            {history.length > 0 ? (
              <div className="flex flex-col gap-[3px]">
                {history.map((item, idx) => {
                  const isRewarded = item.status === "REWARDED";
                  return (
                    <article
                      key={item.feedback_id}
                      data-seg-pos={getSegPos(idx, history.length)}
                      className="m3e-segmented-tile flex flex-col gap-2 bg-surface-container-low p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-surface-container-lowest px-2.5 py-0.5 text-[10px] font-semibold text-on-surface">
                          {item.category}
                        </span>
                        {isRewarded ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-secondary-container px-2.5 py-0.5 text-[11px] font-semibold text-on-secondary-container">
                            <CheckCircle2
                              className="h-3 w-3 stroke-[2.2]"
                              aria-hidden="true"
                            />
                            <span>
                              {isTh ? "อนุมัติโบนัสแล้ว" : "Bounty Awarded"}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-honey-container px-2.5 py-0.5 text-[11px] font-semibold text-on-honey-container">
                            <Clock
                              className="h-3 w-3 stroke-[2]"
                              aria-hidden="true"
                            />
                            <span>
                              {isTh ? "รอแอดมินตรวจสอบ" : "Pending Review"}
                            </span>
                          </span>
                        )}
                      </div>

                      <p className="thai-safe text-sm font-semibold text-on-surface">
                        {item.title}
                      </p>
                      <p className="thai-safe line-clamp-3 text-xs text-on-surface-variant">
                        {item.details}
                      </p>

                      {isRewarded ? (
                        <div className="mt-1 flex flex-wrap items-center gap-2 rounded-[14px] bg-honey-container px-3 py-1.5 text-xs font-semibold text-on-honey-container">
                          <span className="inline-flex items-center gap-1">
                            <HoneyIcon className="h-3.5 w-3.5" />+
                            {item.bonus_honey_awarded} Honey
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <BuzzBoltIcon className="h-3.5 w-3.5" />+
                            {item.bonus_buzz_more_awarded} Buzz More
                          </span>
                        </div>
                      ) : null}

                      <span className="text-[11px] text-on-surface-variant/75">
                        {formatRelativeBangkok(item.created_at, locale)}
                      </span>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-[24px] bg-surface-container-low p-8 text-center">
                <M3eShapeMedallion
                  shape="4-leaf-clover"
                  size={48}
                  containerColor="var(--md-sys-color-surface-container-high)"
                  color="var(--md-sys-color-on-surface-variant)"
                >
                  <Bug className="h-5 w-5 stroke-[1.75]" />
                </M3eShapeMedallion>
                <p className="thai-safe text-sm font-semibold text-on-surface">
                  {isTh
                    ? "ยังไม่มีประวัติการส่งรายงาน"
                    : "No reports submitted yet"}
                </p>
                <p className="thai-safe max-w-xs text-xs text-muted">
                  {isTh
                    ? "ส่งรายงานบัคหรือไอเดียแรกของคุณ เพื่อปลดล็อกตราและรับแต้มพิเศษจากแอดมิน"
                    : "Submit your first bug report or idea to earn bonus points from the admin team."}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
