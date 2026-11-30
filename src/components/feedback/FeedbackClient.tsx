"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "@yusufceng1z/ding-react";
import {
  ArrowLeft,
  BookOpen,
  Bug,
  CheckCircle2,
  Clock,
  Lightbulb,
  Send,
  Sparkles,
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

  useEffect(() => {
    setHistory(mergeFeedbackWithLocalBackup(profile.uid, initialHistory));
  }, [profile.uid, initialHistory]);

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
      titleTh: "แจ้งบัคระบบ (Bug Report)",
      titleEn: "Bug Report",
      descTh: "พบปุ่มกดไม่ได้ Error หรือการคำนวณแต้มผิดพลาด",
      descEn: "Broken UI, unexpected errors, or score calculation issues",
      rewardBadge: "+3 Honey · +30 Buzz More",
      bonusPoints: 30,
      icon: Bug,
    },
    {
      id: "SUGGESTION",
      titleTh: "เสนอฟีเจอร์ใหม่ (Feature Idea)",
      titleEn: "Feature Suggestion",
      descTh: "ไอเดียระบบใหม่ที่ช่วยให้เพื่อน 500 คนซัพพอร์ตกันสนุกขึ้น",
      descEn: "New mechanics or tools to help 500 ambassadors connect",
      rewardBadge: "+2 Honey · +25 Buzz More",
      bonusPoints: 25,
      icon: Lightbulb,
    },
    {
      id: "UX_IDEA",
      titleTh: "ปรับปรุงหน้าจอ (UX / Design)",
      titleEn: "UX & Design Polish",
      descTh: "จุดที่ยังอ่านงงบนมือถือ/ไอแพด หรืออยากให้ใช้งานง่ายขึ้น",
      descEn: "Layout, mobile/iPad usability, or clarity improvements",
      rewardBadge: "+1 Honey · +15 Buzz More",
      bonusPoints: 15,
      icon: Wrench,
    },
  ];

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDetails = details.trim();

    if (cleanTitle.length < 3) {
      toast.warning(
        isTh
          ? "กรุณาระบุหัวข้อสั้นๆ อย่างน้อย 3 ตัวอักษร"
          : "Please enter a short title (at least 3 characters).",
      );
      return;
    }
    if (cleanDetails.length < 10) {
      toast.warning(
        isTh
          ? "กรุณาอธิบายรายละเอียดอย่างน้อย 10 ตัวอักษร"
          : "Please describe the details (at least 10 characters).",
      );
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
      toast.success(
        isTh
          ? `บันทึกข้อเสนอแนะเรียบร้อย (+${bonusPts} แต้มให้มหาลัยของคุณ)`
          : `Report saved (+${bonusPts} pts credited to your university)`,
        { duration: 5500 },
      );
    });
  }

  return (
    <div className="flex flex-col gap-6 pb-10">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/hub"
          className="taste-btn thai-safe inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4 stroke-[2]" aria-hidden="true" />
          <span>{isTh ? "กลับหน้า Buzz Hub" : "Back to Buzz Hub"}</span>
        </Link>

        <Link
          href="/guide"
          className="taste-btn thai-safe inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#1A73E8] hover:bg-[#F0F7FF]"
        >
          <BookOpen className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          <span>
            {isTh
              ? "อ่านคัมภีร์ขึ้นฟีด & นโยบายระบบ"
              : "Leader Playbook & Policies"}
          </span>
        </Link>
      </div>

      {/* Bounty Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#FBBC04]/60 bg-gradient-to-br from-[#FEF7E0] via-white to-[#F8FAFC] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0F172A] text-[#FBBC04]">
              <Sparkles className="h-6 w-6 stroke-[2]" aria-hidden="true" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FBBC04] px-3 py-0.5 text-[11px] font-bold text-[#451A03]">
                {isTh
                  ? "GSA Buzz Bug & Idea Bounty"
                  : "GSA Buzz Bug & Idea Bounty"}
              </span>
              <h1 className="thai-safe mt-1 text-xl font-extrabold tracking-tight text-[#0F172A] md:text-2xl">
                {isTh
                  ? "แจ้งบัคระบบ หรือเสนอแนะไอเดีย รับคะแนนพิเศษจากแอดมิน"
                  : "Report Bugs or Suggest Features for Admin Bonus Points"}
              </h1>
              <p className="thai-safe mt-1 max-w-2xl text-xs leading-relaxed text-[#475569]">
                {isTh
                  ? "ทุกข้อเสนอแนะและรายงานบัคที่ช่วยให้ GSA Buzz ใช้งานได้ดีขึ้น จะได้รับการตรวจสอบจากทีมแอดมิน พร้อมมอบโบนัส Honey (+1 ถึง +3) และแต้มมหาวิทยาลัย (+15 ถึง +30 Buzz More) เข้าบัญชีของคุณโดยตรง และปลดล็อกตราความสำเร็จ ‘นักล่าบัคและสถาปนิกแห่งรังผึ้ง’"
                  : "Every verified bug report or actionable feature suggestion earns direct Admin Bonus Honey (+1 to +3) and University Buzz More points (+15 to +30), plus unlocks the Hive Architect & Bug Hunter achievement badge."}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Submission Form */}
        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-5 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            {/* Step 1: Category Selection */}
            <div className="flex flex-col gap-2">
              <span className="thai-safe text-xs font-bold uppercase tracking-wider text-[#1A73E8]">
                {isTh
                  ? "1. เลือกประเภทสิ่งที่ต้องการแจ้ง"
                  : "1. Choose Report Category"}
              </span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {categories.map((item) => {
                  const Icon = item.icon;
                  const active = category === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCategory(item.id)}
                      className={`flex flex-col justify-between gap-2.5 rounded-2xl border p-3.5 text-left transition-all ${
                        active
                          ? "border-[#0F172A] bg-[#F8FAFC] ring-2 ring-[#0F172A]/10"
                          : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                            active
                              ? "bg-[#0F172A] text-[#FBBC04]"
                              : "bg-[#F1F5F9] text-[#475569]"
                          }`}
                        >
                          <Icon className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                        </div>
                        <span className="rounded-full bg-[#FEF7E0] px-2 py-0.5 text-[10px] font-bold text-[#9A4A00]">
                          {item.rewardBadge}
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
            </div>

            {/* Step 2: Which page / area */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="fb-page"
                className="thai-safe text-xs font-semibold text-[#0F172A]"
              >
                {isTh
                  ? "2. หน้าหรือส่วนที่เกี่ยวข้อง"
                  : "2. Related Page or Feature"}
              </label>
              <select
                id="fb-page"
                value={pageContext}
                onChange={(e) => setPageContext(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] outline-none focus:border-[#1A73E8]"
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
            </div>

            {/* Step 3: Short Title */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="fb-title"
                className="thai-safe text-xs font-semibold text-[#0F172A]"
              >
                {isTh
                  ? "3. หัวข้อสั้นๆ (สรุปปัญหาหรือไอเดีย)"
                  : "3. Short Summary Title"}
              </label>
              <input
                id="fb-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isTh
                    ? "เช่น อยากให้มีตัวกรองคลิปตามมหาวิทยาลัย หรือ พบบัคปุ่ม..."
                    : "e.g. Add university filter on Wave Feed, or button issue on iPad..."
                }
                className="thai-safe min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] outline-none placeholder:text-xs placeholder:text-[#94A3B8] focus:border-[#1A73E8]"
              />
            </div>

            {/* Step 4: Detailed Description */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="fb-details"
                  className="thai-safe text-xs font-semibold text-[#0F172A]"
                >
                  {isTh
                    ? "4. รายละเอียด (ขั้นตอนที่เจอปัญหา หรือสิ่งที่อยากให้ปรับ)"
                    : "4. Details & Steps to Reproduce"}
                </label>
                <span className="tabular-nums text-xs text-[#64748B]">
                  {details.trim().length}/1500
                </span>
              </div>
              <textarea
                id="fb-details"
                rows={4}
                maxLength={1500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={
                  isTh
                    ? "อธิบายสิ่งที่เกิดขึ้น อุปกรณ์ที่ใช้ (เช่น iPad Safari / มือถือ) หรือไอเดียที่อยากเสนอ..."
                    : "Describe what happened, your device/browser, or how your proposed feature should work..."
                }
                className="thai-safe w-full resize-none rounded-xl border border-[#CBD5E1] bg-white p-3.5 text-sm text-[#0F172A] outline-none placeholder:text-xs placeholder:text-[#94A3B8] focus:border-[#1A73E8]"
              />
            </div>

            <div className="flex items-center justify-end pt-1">
              <button
                type="submit"
                disabled={isPending}
                className="taste-btn thai-safe inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#1A73E8] px-6 text-xs font-bold text-white shadow-[0_2px_8px_rgba(26,115,232,0.25)] hover:bg-[#1557B0] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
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
          <div className="flex h-full flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                {isTh
                  ? "ประวัติการแจ้งบัค & โบนัสของคุณ"
                  : "Your Submitted Reports & Bounties"}
              </h2>
              <span className="tabular-nums rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-bold text-[#0F172A]">
                {history.length}
              </span>
            </div>

            {history.length > 0 ? (
              <div className="flex flex-col gap-3">
                {history.map((item) => {
                  const isRewarded = item.status === "REWARDED";
                  return (
                    <div
                      key={item.feedback_id}
                      className="flex flex-col gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#0F172A]">
                          {item.category}
                        </span>
                        {isRewarded ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-bold text-[#188038]">
                            <CheckCircle2
                              className="h-3 w-3 stroke-[2.2]"
                              aria-hidden="true"
                            />
                            <span>
                              {isTh ? "อนุมัติโบนัสแล้ว" : "Bounty Awarded"}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[11px] font-semibold text-[#9A4A00]">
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

                      <p className="thai-safe text-sm font-bold text-[#0F172A]">
                        {item.title}
                      </p>
                      <p className="thai-safe line-clamp-3 text-xs text-[#475569]">
                        {item.details}
                      </p>

                      {isRewarded ? (
                        <div className="mt-1 flex flex-wrap items-center gap-2 rounded-lg border border-[#FBBC04]/45 bg-[#FEF7E0] px-3 py-1.5 text-xs font-bold text-[#451A03]">
                          <span className="inline-flex items-center gap-1">
                            <HoneyIcon className="h-3.5 w-3.5" />+
                            {item.bonus_honey_awarded} Honey
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <BuzzBoltIcon className="h-3.5 w-3.5" />+
                            {item.bonus_buzz_more_awarded} Buzz More
                          </span>
                        </div>
                      ) : null}

                      <span className="text-[11px] text-[#94A3B8]">
                        {formatRelativeBangkok(item.created_at, locale)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center">
                <Bug
                  className="h-6 w-6 text-[#94A3B8] stroke-[1.75]"
                  aria-hidden="true"
                />
                <p className="thai-safe text-sm font-semibold text-[#0F172A]">
                  {isTh
                    ? "ยังไม่มีประวัติการส่งรายงาน"
                    : "No reports submitted yet"}
                </p>
                <p className="thai-safe max-w-xs text-xs text-[#64748B]">
                  {isTh
                    ? "ส่งรายงานบัคหรือไอเดียแรกของคุณด้านซ้าย เพื่อปลดล็อกตราความสำเร็จและลุ้นรับแต้มพิเศษจากแอดมิน!"
                    : "Submit your first bug report or idea on the left to earn bonus points from the admin team."}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
