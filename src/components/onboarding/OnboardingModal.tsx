"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "@yusufceng1z/ding-react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  Search,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { completeOnboardingAction } from "@/app/actions";
import { GSA_ID_REGEX, normalizeGsaId } from "@/lib/buzz";
import {
  OFFICIAL_GSA_SOURCE_URL,
  lookupOfficialGsa,
} from "@/lib/gsa-roster";
import {
  clearPendingHuntCode,
  getPendingHuntCode,
} from "@/lib/local-backup";
import {
  SOCIAL_PLATFORMS,
  detectSocialPlatformFromUrl,
  getSocialPlatformLabel,
  normalizeSocialLink,
  sanitizeSocialLinks,
} from "@/lib/social";
import {
  filterUniversities,
  findUniversityEntry,
  formatUniversityCompact,
  type ThaiUniversityEntry,
} from "@/lib/universities";
import type { SocialLinkItem, SocialPlatform } from "@/types/buzz";
import { LocaleSwitcher, useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { useModalPresence } from "@/components/shell/SnackbarContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";

type OnboardingStep = 0 | 1 | 2 | 3;

export function OnboardingModal() {
  const { profile, setProfile, refreshAppData } = useAppShell();
  const { locale, t } = useLocale();
  const open = !profile.gsa_id;

  useModalPresence("onboarding-modal", open);

  const titleId = useId();
  const gsaInputRef = useRef<HTMLInputElement | null>(null);
  const nicknameInputRef = useRef<HTMLInputElement | null>(null);
  const universityInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<OnboardingStep>(0);
  const [direction, setDirection] = useState<"forward" | "back">("forward");

  const [gsaId, setGsaId] = useState("");
  const [pendingHuntCode, setPendingHuntCodeState] = useState<string | null>(null);
  const [nickname, setNickname] = useState(profile.nickname ?? "");
  const [university, setUniversity] = useState(profile.university ?? "");
  const [socialLinks, setSocialLinks] = useState<SocialLinkItem[]>(() =>
    sanitizeSocialLinks(profile.social_links, profile.social_handle),
  );

  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform>("tiktok");
  const [draftSocialInput, setDraftSocialInput] = useState("");
  const [draftSocialError, setDraftSocialError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    const hunt = getPendingHuntCode();
    if (hunt) setPendingHuntCodeState(hunt);
  }, [open]);

  useEffect(() => {
    if (step > 0 && pendingHuntCode) {
      clearPendingHuntCode();
    }
  }, [step, pendingHuntCode]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      if (step === 0) gsaInputRef.current?.focus();
      else if (step === 1) nicknameInputRef.current?.focus();
      else if (step === 2) universityInputRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [open, step]);

  const normalizedGsa = normalizeGsaId(gsaId);
  const startsWithPrefix = normalizedGsa.startsWith("GSATHB");
  const matchesFullPattern = GSA_ID_REGEX.test(normalizedGsa);
  const officialGsaMatch = matchesFullPattern
    ? lookupOfficialGsa(normalizedGsa)
    : null;

  const cleanNickname = nickname.trim();
  const isNicknameValid = cleanNickname.length >= 1 && cleanNickname.length <= 40;

  const cleanUniversity = university.trim();
  const isUniversityValid =
    cleanUniversity.length >= 2 && cleanUniversity.length <= 120;

  const universityMatches = useMemo(
    () => filterUniversities(university),
    [university],
  );
  const selectedUniversityEntry = useMemo(
    () => findUniversityEntry(university),
    [university],
  );

  const canAdvance =
    step === 0
      ? Boolean(officialGsaMatch)
      : step === 1
        ? isNicknameValid
        : step === 2
          ? isUniversityValid
          : true;

  function goToStep(next: OnboardingStep, dir: "forward" | "back") {
    setDirection(dir);
    setStep(next);
  }

  function handleBack() {
    if (isPending || step === 0) return;
    goToStep((step - 1) as OnboardingStep, "back");
  }

  function handleContinue() {
    if (isPending) return;

    if (step === 0) {
      if (!normalizedGsa) {
        toast.warning(t.onboarding.errGsaEmpty, { duration: 4000 });
        return;
      }
      if (!matchesFullPattern) {
        toast.warning(t.onboarding.errGsaFormat, { duration: 4000 });
        return;
      }
      if (!officialGsaMatch) {
        toast.warning(t.onboarding.gsaNotFoundError, { duration: 4500 });
        return;
      }
      goToStep(1, "forward");
      return;
    }

    if (step === 1) {
      if (!isNicknameValid) {
        toast.warning(t.onboarding.errNickname, { duration: 4000 });
        return;
      }
      goToStep(2, "forward");
      return;
    }

    if (step === 2) {
      if (!isUniversityValid) {
        toast.warning(t.onboarding.errUniversity, { duration: 4000 });
        return;
      }
      goToStep(3, "forward");
      return;
    }

    handleSave(false);
  }

  function handleSelectUniversity(entry: ThaiUniversityEntry) {
    const canonical =
      locale === "th"
        ? `${entry.nameTh} (${entry.abbrEn})`
        : `${entry.nameEn} (${entry.abbrEn})`;
    setUniversity(canonical);
  }

  function handleDraftSocialChange(raw: string) {
    setDraftSocialInput(raw);
    setDraftSocialError(null);
    if (/^https?:\/\//i.test(raw.trim())) {
      const detected = detectSocialPlatformFromUrl(raw);
      if (detected !== "other") {
        setSelectedPlatform(detected);
      }
    }
  }

  function appendSocialLink(item: SocialLinkItem, list: SocialLinkItem[]) {
    const exists = list.some(
      (existing) =>
        existing.platform === item.platform &&
        existing.url.toLowerCase() === item.url.toLowerCase(),
    );
    if (exists || list.length >= 6) return list;
    return [...list, item];
  }

  function handleAddSocial() {
    if (socialLinks.length >= 6) return;
    const normalized = normalizeSocialLink(selectedPlatform, draftSocialInput);
    if (!normalized) {
      setDraftSocialError(t.social.invalidHint);
      return;
    }
    setSocialLinks((prev) => appendSocialLink(normalized, prev));
    setDraftSocialInput("");
    setDraftSocialError(null);
  }

  function handleSave(skipDraft: boolean) {
    if (isPending) return;
    if (!matchesFullPattern) {
      goToStep(0, "back");
      toast.warning(t.onboarding.errGsaFormat, { duration: 4500 });
      return;
    }
    if (!officialGsaMatch) {
      goToStep(0, "back");
      toast.warning(t.onboarding.gsaNotFoundError, { duration: 4500 });
      return;
    }
    if (!isNicknameValid) {
      goToStep(1, "back");
      toast.warning(t.onboarding.errNickname, { duration: 4500 });
      return;
    }
    if (!isUniversityValid) {
      goToStep(2, "back");
      toast.warning(t.onboarding.errUniversity, { duration: 4500 });
      return;
    }

    let finalSocialLinks = socialLinks;
    if (!skipDraft && draftSocialInput.trim()) {
      const parsed = normalizeSocialLink(selectedPlatform, draftSocialInput);
      if (!parsed) {
        setDraftSocialError(t.social.invalidHint);
        return;
      }
      finalSocialLinks = appendSocialLink(parsed, socialLinks);
      setSocialLinks(finalSocialLinks);
      setDraftSocialInput("");
      setDraftSocialError(null);
    }

    startTransition(async () => {
      const savePromise = completeOnboardingAction({
        gsa_id: normalizedGsa,
        nickname: cleanNickname,
        university: cleanUniversity,
        social_links: finalSocialLinks,
      }).then((result) => {
        if (!result.ok || !result.data) {
          throw new Error(result.error ?? t.onboarding.errorTitle);
        }
        return result.data;
      });

      try {
        const savedProfile = await toast.promise(savePromise, {
          loading: t.onboarding.savingButton,
          success: t.onboarding.successToast,
          error: (err) =>
            err instanceof Error ? err.message : t.onboarding.errorTitle,
        });
        setProfile(savedProfile);
        refreshAppData();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        if (/gsa|gsathb/i.test(msg)) {
          goToStep(0, "back");
        }
      }
    });
  }

  if (!open) return null;

  const stepMeta: Record<OnboardingStep, { title: string; subtitle: string }> = {
    0: {
      title: t.onboarding.stepGsaTitle,
      subtitle: t.onboarding.stepGsaSubtitle,
    },
    1: {
      title: t.onboarding.stepNicknameTitle,
      subtitle: t.onboarding.stepNicknameSubtitle,
    },
    2: {
      title: t.onboarding.stepUniTitle,
      subtitle: t.onboarding.stepUniSubtitle,
    },
    3: {
      title: t.onboarding.stepSocialTitle,
      subtitle: t.onboarding.stepSocialSubtitle,
    },
  };

  const compactUni = formatUniversityCompact(cleanUniversity, locale);
  const stepperItems: Array<{
    index: OnboardingStep;
    label: string;
    preview: string | null;
  }> = [
    {
      index: 0,
      label: t.onboarding.stepLabelGsa,
      preview: officialGsaMatch
        ? `${officialGsaMatch.gsaId} · ${officialGsaMatch.fullName}`
        : normalizedGsa || null,
    },
    {
      index: 1,
      label: t.onboarding.stepLabelNickname,
      preview: cleanNickname || null,
    },
    {
      index: 2,
      label: t.onboarding.stepLabelUniversity,
      preview: compactUni || cleanUniversity || null,
    },
    {
      index: 3,
      label: t.onboarding.stepLabelSocials,
      preview:
        socialLinks.length > 0
          ? locale === "th"
            ? `${socialLinks.length} ช่องทาง`
            : `${socialLinks.length} linked`
          : null,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F5F5F5] text-[#161823] md:bg-[rgba(22,24,35,0.45)] md:p-6 md:backdrop-blur-[2px]"
    >
      <div className="flex h-full w-full flex-col overflow-hidden bg-[#F5F5F5] md:h-[min(720px,90dvh)] md:max-w-[460px] md:rounded-[28px] md:shadow-[0_16px_48px_rgba(22,24,35,0.16)] md:ring-1 md:ring-[rgba(22,24,35,0.08)] lg:grid lg:h-[min(640px,88dvh)] lg:max-w-[920px] lg:grid-cols-12 lg:bg-white">
        {/* Desktop Left Dark Stepper Rail (>= 1024px) */}
        <aside className="hidden lg:col-span-5 lg:flex lg:flex-col lg:justify-between lg:bg-[#161823] lg:p-8 lg:text-white">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[rgba(255,255,255,0.1)]">
                <Zap className="h-4 w-4 text-[#FE2C55] stroke-[2.2]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-tight text-white">
                  {t.brand.name}
                </p>
                <p className="text-xs text-[#9C9EA6]">{t.brand.batch}</p>
              </div>
            </div>

            <div>
              <h3 className="thai-safe text-xl font-bold leading-snug text-white">
                {t.onboarding.title}
              </h3>
              <p className="thai-safe mt-1.5 text-xs leading-relaxed text-[#A0A2AA]">
                {t.onboarding.subtitle}
              </p>
            </div>

            <nav aria-label="Onboarding steps" className="flex flex-col gap-2 pt-1">
              {stepperItems.map((item) => {
                const isDone = item.index < step;
                const isCurrent = item.index === step;
                return (
                  <button
                    key={item.index}
                    type="button"
                    disabled={!isDone || isPending}
                    onClick={() => {
                      if (isDone && !isPending) {
                        goToStep(item.index, "back");
                      }
                    }}
                    className={`flex items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      isCurrent
                        ? "bg-[rgba(255,255,255,0.09)]"
                        : isDone
                          ? "cursor-pointer hover:bg-[rgba(255,255,255,0.05)]"
                          : "cursor-default opacity-55"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        isDone
                          ? "bg-[#14B86E] text-white"
                          : isCurrent
                            ? "bg-[#FE2C55] text-white"
                            : "border border-[rgba(255,255,255,0.28)] text-[#A0A2AA]"
                      }`}
                    >
                      {isDone ? (
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                      ) : (
                        item.index + 1
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`thai-safe text-sm ${
                          isCurrent || isDone
                            ? "font-semibold text-white"
                            : "font-medium text-[#A0A2AA]"
                        }`}
                      >
                        {item.label}
                      </p>
                      {item.preview ? (
                        <p className="thai-safe truncate pt-0.5 text-xs text-[#9C9EA6]">
                          {item.preview}
                        </p>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col gap-3 border-t border-[rgba(255,255,255,0.1)] pt-5">
            <div className="flex items-center justify-between gap-2">
              <LocaleSwitcher compact />
              <span className="tabular-nums text-xs text-[#9C9EA6]">
                {step + 1} / 4
              </span>
            </div>
            <p className="thai-safe text-xs leading-relaxed text-[#9C9EA6]">
              {t.onboarding.desktopFooterNote}
            </p>
          </div>
        </aside>

        {/* Right Form Column (Full Screen on Mobile, Form Stage on Desktop) */}
        <div className="flex min-h-0 flex-1 flex-col bg-[#F5F5F5] lg:col-span-7 lg:bg-white">
          {/* Mobile / Tablet Header (< 1024px) */}
          <header className="grid h-14 shrink-0 grid-cols-[1fr_auto_1fr] items-center px-4 pt-1 lg:hidden">
            <div className="flex items-center justify-self-start">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={isPending}
                  aria-label={t.onboarding.backAriaLabel}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#161823] transition-colors hover:bg-[#E6E6E8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FE2C55] disabled:opacity-40"
                >
                  <ChevronLeft className="h-6 w-6 stroke-[2]" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div
              className="flex w-24 items-center justify-self-center gap-1.5"
              aria-label={`Step ${step + 1} of 4`}
            >
              {([0, 1, 2, 3] as OnboardingStep[]).map((idx) => (
                <span
                  key={idx}
                  className={`h-[3px] flex-1 rounded-full transition-colors ${
                    idx <= step ? "bg-[#161823]" : "bg-[#DCDCE0]"
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center justify-self-end">
              {step === 3 ? (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleSave(true)}
                  className="thai-safe inline-flex min-h-[44px] items-center px-2 text-[15px] font-medium text-[#161823] transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FE2C55] disabled:opacity-40"
                >
                  {t.onboarding.skip}
                </button>
              ) : (
                <LocaleSwitcher compact />
              )}
            </div>
          </header>

          {/* Desktop Top Header (>= 1024px) */}
          <header className="hidden lg:flex lg:h-14 lg:shrink-0 lg:items-center lg:justify-between lg:px-8 lg:pt-4">
            <span className="thai-safe tabular-nums text-xs font-semibold text-[#6B6D76]">
              {t.onboarding.stepOfPrefix} {step + 1} / 4
            </span>

            {step === 3 ? (
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleSave(true)}
                className="thai-safe inline-flex min-h-[36px] items-center rounded-full px-3 text-sm font-medium text-[#575962] transition-colors hover:bg-[#F2F2F4] hover:text-[#161823] disabled:opacity-40"
              >
                {t.onboarding.skip}
              </button>
            ) : null}
          </header>

          {/* Animated Single-Focus Step Body */}
          <div
            key={step}
            className={`flex min-h-0 flex-1 flex-col px-6 pt-3 lg:px-8 lg:pt-2 ${
              direction === "forward"
                ? "animate-tiktok-forward"
                : "animate-tiktok-back"
            }`}
          >
            <p className="thai-safe text-xs font-medium text-[#6B6D76] lg:hidden">
              {t.onboarding.eyebrow}
            </p>
            <h2
              id={titleId}
              className="thai-safe mt-1.5 text-[28px] font-bold leading-[1.18] tracking-[-0.02em] text-[#161823] lg:mt-0 lg:text-[26px]"
            >
              {stepMeta[step].title}
            </h2>
            <p className="thai-safe mt-2 text-[14px] leading-relaxed text-[#6B6D76]">
              {stepMeta[step].subtitle}
            </p>

            {/* Step 0: GSA ID */}
            {step === 0 ? (
              <div className="mt-6 flex flex-col">
                {pendingHuntCode && normalizedGsa !== pendingHuntCode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setGsaId(pendingHuntCode);
                      gsaInputRef.current?.focus();
                    }}
                    className="thai-safe mb-3 flex w-fit cursor-pointer items-center gap-2 rounded-full border border-[#FBBC04]/70 bg-[#FEF7E0] px-3.5 py-1.5 text-xs font-semibold text-[#9A4A00] transition-colors hover:bg-[#FDE68A]"
                  >
                    <span>
                      {locale === "th"
                        ? `เพื่อนกำลังตามหารหัสนี้: ${pendingHuntCode} (แตะเพื่อเติม)`
                        : `Friend is hunting ${pendingHuntCode} (tap to fill)`}
                    </span>
                  </button>
                ) : null}
                <div className="flex h-[52px] items-center gap-2 rounded-full bg-[#E6E6E8] px-5 lg:bg-[#F2F2F4]">
                  <input
                    ref={gsaInputRef}
                    type="text"
                    name="gsa_id"
                    required
                    maxLength={10}
                    value={gsaId}
                    onChange={(e) => setGsaId(normalizeGsaId(e.target.value))}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      if (e.key === "Enter" && officialGsaMatch) {
                        e.preventDefault();
                        handleContinue();
                      }
                    }}
                    placeholder="GSATHB2134"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    enterKeyHint="next"
                    aria-label={t.onboarding.gsaIdLabel}
                    className="tabular-nums h-full w-full bg-transparent text-[16px] font-medium uppercase text-[#161823] caret-[#FE2C55] outline-none placeholder:normal-case placeholder:font-normal placeholder:text-[#8A8B91]"
                  />
                  {gsaId ? (
                    <button
                      type="button"
                      aria-label={t.onboarding.clearAriaLabel}
                      onClick={() => {
                        setGsaId("");
                        gsaInputRef.current?.focus();
                      }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8A8B91] text-white transition-colors hover:bg-[#6B6D76]"
                    >
                      <X className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <ul
                  aria-label={t.onboarding.gsaIdLabel}
                  className="mt-5 flex flex-col gap-2.5 text-[14px]"
                >
                  <li className="flex items-center gap-2.5">
                    <Check
                      className={`h-4 w-4 shrink-0 stroke-[2.5] transition-colors ${
                        startsWithPrefix ? "text-[#14B86E]" : "text-[#A0A1A8]"
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`thai-safe transition-colors ${
                        startsWithPrefix
                          ? "font-medium text-[#161823]"
                          : "text-[#6B6D76]"
                      }`}
                    >
                      {t.onboarding.gsaRulePrefix}
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check
                      className={`h-4 w-4 shrink-0 stroke-[2.5] transition-colors ${
                        matchesFullPattern ? "text-[#14B86E]" : "text-[#A0A1A8]"
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`thai-safe transition-colors ${
                        matchesFullPattern
                          ? "font-medium text-[#161823]"
                          : "text-[#6B6D76]"
                      }`}
                    >
                      {t.onboarding.gsaRuleDigits}
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check
                      className={`h-4 w-4 shrink-0 stroke-[2.5] transition-colors ${
                        officialGsaMatch ? "text-[#14B86E]" : "text-[#A0A1A8]"
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`thai-safe transition-colors ${
                        officialGsaMatch
                          ? "font-medium text-[#161823]"
                          : "text-[#6B6D76]"
                      }`}
                    >
                      {t.onboarding.gsaRuleRoster}
                    </span>
                  </li>
                </ul>

                {officialGsaMatch ? (
                  <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#14B86E]/35 bg-white px-4 py-3 lg:bg-[#F6FBF8]">
                    <CheckCircle2
                      className="h-5 w-5 shrink-0 text-[#14B86E]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="thai-safe text-xs font-medium text-[#6B6D76]">
                        {t.onboarding.gsaVerifiedPrefix}
                      </p>
                      <p className="thai-safe truncate text-[15px] font-semibold text-[#161823]">
                        {officialGsaMatch.fullName}
                      </p>
                    </div>
                  </div>
                ) : matchesFullPattern ? (
                  <div className="mt-4 flex flex-col gap-1.5 rounded-2xl border border-[#D93025]/25 bg-white px-4 py-3 text-xs lg:bg-[#FEF6F5]">
                    <div className="flex items-center gap-2 font-medium text-[#D93025]">
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="thai-safe">{t.onboarding.gsaNotFoundError}</span>
                    </div>
                    <a
                      href={OFFICIAL_GSA_SOURCE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="thai-safe inline-flex w-fit items-center gap-1 pl-6 font-semibold text-[#2B4C7E] hover:underline"
                    >
                      <span>{t.onboarding.gsaCheckListLink}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Step 1: Nickname */}
            {step === 1 ? (
              <div className="mt-6 flex flex-col">
                <div className="flex h-[52px] items-center gap-2 rounded-full bg-[#E6E6E8] px-5 lg:bg-[#F2F2F4]">
                  <input
                    ref={nicknameInputRef}
                    type="text"
                    name="nickname"
                    required
                    maxLength={40}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      if (e.key === "Enter" && isNicknameValid) {
                        e.preventDefault();
                        handleContinue();
                      }
                    }}
                    placeholder={t.onboarding.nicknamePlaceholder}
                    enterKeyHint="next"
                    aria-label={t.onboarding.nicknameLabel}
                    className="thai-safe h-full w-full bg-transparent text-[16px] font-medium text-[#161823] caret-[#FE2C55] outline-none placeholder:font-normal placeholder:text-[#8A8B91]"
                  />
                  {nickname ? (
                    <button
                      type="button"
                      aria-label={t.onboarding.clearAriaLabel}
                      onClick={() => {
                        setNickname("");
                        nicknameInputRef.current?.focus();
                      }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8A8B91] text-white transition-colors hover:bg-[#6B6D76]"
                    >
                      <X className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <div className="mt-2.5 flex items-center justify-between px-1 text-[13px] text-[#73757E]">
                  <span className="tabular-nums">{nickname.length}/40</span>
                  <span className="thai-safe text-right text-xs">
                    {t.onboarding.nicknameHint}
                  </span>
                </div>
              </div>
            ) : null}

            {/* Step 2: University (Thai Catalog + Custom / Overseas University Support) */}
            {step === 2 ? (
              <div className="mt-5 flex min-h-0 flex-1 flex-col">
                <div className="flex h-[52px] shrink-0 items-center gap-2.5 rounded-full bg-[#E6E6E8] px-4 lg:bg-[#F2F2F4]">
                  <Search
                    className="h-4 w-4 shrink-0 text-[#6B6D76] stroke-[2]"
                    aria-hidden="true"
                  />
                  <input
                    ref={universityInputRef}
                    type="text"
                    name="university"
                    maxLength={120}
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      if (e.key === "Enter" && isUniversityValid) {
                        e.preventDefault();
                        handleContinue();
                      }
                    }}
                    placeholder={
                      locale === "th"
                        ? "ค้นหามหาลัยไทย หรือพิมพ์ชื่อมหาลัยต่างประเทศเองได้เลย"
                        : "Search Thai university or type an overseas university"
                    }
                    enterKeyHint="next"
                    aria-label={t.onboarding.universityLabel}
                    className="thai-safe h-full w-full bg-transparent text-[16px] text-[#161823] caret-[#FE2C55] outline-none placeholder:text-sm placeholder:text-[#8A8B91]"
                  />
                  {university ? (
                    <button
                      type="button"
                      aria-label={t.onboarding.clearAriaLabel}
                      onClick={() => {
                        setUniversity("");
                        universityInputRef.current?.focus();
                      }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8A8B91] text-white transition-colors hover:bg-[#6B6D76]"
                    >
                      <X className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <p className="thai-safe mt-2 px-1 text-xs text-[#6B6D76]">
                  {locale === "th"
                    ? "เรียนอยู่มหาลัยต่างประเทศหรือสถาบันอื่น? พิมพ์ชื่อสถาบันเต็ม (เช่น NUS, UCL, Waseda University) แล้วกดยืนยันด้านล่างได้เลย"
                    : "Studying abroad? Type your university name directly (e.g. NUS, UCL, Waseda University) and tap confirm below."}
                </p>

                <div
                  role="listbox"
                  aria-label={t.onboarding.universityLabel}
                  className="-mx-2 mt-3 flex-1 overflow-y-auto px-2 pb-2"
                >
                  {cleanUniversity.length >= 2 && !selectedUniversityEntry ? (
                    <button
                      type="button"
                      role="option"
                      aria-selected={true}
                      onClick={() => {
                        setUniversity(cleanUniversity);
                        goToStep(3, "forward");
                      }}
                      className="mb-2 flex min-h-[54px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#1A73E8]/30 bg-[#E8F0FE] px-3.5 py-2.5 text-left transition-colors hover:bg-[#D2E3FC]"
                    >
                      <div className="min-w-0">
                        <p className="thai-safe truncate text-sm font-semibold text-[#174EA6]">
                          {locale === "th"
                            ? `ใช้ชื่อสถาบันนี้: ${cleanUniversity}`
                            : `Use custom university: ${cleanUniversity}`}
                        </p>
                        <p className="thai-safe truncate text-xs text-[#174EA6]/80">
                          {locale === "th"
                            ? "มหาวิทยาลัยต่างประเทศ / สถาบันนอกรายการ · เข้าร่วมตารางลีคได้ทันที"
                            : "Overseas / custom institution · Competes on the live league"}
                        </p>
                      </div>
                      <Check
                        className="h-4 w-4 shrink-0 text-[#1A73E8] stroke-[2.5]"
                        aria-hidden="true"
                      />
                    </button>
                  ) : null}

                  {universityMatches.length > 0 ? (
                    <div className="flex flex-col divide-y divide-[rgba(22,24,35,0.06)]">
                      {universityMatches.map((entry) => {
                        const isSelected =
                          selectedUniversityEntry?.nameTh === entry.nameTh;
                        return (
                          <button
                            key={entry.nameTh}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => handleSelectUniversity(entry)}
                            className={`flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                              isSelected
                                ? "bg-[#E6E6E8] lg:bg-[#F2F2F4]"
                                : "hover:bg-[rgba(22,24,35,0.04)]"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="thai-safe truncate text-[15px] font-medium text-[#161823]">
                                {locale === "th" ? entry.nameTh : entry.nameEn}
                              </p>
                              <p className="thai-safe truncate text-xs text-[#6B6D76]">
                                {entry.abbrEn} · {entry.abbrTh} ·{" "}
                                {locale === "th" ? entry.nameEn : entry.nameTh}
                              </p>
                            </div>
                            {isSelected ? (
                              <Check
                                className="h-4 w-4 shrink-0 text-[#FE2C55] stroke-[2.5]"
                                aria-hidden="true"
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ) : cleanUniversity.length < 2 ? (
                    <p className="thai-safe rounded-xl bg-white px-4 py-3 text-xs text-[#6B6D76] lg:bg-[#F2F2F4]">
                      {t.university.emptyHint}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* Step 3: Social Channels (Optional) */}
            {step === 3 ? (
              <div className="mt-5 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pb-2">
                {socialLinks.length < 6 ? (
                  <div className="flex flex-col gap-3">
                    <div
                      className="flex flex-wrap gap-1.5"
                      role="group"
                      aria-label="Platform"
                    >
                      {SOCIAL_PLATFORMS.map((plat) => {
                        const active = selectedPlatform === plat.id;
                        return (
                          <button
                            key={plat.id}
                            type="button"
                            onClick={() => {
                              setSelectedPlatform(plat.id);
                              setDraftSocialError(null);
                            }}
                            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                              active
                                ? "bg-white text-[#161823] ring-[1.5px] ring-[#161823]"
                                : "bg-[#E6E6E8] text-[#161823] hover:bg-[#DCDCE0] lg:bg-[#F2F2F4] lg:hover:bg-[#E6E6E8]"
                            }`}
                          >
                            <PlatformIcon platform={plat.id} className="h-3.5 w-3.5" />
                            <span>{plat.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex h-[52px] items-center gap-2 rounded-full bg-[#E6E6E8] pl-5 pr-2 lg:bg-[#F2F2F4]">
                      <input
                        type="text"
                        value={draftSocialInput}
                        onChange={(e) => handleDraftSocialChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddSocial();
                          }
                        }}
                        placeholder={`${t.social.inputPlaceholderPrefix} (${getSocialPlatformLabel(selectedPlatform)})`}
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-[#161823] caret-[#FE2C55] outline-none placeholder:text-xs placeholder:text-[#8A8B91]"
                      />
                      <button
                        type="button"
                        onClick={handleAddSocial}
                        className="thai-safe inline-flex h-[38px] shrink-0 items-center justify-center rounded-full bg-[#161823] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#2A2C38]"
                      >
                        {t.onboarding.addSocialBtn}
                      </button>
                    </div>

                    {draftSocialError ? (
                      <p className="thai-safe px-2 text-xs text-[#D93025]">
                        {draftSocialError}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <p className="thai-safe text-xs text-[#6B6D76]">
                    {t.social.limitHint}
                  </p>
                )}

                {socialLinks.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {socialLinks.map((item, idx) => (
                      <div
                        key={`${item.platform}:${item.url}`}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-white px-3.5 py-2.5 lg:border lg:border-[rgba(22,24,35,0.08)] lg:bg-[#F7F7F8]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F5F5F5] lg:bg-white">
                            <PlatformIcon platform={item.platform} className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#161823]">
                              {getSocialPlatformLabel(item.platform)} · {item.handle}
                            </p>
                            <p className="truncate text-xs text-[#6B6D76]">{item.url}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${getSocialPlatformLabel(item.platform)}`}
                          onClick={() =>
                            setSocialLinks((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#6B6D76] transition-colors hover:bg-[#F5F5F5] hover:text-[#D93025]"
                        >
                          <Trash2 className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="thai-safe px-1 text-xs text-[#8A8B91]">
                    {t.social.sectionHint}
                  </p>
                )}
              </div>
            ) : null}
          </div>

          {/* Footer CTA Bar (Mobile Full Pill, Desktop Back + Primary Pill) */}
          <footer className="shrink-0 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] pt-3 lg:flex lg:items-center lg:justify-between lg:gap-4 lg:border-t lg:border-[rgba(22,24,35,0.08)] lg:px-8 lg:py-5">
            <div className="hidden lg:block">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={isPending}
                  className="thai-safe inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-[#575962] transition-colors hover:bg-[#F2F2F4] hover:text-[#161823] disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                  <span>{t.onboarding.backAriaLabel}</span>
                </button>
              ) : null}
            </div>

            <button
              type="button"
              disabled={isPending || !canAdvance}
              onClick={handleContinue}
              className={`thai-safe flex h-[52px] w-full items-center justify-center rounded-full text-[16px] font-semibold text-white transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FE2C55] lg:h-[48px] lg:w-auto lg:min-w-[200px] lg:px-8 lg:text-[15px] ${
                isPending || !canAdvance
                  ? "cursor-not-allowed bg-[#F39EB0]"
                  : "bg-[#FE2C55] hover:bg-[#E8254B] active:scale-[0.99]"
              }`}
            >
              {step < 3
                ? t.onboarding.continueButton
                : isPending
                  ? t.onboarding.savingButton
                  : t.onboarding.submitButton}
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
}
