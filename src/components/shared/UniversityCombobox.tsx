"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Building2, Check, ChevronDown, Send } from "lucide-react";
import { toast } from "@yusufceng1z/ding-react";
import { requestMissingUniversityAction } from "@/app/actions";
import {
  filterUniversities,
  findUniversityEntry,
  getCanonicalUniversityLabel,
  type ThaiUniversityEntry,
  type UniversityFilterGroup,
} from "@/lib/universities";
import { useLocale } from "@/components/i18n/LocaleContext";

interface UniversityComboboxProps {
  value: string;
  onChange: (next: string) => void;
  onBlur?: () => void;
  error?: string | null;
  label?: string;
  hint?: string;
  allowRequestMissing?: boolean;
}

export function UniversityCombobox({
  value,
  onChange,
  onBlur,
  error,
  label,
  hint,
  allowRequestMissing = true,
}: UniversityComboboxProps) {
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const inputId = useId();
  const listId = useId();
  const hintId = useId();
  const errorId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [group, setGroup] = useState<UniversityFilterGroup>("all");

  // Optional missing-institution request drawer (keeps leaderboard 100% verified)
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [reqName, setReqName] = useState("");
  const [reqType, setReqType] = useState("");
  const [reqNote, setReqNote] = useState("");
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqSubmitted, setReqSubmitted] = useState(false);

  const matches = useMemo(
    () => filterUniversities(value, group).slice(0, 50),
    [value, group],
  );
  const exactEntry = useMemo(() => findUniversityEntry(value), [value]);

  function selectEntry(entry: ThaiUniversityEntry) {
    const canonical = getCanonicalUniversityLabel(entry, locale);
    onChange(canonical);
    setIsOpen(false);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (!isOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setIsOpen(true);
      return;
    }
    if (!isOpen || matches.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % matches.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + matches.length) % matches.length);
    } else if (e.key === "Enter" && matches[activeIndex]) {
      e.preventDefault();
      selectEntry(matches[activeIndex]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  }

  async function handleSubmitMissingRequest() {
    if (reqSubmitting) return;
    setReqSubmitting(true);
    try {
      const res = await requestMissingUniversityAction({
        institution_name: reqName || value.trim(),
        country_or_type: reqType,
        note: reqNote,
      });
      if (!res.ok) {
        toast.warning(res.error ?? (isTh ? "ส่งคำขอไม่สำเร็จ" : "Request failed"));
        return;
      }
      setReqSubmitted(true);
      toast.success(
        isTh
          ? "ส่งคำขอเพิ่มสถาบันให้แอดมินตรวจสอบแล้ว"
          : "Institution request sent to admin for verification",
      );
    } finally {
      setReqSubmitting(false);
    }
  }

  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col gap-1.5"
      onBlur={(e) => {
        if (!containerRef.current?.contains(e.relatedTarget as Node | null)) {
          setIsOpen(false);
          onBlur?.();
        }
      }}
    >
      {label ? (
        <label
          htmlFor={inputId}
          className="thai-safe text-xs font-medium text-on-surface-variant"
        >
          {label}
        </label>
      ) : null}

      {/* Format hint above input so mobile keyboards & dropdowns never cover it */}
      {hint ? (
        <p id={hintId} className="thai-safe text-xs text-[#64748B]">
          {hint}
        </p>
      ) : null}

      <div className="relative flex items-center">
        <Building2
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted stroke-[1.5]"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={error ? "true" : "false"}
          aria-describedby={describedBy || undefined}
          value={value}
          maxLength={120}
          onFocus={() => {
            setIsOpen(true);
            setActiveIndex(0);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={t.university.placeholder}
          className={`thai-safe min-h-[48px] w-full rounded-[16px] border bg-surface-container-low pl-10 pr-10 text-base text-on-surface outline-none transition-colors placeholder:text-muted focus:bg-surface-container-lowest focus:ring-2 ${
            error
              ? "border-[#D93025] focus:border-[#D93025]"
              : exactEntry
                ? "border-[#188038] focus:border-[#188038]"
                : "border-[rgba(26,26,24,0.16)] focus:border-[#1A73E8]"
          }`}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle verified institution list"
          onClick={() => setIsOpen((prev) => !prev)}
          className="m3e-morph-pill absolute right-2 flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container"
        >
          <ChevronDown className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
        </button>
      </div>

      {isOpen ? (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 flex max-h-72 flex-col overflow-hidden rounded-xl border border-[rgba(26,26,24,0.12)] bg-white shadow-lg"
        >
          {/* Category Filter Bar */}
          <div
            className="flex shrink-0 flex-wrap gap-1 border-b border-[rgba(26,26,24,0.08)] bg-[#F8FAFC] p-1.5"
            onMouseDown={(e) => e.preventDefault()}
          >
            {(
              [
                { id: "all" as const, label: isTh ? "ทั้งหมด" : "All" },
                { id: "thai" as const, label: isTh ? "มหาลัยไทย" : "Thai Uni" },
                { id: "vocational" as const, label: isTh ? "อาชีวะ/เทคนิค" : "Vocational" },
                { id: "overseas" as const, label: isTh ? "ต่างประเทศ" : "Overseas" },
              ]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setGroup(tab.id);
                  setActiveIndex(0);
                }}
                className={`thai-safe min-h-[28px] cursor-pointer rounded-lg px-2.5 text-[11px] font-medium transition-colors ${
                  group === tab.id
                    ? "bg-[#0F172A] text-white"
                    : "text-[#475569] hover:bg-[#E2E8F0]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-1.5">
            {matches.length > 0 ? (
              matches.map((entry, idx) => {
                const isSelected = exactEntry?.abbrEn === entry.abbrEn;
                const badge =
                  entry.category === "overseas"
                    ? isTh
                      ? "ต่างประเทศ"
                      : "Overseas"
                    : entry.category === "vocational"
                      ? isTh
                        ? "อาชีวะ/เทคนิค"
                        : "Technical"
                      : null;
                return (
                  <button
                    key={entry.abbrEn}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectEntry(entry);
                    }}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors ${
                      idx === activeIndex
                        ? "bg-[#F1F1EE]"
                        : "hover:bg-[#F7F7F5]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="thai-safe truncate text-sm font-medium text-[#1A1A18]">
                          {entry.category === "overseas"
                            ? entry.nameEn
                            : locale === "th"
                              ? entry.nameTh
                              : entry.nameEn}
                        </p>
                        {badge ? (
                          <span className="thai-safe shrink-0 rounded bg-[#E8F0FE] px-1.5 py-0.5 text-[10px] font-medium text-[#174EA6]">
                            {badge}
                          </span>
                        ) : null}
                      </div>
                      <p className="thai-safe truncate text-xs text-[#575752]">
                        {entry.abbrEn} · {entry.abbrTh}
                        {entry.category !== "overseas"
                          ? ` · ${locale === "th" ? entry.nameEn : entry.nameTh}`
                          : ""}
                      </p>
                    </div>
                    {isSelected ? (
                      <Check
                        className="h-4 w-4 shrink-0 text-[#188038] stroke-[2]"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })
            ) : (
              <div className="flex flex-col gap-2 px-3 py-3 text-xs text-[#575752]">
                <p className="thai-safe font-medium text-[#0F172A]">
                  {isTh
                    ? "ไม่พบสถาบันนี้ในรายชื่อที่รับรอง"
                    : "No verified institution matched your search"}
                </p>
                <p className="thai-safe text-[#64748B]">
                  {isTh
                    ? "เพื่อป้องกันชื่อมหาลัยปลอม ระบบอนุญาตให้เลือกเฉพาะสถาบันที่มีอยู่จริงจากรายการเท่านั้น ลองค้นด้วยชื่อภาษาอังกฤษหรือตัวย่อ"
                    : "To prevent fake campuses, only verified institutions may be selected. Try searching the English name or abbreviation."}
                </p>
                {allowRequestMissing ? (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setReqName(value.trim());
                      setShowRequestForm(true);
                      setIsOpen(false);
                    }}
                    className="thai-safe mt-1 inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg bg-[#E8F0FE] px-3 py-1.5 text-xs font-semibold text-[#174EA6] hover:bg-[#D2E3FC]"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isTh
                        ? "ส่งคำขอให้แอดมินเพิ่มสถาบันจริงของคุณ"
                        : "Request admin to add your real institution"}
                    </span>
                  </button>
                ) : null}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {error ? (
        <p id={errorId} className="thai-safe text-xs font-medium text-[#D93025]">
          {error}
        </p>
      ) : exactEntry ? (
        <p className="thai-safe flex items-center gap-1 text-xs font-medium text-[#188038]">
          <Check className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
          <span>
            {isTh
              ? `ยืนยันสถาบันในระบบแล้ว: ${getCanonicalUniversityLabel(exactEntry, locale)}`
              : `Verified institution: ${getCanonicalUniversityLabel(exactEntry, locale)}`}
          </span>
        </p>
      ) : null}

      {allowRequestMissing && showRequestForm ? (
        <div className="mt-1 flex flex-col gap-2.5 rounded-xl border border-[#1A73E8]/30 bg-[#F8FAFC] p-3.5">
          {reqSubmitted ? (
            <p className="thai-safe text-xs font-medium text-[#188038]">
              {isTh
                ? "รับคำขอเพิ่มสถาบันเรียบร้อยแล้ว แอดมินจะตรวจสอบความถูกต้องและเพิ่มเข้าในรายการให้โดยเร็วที่สุด"
                : "Request received! An admin will verify and add your institution shortly."}
            </p>
          ) : (
            <>
              <p className="thai-safe text-xs font-semibold text-[#0F172A]">
                {isTh
                  ? "ส่งคำขอเพิ่มสถาบันการศึกษาจริง (ผ่านการตรวจสอบโดยแอดมิน)"
                  : "Request to add an accredited institution"}
              </p>
              <input
                type="text"
                value={reqName}
                onChange={(e) => setReqName(e.target.value)}
                placeholder={
                  isTh
                    ? "ชื่อเต็มของสถาบัน (ไทยหรืออังกฤษ)"
                    : "Full official institution name"
                }
                maxLength={120}
                className="thai-safe min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#1A73E8]"
              />
              <input
                type="text"
                value={reqType}
                onChange={(e) => setReqType(e.target.value)}
                placeholder={
                  isTh
                    ? "ประเทศ / ประเภท (เช่น วิทยาลัยเทคนิคไทย หรือ อังกฤษ / ญี่ปุ่น)"
                    : "Country or institution type"
                }
                maxLength={80}
                className="thai-safe min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#1A73E8]"
              />
              <input
                type="text"
                value={reqNote}
                onChange={(e) => setReqNote(e.target.value)}
                placeholder={
                  isTh
                    ? "เว็บไซต์ทางการของสถาบัน (ถ้ามี)"
                    : "Official website URL (optional)"
                }
                maxLength={200}
                className="thai-safe min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#1A73E8]"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRequestForm(false)}
                  className="thai-safe min-h-[36px] cursor-pointer rounded-lg px-3 text-xs text-[#64748B] hover:bg-[#E2E8F0]"
                >
                  {isTh ? "ยกเลิก" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={reqSubmitting}
                  onClick={() => void handleSubmitMissingRequest()}
                  className="thai-safe min-h-[36px] cursor-pointer rounded-lg bg-[#1A73E8] px-3.5 text-xs font-semibold text-white hover:bg-[#1557B0] disabled:opacity-50"
                >
                  {reqSubmitting
                    ? isTh
                      ? "กำลังส่ง..."
                      : "Sending..."
                    : isTh
                      ? "ส่งคำขอเพิ่มสถาบัน"
                      : "Submit request"}
                </button>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
