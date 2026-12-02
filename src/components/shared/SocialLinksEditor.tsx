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
        <p className="thai-safe text-xs font-semibold text-on-surface">
          {t.social.sectionTitle}
        </p>
        <p className="thai-safe text-xs text-on-surface-variant">
          {t.social.sectionHint}
        </p>
      </div>

      {/* Existing links as BunPod connected tonal sub-list */}
      {value.length > 0 ? (
        <div className="flex flex-col gap-[3px]">
          {value.map((item, idx) => {
            const segRadius =
              value.length <= 1
                ? "rounded-[20px]"
                : idx === 0
                  ? "rounded-t-[20px] rounded-b-[6px]"
                  : idx === value.length - 1
                    ? "rounded-t-[6px] rounded-b-[20px]"
                    : "rounded-[6px]";

            return (
              <div
                key={`${item.platform}:${item.url}`}
                className={`m3e-segmented-tile flex items-center justify-between gap-3 bg-surface-container px-3.5 py-2.5 ${segRadius}`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[12px] bg-surface-container-lowest">
                    <PlatformIcon platform={item.platform} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-on-surface">
                      {getSocialPlatformLabel(item.platform)} · {item.handle}
                    </p>
                    <p className="truncate text-xs text-on-surface-variant">{item.url}</p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${getSocialPlatformLabel(item.platform)}`}
                  onClick={() => handleRemove(idx)}
                  className="m3e-morph-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-error-container hover:text-on-error-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error"
                >
                  <Trash2 className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Add new platform link in borderless M3E tonal dock */}
      {canAddMore ? (
        <div className="flex flex-col gap-2.5 rounded-[22px] bg-surface-container p-3.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Platform">
            {SOCIAL_PLATFORMS.map((plat) => {
              const active = selectedPlatform === plat.id;
              return (
                <button
                  key={plat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedPlatform(plat.id);
                    setDraftError(null);
                  }}
                  className={`m3e-morph-pill inline-flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    active
                      ? "rounded-[24px] bg-primary text-on-primary"
                      : "rounded-[12px] bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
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
              className="min-h-[44px] flex-1 rounded-[16px] border border-outline-variant bg-surface-container-lowest px-3.5 text-base text-on-surface outline-none placeholder:text-xs placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <button
              type="button"
              onClick={handleAdd}
              className="m3e-morph-pill inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[24px] bg-primary-container px-4 text-sm font-semibold text-on-primary-container hover:bg-primary hover:text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Plus className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              <span>{t.social.addLink}</span>
            </button>
          </div>
          {draftError ? (
            <p className="thai-safe text-xs text-error">{draftError}</p>
          ) : null}
        </div>
      ) : (
        <p className="thai-safe text-xs text-on-surface-variant">{t.social.limitHint}</p>
      )}
    </div>
  );
}
