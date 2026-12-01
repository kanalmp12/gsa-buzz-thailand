"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Building2, Check, ChevronDown } from "lucide-react";
import {
  filterUniversities,
  findUniversityEntry,
  type ThaiUniversityEntry,
} from "@/lib/universities";
import { useLocale } from "@/components/i18n/LocaleContext";

interface UniversityComboboxProps {
  value: string;
  onChange: (next: string) => void;
  onBlur?: () => void;
  error?: string | null;
  label?: string;
  hint?: string;
}

export function UniversityCombobox({
  value,
  onChange,
  onBlur,
  error,
  label,
  hint,
}: UniversityComboboxProps) {
  const { locale, t } = useLocale();
  const inputId = useId();
  const listId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const matches = useMemo(() => filterUniversities(value).slice(0, 40), [value]);
  const exactEntry = useMemo(() => findUniversityEntry(value), [value]);

  function selectEntry(entry: ThaiUniversityEntry) {
    const canonical = locale === "th" ? `${entry.nameTh} (${entry.abbrEn})` : `${entry.nameEn} (${entry.abbrEn})`;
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
          className="thai-safe text-xs font-medium text-[#575752]"
        >
          {label}
        </label>
      ) : null}

      <div className="relative flex items-center">
        <Building2
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7A7A74] stroke-[1.5]"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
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
          className={`thai-safe min-h-[48px] w-full rounded-xl border bg-white pl-10 pr-10 text-base text-[#1A1A18] outline-none transition-colors placeholder:text-[#7A7A74] ${
            error
              ? "border-[#D93025] focus:border-[#D93025]"
              : "border-[rgba(26,26,24,0.16)] focus:border-[#1A73E8]"
          }`}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle university suggestions"
          onClick={() => setIsOpen((prev) => !prev)}
          className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-lg text-[#575752] hover:bg-[#F1F1EE]"
        >
          <ChevronDown className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
        </button>
      </div>

      {isOpen ? (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%-16px)] z-50 max-h-60 overflow-y-auto rounded-xl border border-[rgba(26,26,24,0.12)] bg-white p-1.5 shadow-md"
        >
          {value.trim().length >= 2 && !exactEntry ? (
            <button
              type="button"
              role="option"
              aria-selected={true}
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(value.trim());
                setIsOpen(false);
              }}
              className="mb-1 flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg bg-[#E8F0FE] px-3 py-2 text-left transition-colors hover:bg-[#D2E3FC]"
            >
              <div className="min-w-0">
                <p className="thai-safe truncate text-sm font-medium text-[#174EA6]">
                  {locale === "th"
                    ? `ใช้ชื่อสถาบันนี้: ${value.trim()}`
                    : `Use custom university: ${value.trim()}`}
                </p>
                <p className="thai-safe truncate text-xs text-[#174EA6]/80">
                  {locale === "th"
                    ? "มหาวิทยาลัยต่างประเทศ / สถาบันนอกรายการ"
                    : "Overseas / custom institution"}
                </p>
              </div>
              <Check
                className="h-4 w-4 shrink-0 text-[#1A73E8] stroke-[1.75]"
                aria-hidden="true"
              />
            </button>
          ) : null}

          {matches.length > 0 ? (
            matches.map((entry, idx) => {
              const isSelected = exactEntry?.nameTh === entry.nameTh;
              return (
                <button
                  key={entry.nameTh}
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
                    <p className="thai-safe truncate text-sm font-medium text-[#1A1A18]">
                      {locale === "th" ? entry.nameTh : entry.nameEn}
                    </p>
                    <p className="thai-safe truncate text-xs text-[#575752]">
                      {entry.abbrEn} · {entry.abbrTh} ·{" "}
                      {locale === "th" ? entry.nameEn : entry.nameTh}
                    </p>
                  </div>
                  {isSelected ? (
                    <Check
                      className="h-4 w-4 shrink-0 text-[#1A73E8] stroke-[1.75]"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })
          ) : value.trim().length < 2 ? (
            <p className="thai-safe px-3 py-2 text-xs text-[#575752]">
              {locale === "th"
                ? "พิมพ์ชื่อมหาลัยไทย หรือพิมพ์ชื่อมหาลัยต่างประเทศเองได้เลย (เช่น NUS, UCL, Waseda)"
                : "Type a Thai or overseas university name (e.g. NUS, UCL, Waseda)"}
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p className="thai-safe text-xs text-[#D93025]">{error}</p>
      ) : hint ? (
        <p className="thai-safe text-xs text-[#575752]">{hint}</p>
      ) : null}
    </div>
  );
}
