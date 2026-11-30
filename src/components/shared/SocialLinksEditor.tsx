"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { useLocale } from "@/components/i18n/LocaleContext";
import {
  SOCIAL_PLATFORMS,
  detectSocialPlatformFromUrl,
  getSocialPlatformLabel,
  normalizeSocialLink,
} from "@/lib/social";
import type { SocialLinkItem, SocialPlatform } from "@/types/buzz";

interface SocialLinksEditorProps {
  value: SocialLinkItem[];
  onChange: (next: SocialLinkItem[]) => void;
}

export function SocialLinksEditor({ value, onChange }: SocialLinksEditorProps) {
  const { t } = useLocale();
  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform>("tiktok");
  const [draftInput, setDraftInput] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);

  const canAddMore = value.length < 6;

  function handleDraftChange(raw: string) {
    setDraftInput(raw);
    setDraftError(null);
    if (/^https?:\/\//i.test(raw.trim())) {
      const detected = detectSocialPlatformFromUrl(raw);
      if (detected !== "other") {
        setSelectedPlatform(detected);
      }
    }
  }

  function handleAdd() {
    if (!canAddMore) return;
    const normalized = normalizeSocialLink(selectedPlatform, draftInput);
    if (!normalized) {
      setDraftError(t.social.invalidHint);
      return;
    }

    const exists = value.some(
      (item) =>
        item.platform === normalized.platform &&
        item.url.toLowerCase() === normalized.url.toLowerCase(),
    );
    if (!exists) {
      onChange([...value, normalized]);
    }
    setDraftInput("");
    setDraftError(null);
  }

  function handleRemove(index: number) {
    onChange(value.filter((_, idx) => idx !== index));
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="thai-safe text-xs font-medium text-[#1A1A18]">
          {t.social.sectionTitle}
        </p>
        <p className="thai-safe text-xs text-[#575752]">
          {t.social.sectionHint}
        </p>
      </div>

      {/* Existing links */}
      {value.length > 0 ? (
        <div className="flex flex-col gap-2">
          {value.map((item, idx) => (
            <div
              key={`${item.platform}:${item.url}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white border border-[rgba(26,26,24,0.08)]">
                  <PlatformIcon platform={item.platform} className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#1A1A18]">
                    {getSocialPlatformLabel(item.platform)} · {item.handle}
                  </p>
                  <p className="truncate text-xs text-[#575752]">{item.url}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label={`Remove ${getSocialPlatformLabel(item.platform)}`}
                onClick={() => handleRemove(idx)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#575752] transition-colors hover:bg-[#EFEFEA] hover:text-[#D93025]"
              >
                <Trash2 className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {/* Add new platform link */}
      {canAddMore ? (
        <div className="flex flex-col gap-2 rounded-xl border border-[rgba(26,26,24,0.1)] bg-white p-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Platform">
            {SOCIAL_PLATFORMS.map((plat) => {
              const active = selectedPlatform === plat.id;
              return (
                <button
                  key={plat.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlatform(plat.id);
                    setDraftError(null);
                  }}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-[#1A73E8] bg-[#E8F0FE] text-[#174EA6]"
                      : "border-[rgba(26,26,24,0.1)] bg-[#F7F7F5] text-[#575752] hover:text-[#1A1A18]"
                  }`}
                >
                  <PlatformIcon platform={plat.id} className="h-3.5 w-3.5" />
                  <span>{plat.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={draftInput}
              onChange={(e) => handleDraftChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              placeholder={`${t.social.inputPlaceholderPrefix} (${getSocialPlatformLabel(selectedPlatform)})`}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="min-h-[44px] flex-1 rounded-xl border border-[rgba(26,26,24,0.16)] bg-[#F7F7F5] px-3 text-base text-[#1A1A18] outline-none placeholder:text-xs placeholder:text-[#7A7A74] focus:border-[#1A73E8] focus:bg-white"
            />
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[rgba(26,26,24,0.14)] bg-[#F7F7F5] px-4 text-sm font-medium text-[#1A1A18] transition-colors hover:bg-[#EFEFEA]"
            >
              <Plus className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
              <span>{t.social.addLink}</span>
            </button>
          </div>
          {draftError ? (
            <p className="thai-safe text-xs text-[#D93025]">{draftError}</p>
          ) : null}
        </div>
      ) : (
        <p className="thai-safe text-xs text-[#575752]">{t.social.limitHint}</p>
      )}
    </div>
  );
}
