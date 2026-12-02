"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eButton } from "@m3e/react/button";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { ActionLoadingIndicator } from "@/components/shared/ActionLoadingIndicator";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  LogOut,
  MapPin,
  Send,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  completeOnboardingAction,
  completeSupporterOnboardingAction,
  reportGsaDisputeAction,
  requestMissingUniversityAction,
  signOutAction,
  verifyGsaIdentityAction,
} from "@/app/actions";
import { GSA_ID_REGEX, normalizeGsaId } from "@/lib/buzz";
import {
  clearPendingRallyUni,
  getPendingRallyUni,
} from "@/lib/pending-referral";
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
  isVerifiedUniversity,
  type ThaiUniversityEntry,
} from "@/lib/universities";
import type { SocialLinkItem, SocialPlatform } from "@/types/buzz";
import { LocaleSwitcher, useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { BrandLockup } from "@/components/shared/BrandLockup";
import styles from "./OnboardingScreen.module.css";

const OFFICIAL_GSA_SOURCE_URL = "https://www.googlestudentambassador.info";

type OnboardingMode = "gsa" | "supporter";
type OnboardingStep = 0 | 1 | 2 | 3;
const identityToastId = "onboarding-identity";
const socialToastId = "onboarding-social-link";

export function OnboardingScreen() {
  const { profile, setProfile, refreshAppData } = useAppShell();
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const titleId = useId();
  const gsaInputRef = useRef<HTMLInputElement | null>(null);
  const fullNameInputRef = useRef<HTMLInputElement | null>(null);
  const nicknameInputRef = useRef<HTMLInputElement | null>(null);
  const universityInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<OnboardingMode>("gsa");
  const [step, setStep] = useState<OnboardingStep>(0);
  const [direction, setDirection] = useState<"forward" | "back">("forward");

  const [gsaId, setGsaId] = useState("");
  const [fullName, setFullName] = useState("");
  const [identityVerified, setIdentityVerified] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [showOwnershipReview, setShowOwnershipReview] = useState(false);
  const [disputeContact, setDisputeContact] = useState("");
  const [disputePending, setDisputePending] = useState(false);
  const [uniRequestOpen, setUniRequestOpen] = useState(false);
  const [uniReqName, setUniReqName] = useState("");
  const [uniReqType, setUniReqType] = useState("");
  const [uniReqNote, setUniReqNote] = useState("");
  const [uniReqSending, setUniReqSending] = useState(false);
  const [uniReqSent, setUniReqSent] = useState(false);
  const [nickname, setNickname] = useState(profile.nickname ?? "");
  const [university, setUniversity] = useState(profile.university ?? "");
  const [socialLinks, setSocialLinks] = useState<SocialLinkItem[]>(() =>
    sanitizeSocialLinks(profile.social_links, profile.social_handle),
  );

  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform>("tiktok");
  const [draftSocialInput, setDraftSocialInput] = useState("");
  const [draftSocialError, setDraftSocialError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();
  const [isSigningOut, startSignOutTransition] = useTransition();

  // Auto-select Campus Supporter mode & pre-fill university when arriving from /map?uni=...
  useEffect(() => {
    const pendingRally = getPendingRallyUni();
    if (!pendingRally) return;
    setMode("supporter");
    const matched = findUniversityEntry(pendingRally);
    if (matched) {
      setUniversity(
        locale === "th"
          ? `${matched.nameTh} (${matched.abbrEn})`
          : `${matched.nameEn} (${matched.abbrEn})`,
      );
    } else if (!university) {
      setUniversity(pendingRally);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSwitchMode(nextMode: OnboardingMode) {
    if (isPending || nextMode === mode) return;
    setMode(nextMode);
    setDirection("back");
    setStep(0);
    setIdentityError(null);
    setShowOwnershipReview(false);
    toast.dismiss(identityToastId);
  }

  function handleSignOut() {
    if (isSigningOut || isPending || disputePending || uniReqSending) return;
    const toastId = toast.loading(t.profile.signingOut);
    startSignOutTransition(async () => {
      try {
        await signOutAction();
      } finally {
        toast.dismiss(toastId);
      }
    });
  }

  useEffect(() => () => {
    toast.dismiss(identityToastId);
    toast.dismiss(socialToastId);
  }, []);

  const logicalStage: "gsa" | "nickname" | "university" | "social" =
    mode === "supporter"
      ? step === 0
        ? "nickname"
        : "university"
      : step === 0
        ? "gsa"
        : step === 1
          ? "nickname"
          : step === 2
            ? "university"
            : "social";

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (logicalStage === "gsa") gsaInputRef.current?.focus();
      else if (logicalStage === "nickname") nicknameInputRef.current?.focus();
      else if (logicalStage === "university") universityInputRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [logicalStage]);

  const normalizedGsa = normalizeGsaId(gsaId);
  const startsWithPrefix = normalizedGsa.startsWith("GSATHB");
  const matchesFullPattern = GSA_ID_REGEX.test(normalizedGsa);

  const cleanNickname = nickname.trim();
  const isNicknameValid = cleanNickname.length >= 1 && cleanNickname.length <= 40;

  const cleanUniversity = university.trim();
  const isUniversityValid = isVerifiedUniversity(cleanUniversity);

  const universityMatches = useMemo(
    () => filterUniversities(university),
    [university],
  );
  const selectedUniversityEntry = useMemo(
    () => findUniversityEntry(university),
    [university],
  );

  const canAdvance =
    logicalStage === "gsa"
      ? matchesFullPattern && fullName.trim().length >= 2
      : logicalStage === "nickname"
        ? isNicknameValid
        : logicalStage === "university"
          ? isUniversityValid
          : true;

  function goToStep(next: OnboardingStep, dir: "forward" | "back") {
    if (logicalStage === "social" && next !== 3) toast.dismiss(socialToastId);
    setDirection(dir);
    setStep(next);
  }

  function handleBack() {
    if (isPending || step === 0) return;
    goToStep((step - 1) as OnboardingStep, "back");
  }

  function clearIdentityFeedback() {
    setIdentityVerified(false);
    setIdentityError(null);
    setShowOwnershipReview(false);
    toast.dismiss(identityToastId);
  }

  function handleSupporterSave() {
    if (isPending) return;
    if (!isNicknameValid) {
      goToStep(0, "back");
      toast.warning(t.onboarding.errNickname, { duration: 4500 });
      return;
    }
    if (!isUniversityValid) {
      toast.warning(t.onboarding.errUniversity, { duration: 4500 });
      return;
    }

    startTransition(async () => {
      const savePromise = completeSupporterOnboardingAction({
        nickname: cleanNickname,
        university: cleanUniversity,
      }).then((result) => {
        if (!result.ok || !result.data) {
          throw new Error(result.error ?? t.onboarding.errorTitle);
        }
        return result.data;
      });

      try {
        const savedProfile = await toast.promise(savePromise, {
          loading: isTh ? "กำลังเข้าร่วมกองเชียร์มหาลัย..." : "Joining as Campus Supporter...",
          success: isTh
            ? "พร้อมลุย! ปั๊มใจช่วยคลิปเพื่อดันจังหวัดของคุณ (+5 แต้ม/คลิป)"
            : "You're in! Watch & Buzz clips (+5 pts) to lift your province!",
          error: (err) =>
            err instanceof Error ? err.message : t.onboarding.errorTitle,
        });
        clearPendingRallyUni();
        setProfile(savedProfile);
        refreshAppData();
      } catch {
        // Error surfaced by toast.promise
      }
    });
  }

  function handleContinue() {
    if (isPending) return;

    if (mode === "supporter") {
      if (step === 0) {
        if (!isNicknameValid) {
          toast.warning(t.onboarding.errNickname, { duration: 4000 });
          return;
        }
        goToStep(1, "forward");
        return;
      }
      handleSupporterSave();
      return;
    }

    if (step === 0) {
      if (!normalizedGsa) {
        toast.warning(t.onboarding.errGsaEmpty, { duration: 4000 });
        return;
      }
      if (!matchesFullPattern) {
        toast.warning(t.onboarding.errGsaFormat, { duration: 4000 });
        return;
      }
      if (fullName.trim().length < 2 || fullName.trim().length > 100) {
        toast.warning(locale === "th" ? "กรอกชื่อ-นามสกุลจริงให้ครบก่อน" : "Enter your official full name.", { duration: 4500 });
        return;
      }
      clearIdentityFeedback();
      startTransition(async () => {
        try {
          const result = await verifyGsaIdentityAction({ gsa_id: normalizedGsa, full_name: fullName.trim() });
          if (!result.ok) {
            const message = result.error ?? t.onboarding.gsaNotFoundError;
            if (result.code === "MISMATCH" || result.code === "FORFEITED" || result.code === "INVALID_FORMAT" || result.code === "ALREADY_CLAIMED") {
              setIdentityError(message);
            }
            setShowOwnershipReview(result.code === "ALREADY_CLAIMED");
            toast.error(message, { id: identityToastId });
            return;
          }
          setIdentityVerified(true);
          goToStep(1, "forward");
        } catch {
          toast.error(isTh ? "ตรวจสอบรหัส GSA ไม่สำเร็จ กรุณาลองอีกครั้ง" : "Could not verify your GSA ID. Try again.", { id: identityToastId });
        }
      });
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

  async function handleReportGsaDispute() {
    if (disputePending) return;
    setDisputePending(true);
    try {
      const result = await reportGsaDisputeAction({
        gsa_id: normalizedGsa,
        full_name: fullName.trim(),
        contact_info: disputeContact.trim(),
      });
      if (!result.ok) {
        toast.error(result.error ?? (locale === "th" ? "ส่งคำร้องไม่สำเร็จ" : "Could not send the report."));
      } else {
        toast.success(locale === "th" ? "ส่งคำร้องให้แอดมินตรวจสอบแล้ว" : "Your identity report was sent.");
        setShowOwnershipReview(false);
        toast.dismiss(identityToastId);
      }
    } catch {
      toast.error(locale === "th" ? "ส่งคำร้องไม่สำเร็จ กรุณาลองใหม่" : "Could not send the report. Try again.");
    } finally {
      setDisputePending(false);
    }
  }

  async function handleSubmitMissingUniRequest() {
    if (uniReqSending || uniReqSent) return;
    setUniReqSending(true);
    try {
      const result = await requestMissingUniversityAction({
        institution_name: uniReqName || cleanUniversity,
        country_or_type: uniReqType,
        note: uniReqNote,
      });
      if (!result.ok) {
        toast.warning(result.error ?? (locale === "th" ? "ส่งคำขอไม่สำเร็จ" : "Request failed"));
        return;
      }
      setUniReqSent(true);
      toast.success(
        locale === "th"
          ? "ส่งคำขอเพิ่มสถาบันให้แอดมินตรวจสอบแล้ว"
          : "Institution request sent for admin review",
      );
    } catch {
      toast.error(locale === "th" ? "ส่งคำขอไม่สำเร็จ กรุณาลองอีกครั้ง" : "Could not send the request. Try again.");
    } finally {
      setUniReqSending(false);
    }
  }

  function handleDraftSocialChange(raw: string) {
    setDraftSocialInput(raw);
    setDraftSocialError(null);
    toast.dismiss(socialToastId);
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
      toast.error(t.social.invalidHint, { id: socialToastId });
      return;
    }
    setSocialLinks((prev) => appendSocialLink(normalized, prev));
    setDraftSocialInput("");
    setDraftSocialError(null);
    toast.dismiss(socialToastId);
  }

  function handleSave(skipDraft: boolean) {
    if (isPending) return;
    if (!matchesFullPattern) {
      goToStep(0, "back");
      toast.warning(t.onboarding.errGsaFormat, { duration: 4500 });
      return;
    }
    if (fullName.trim().length < 2 || fullName.trim().length > 100) {
      goToStep(0, "back");
      toast.warning(locale === "th" ? "กรอกชื่อ-นามสกุลจริงให้ครบก่อน" : "Enter your official full name.", { duration: 4500 });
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
        toast.error(t.social.invalidHint, { id: socialToastId });
        return;
      }
      finalSocialLinks = appendSocialLink(parsed, socialLinks);
      setSocialLinks(finalSocialLinks);
      setDraftSocialInput("");
      setDraftSocialError(null);
      toast.dismiss(socialToastId);
    }

    startTransition(async () => {
      const savePromise = completeOnboardingAction({
        gsa_id: normalizedGsa,
        full_name: fullName.trim(),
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

  const stageMeta: Record<
    "gsa" | "nickname" | "university" | "social",
    { title: string; subtitle: string }
  > = {
    gsa: {
      title: t.onboarding.stepGsaTitle,
      subtitle: t.onboarding.stepGsaSubtitle,
    },
    nickname: {
      title:
        mode === "supporter"
          ? isTh
            ? "ตั้งชื่อเล่นกองเชียร์ของคุณ"
            : "Choose your Supporter nickname"
          : t.onboarding.stepNicknameTitle,
      subtitle:
        mode === "supporter"
          ? isTh
            ? "ไม่ต้องใช้รหัส GSA · แค่ตั้งชื่อเล่นและเลือกมหาลัยจริงก็เข้าไปช่วยปั๊มใจกู้จังหวัดได้ทันที (+5 แต้ม/คลิป)"
            : "No GSA ID needed — pick a nickname & your real university to rally (+5 pts/clip)."
          : t.onboarding.stepNicknameSubtitle,
    },
    university: {
      title: t.onboarding.stepUniTitle,
      subtitle:
        mode === "supporter"
          ? isTh
            ? "เลือกสถาบันการศึกษาจริงจาก 408 สถาบันที่รับรอง เพื่อส่งแต้มช่วยมหาลัยและจังหวัดของคุณบนแผนที่สด"
            : "Select your real institution from 408 verified campuses to boost its territory power."
          : t.onboarding.stepUniSubtitle,
    },
    social: {
      title: t.onboarding.stepSocialTitle,
      subtitle: t.onboarding.stepSocialSubtitle,
    },
  };

  const compactUni = formatUniversityCompact(cleanUniversity, locale);
  const stepperItems: Array<{
    index: OnboardingStep;
    label: string;
    preview: string | null;
  }> =
    mode === "supporter"
      ? [
          {
            index: 0,
            label: t.onboarding.stepLabelNickname,
            preview: cleanNickname || null,
          },
          {
            index: 1,
            label: t.onboarding.stepLabelUniversity,
            preview: compactUni || cleanUniversity || null,
          },
        ]
      : [
          {
            index: 0,
            label: t.onboarding.stepLabelGsa,
            preview:
              matchesFullPattern && fullName.trim()
                ? `${normalizedGsa} · ${fullName.trim()}`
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
    <main className={styles.page} aria-label={t.onboarding.title}>
      <aside className={styles.rail} aria-label={isTh ? "ขั้นตอนตั้งค่าโปรไฟล์" : "Profile setup steps"}>
        <BrandLockup alt={t.brand.name} className="h-9" />
        <div className={styles.railIntro}>
          <p>#TeamGoogle Thailand</p>
          <h2>
            {mode === "supporter"
              ? isTh
                ? "กองเชียร์กู้ศักดิ์ศรีมหาลัย"
                : "Campus Supporter Mode"
              : t.onboarding.title}
          </h2>
          <p>
            {mode === "supporter"
              ? isTh
                ? "ไม่ต้องเป็น GSA ก็ร่วมปั๊มใจช่วยคลิปเพื่อน (+5 แต้ม) เพื่อดันจังหวัดและสถาบันของคุณบนแผนที่ 77 จังหวัดได้!"
                : "Watch & Buzz GSA clips (+5 pts) to push your campus & province on the Live 77-Province Map."
              : t.onboarding.subtitle}
          </p>
        </div>
        <ol className={styles.stepList}>
          {stepperItems.map((item) => (
            <li key={item.index} data-state={item.index === step ? "current" : item.index < step ? "done" : "upcoming"}>
              <button
                type="button"
                aria-current={item.index === step ? "step" : undefined}
                disabled={item.index >= step || isPending}
                onClick={() => goToStep(item.index, "back")}
              >
                <span className={styles.stepNumber}>
                  {item.index < step ? <Check size={17} aria-hidden="true" /> : item.index + 1}
                </span>
                <span className={styles.stepText}>
                  <strong>{item.label}</strong>
                  {item.preview && <small>{item.preview}</small>}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <p className={styles.railNote}>{t.onboarding.desktopFooterNote}</p>
      </aside>

      <div className={styles.formPane}>
        <header className={styles.toolbar}>
          <span className={styles.desktopToolbarLabel}>{t.onboarding.title}</span>
          <div className={styles.toolbarActions}>
            <LocaleSwitcher compact />
            <M3eButton
              type="button"
              variant="text"
              className={styles.signOut}
              disabled={isSigningOut || isPending || disputePending || uniReqSending}
              onClick={handleSignOut}
            >
              <LogOut slot="icon" className="size-4" aria-hidden="true" />
              {t.profile.signOut}
            </M3eButton>
          </div>
        </header>

        <div className={styles.formLayout}>
          {/* M3 Expressive 2-Card Role Switcher (visible on first step so visitors & GSAs pick effortlessly) */}
          {step === 0 ? (
            <div
              role="radiogroup"
              aria-label={isTh ? "เลือกบทบาทการเข้าร่วม" : "Choose how to join"}
              className="mb-4 grid grid-cols-2 gap-2.5"
            >
              <button
                type="button"
                role="radio"
                aria-checked={mode === "gsa"}
                disabled={isPending}
                onClick={() => handleSwitchMode("gsa")}
                className={`m3e-morph-tile thai-safe flex min-h-[76px] cursor-pointer flex-col items-start justify-between gap-1 rounded-[20px] border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  mode === "gsa"
                    ? "border-primary bg-primary-container/70 text-on-primary-container shadow-xs"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{isTh ? "GSA Batch 2 ตัวจริง" : "Verified GSA"}</span>
                </span>
                <span className="text-[11px] leading-snug opacity-85">
                  {isTh
                    ? "มีรหัส GSATHB · ลงคลิปได้ · +10 แต้ม"
                    : "Have GSATHB code · Submit clips · +10 pts"}
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={mode === "supporter"}
                disabled={isPending}
                onClick={() => handleSwitchMode("supporter")}
                className={`m3e-morph-tile thai-safe flex min-h-[76px] cursor-pointer flex-col items-start justify-between gap-1 rounded-[20px] border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  mode === "supporter"
                    ? "border-secondary bg-secondary-container/80 text-on-secondary-container shadow-xs"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{isTh ? "กองเชียร์มหาลัย (คนนอก)" : "Campus Supporter"}</span>
                </span>
                <span className="text-[11px] leading-snug opacity-85">
                  {isTh
                    ? "ไม่ต้องมีรหัส · ปั๊มใจ +5 แต้มกู้จังหวัด"
                    : "No GSA ID · Buzz +5 pts for your province"}
                </span>
              </button>
            </div>
          ) : null}

          <div className={styles.progress} aria-label={isTh ? "ความคืบหน้า" : "Setup progress"}>
            <span>{t.onboarding.stepOfPrefix} {step + 1} / {stepperItems.length}</span>
            <M3eLinearProgressIndicator
              mode="determinate"
              value={step + 1}
              max={stepperItems.length}
              variant="wavy"
              aria-label={`${t.onboarding.stepOfPrefix} ${step + 1} / ${stepperItems.length}`}
            />
          </div>

          <div key={`${mode}-${step}`} className={styles.stepBody} data-direction={direction}>
            <h1 id={titleId} className={styles.title}>{stageMeta[logicalStage].title}</h1>
            <p className={styles.subtitle}>{stageMeta[logicalStage].subtitle}</p>

            {/* Stage: GSA ID (Verified GSA Batch 2 only) */}
            {logicalStage === "gsa" ? (
              <div className="mt-6 flex flex-col">
                <label htmlFor="onboarding-gsa-id" className="thai-safe mb-1.5 text-xs font-medium text-on-surface-variant">
                  {t.onboarding.gsaIdLabel}
                </label>
                <div className="flex h-[52px] items-center gap-2 rounded-2xl border border-outline bg-surface-container-lowest px-4 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
                  <input
                    ref={gsaInputRef}
                    id="onboarding-gsa-id"
                    type="text"
                    name="gsa_id"
                    required
                    readOnly={isPending}
                    maxLength={10}
                    value={gsaId}
                    onChange={(e) => {
                      setGsaId(normalizeGsaId(e.target.value));
                      clearIdentityFeedback();
                    }}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      if (e.key === "Enter" && matchesFullPattern && fullName.trim().length >= 2) {
                        e.preventDefault();
                        handleContinue();
                      }
                    }}
                    placeholder="GSATHB2134"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    enterKeyHint="next"
                    aria-invalid={identityError ? "true" : "false"}
                    aria-describedby={identityError ? "onboarding-identity-error" : undefined}
                    className="tabular-nums h-full w-full bg-transparent text-[16px] font-medium uppercase text-on-surface caret-primary outline-none placeholder:normal-case placeholder:font-normal placeholder:text-disabled-content"
                  />
                  {gsaId ? (
                    <button
                      type="button"
                      aria-label={t.onboarding.clearAriaLabel}
                      disabled={isPending}
                      onClick={() => {
                        setGsaId("");
                        clearIdentityFeedback();
                        gsaInputRef.current?.focus();
                      }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-container-highest text-white transition-colors hover:bg-surface-container-highest"
                    >
                      <X className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <label htmlFor="onboarding-full-name" className="thai-safe mb-1.5 mt-4 text-xs font-medium text-on-surface-variant">
                  {locale === "th" ? "ชื่อ-นามสกุลจริงตามประกาศ" : "Official full name"}
                </label>
                <input
                  ref={fullNameInputRef}
                  id="onboarding-full-name"
                  type="text"
                  name="full_name"
                  autoComplete="name"
                  autoCapitalize="words"
                  spellCheck={false}
                  required
                  readOnly={isPending}
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    clearIdentityFeedback();
                  }}
                  aria-invalid={identityError ? "true" : "false"}
                  aria-describedby={identityError ? "onboarding-full-name-hint onboarding-identity-error" : "onboarding-full-name-hint"}
                  className="thai-safe min-h-[52px] rounded-2xl border border-outline bg-surface-container-lowest px-4 text-[16px] text-on-surface outline-none transition-colors placeholder:text-disabled-content focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
                <p id="onboarding-full-name-hint" className="thai-safe mt-1.5 text-xs text-on-surface-variant">
                  {locale === "th" ? "กรอกให้ตรงกับรายชื่อ GSA โดยไม่ต้องใส่คำนำหน้า" : "Match the official roster; leave out honorifics."}
                </p>
                {identityError && <span id="onboarding-identity-error" hidden>{identityError}</span>}

                <ul
                  aria-label={t.onboarding.gsaIdLabel}
                  className="mt-5 flex flex-col gap-2.5 text-[14px]"
                >
                  <li className="flex items-center gap-2.5">
                    <Check
                      className={`h-4 w-4 shrink-0 stroke-[2.5] transition-colors ${
                        startsWithPrefix ? "text-secondary" : "text-disabled-content"
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`thai-safe transition-colors ${
                        startsWithPrefix
                          ? "font-medium text-on-surface"
                          : "text-muted"
                      }`}
                    >
                      {t.onboarding.gsaRulePrefix}
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check
                      className={`h-4 w-4 shrink-0 stroke-[2.5] transition-colors ${
                        matchesFullPattern ? "text-secondary" : "text-disabled-content"
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`thai-safe transition-colors ${
                        matchesFullPattern
                          ? "font-medium text-on-surface"
                          : "text-muted"
                      }`}
                    >
                      {t.onboarding.gsaRuleDigits}
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check
                      className={`h-4 w-4 shrink-0 stroke-[2.5] transition-colors ${
                        identityVerified ? "text-secondary" : "text-disabled-content"
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`thai-safe transition-colors ${
                        identityVerified
                          ? "font-medium text-on-surface"
                          : "text-muted"
                      }`}
                    >
                      {t.onboarding.gsaRuleRoster}
                    </span>
                  </li>
                </ul>

                {identityVerified ? (
                  <div className="mt-4 flex items-center gap-3 rounded-2xl border border-secondary/35 bg-secondary-container/50 px-4 py-3">
                    <CheckCircle2
                      className="h-5 w-5 shrink-0 text-secondary"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="thai-safe text-xs font-medium text-on-surface-variant">
                        {t.onboarding.gsaVerifiedPrefix}
                      </p>
                      <p className="thai-safe truncate text-[15px] font-semibold text-on-surface">
                        {fullName.trim()}
                      </p>
                    </div>
                  </div>
                ) : null}
                {!identityVerified && (
                  <div className="mt-3 flex flex-col gap-1 text-xs text-on-surface-variant">
                    <a
                      href={OFFICIAL_GSA_SOURCE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="thai-safe inline-flex min-h-12 w-fit items-center gap-1.5 font-semibold text-primary hover:underline"
                    >
                      <span>{t.onboarding.gsaCheckListLink}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                    {showOwnershipReview ? (
                      <div className="flex flex-col gap-2 border-t border-outline-variant pt-3">
                        <label htmlFor="onboarding-dispute-contact" className="thai-safe font-medium text-on-surface">
                          {locale === "th" ? "ช่องทางติดต่อกลับสำหรับยืนยันเจ้าของรหัส" : "Contact method for ownership review"}
                        </label>
                        <input
                          id="onboarding-dispute-contact"
                          type="text"
                          autoComplete="off"
                          maxLength={140}
                          value={disputeContact}
                          onChange={(e) => setDisputeContact(e.target.value)}
                          placeholder="LINE ID / Instagram"
                          className="min-h-[48px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-sm text-on-surface outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          disabled={disputePending || disputeContact.trim().length < 3}
                          onClick={() => void handleReportGsaDispute()}
                          className="taste-btn min-h-[48px] rounded-xl bg-primary px-4 font-semibold text-on-primary disabled:opacity-60"
                        >
                          {disputePending ? (locale === "th" ? "กำลังส่งคำร้อง…" : "Sending report…") : (locale === "th" ? "แจ้งแอดมินตรวจสอบสิทธิ์" : "Ask an admin to review ownership")}
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ) : null}

            {/* Stage: Nickname */}
            {logicalStage === "nickname" ? (
              <div className="mt-6 flex flex-col">
                <div className="flex h-[52px] items-center gap-2 rounded-2xl border border-outline bg-surface-container-lowest px-4 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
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
                    className="thai-safe h-full w-full bg-transparent text-[16px] font-medium text-on-surface caret-primary outline-none placeholder:font-normal placeholder:text-disabled-content"
                  />
                  {nickname ? (
                    <button
                      type="button"
                      aria-label={t.onboarding.clearAriaLabel}
                      onClick={() => {
                        setNickname("");
                        nicknameInputRef.current?.focus();
                      }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-container-highest text-white transition-colors hover:bg-surface-container-highest"
                    >
                      <X className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <div className="mt-2.5 flex items-center justify-between px-1 text-[13px] text-muted">
                  <span className="tabular-nums">{nickname.length}/40</span>
                  <span className="thai-safe text-right text-xs">
                    {t.onboarding.nicknameHint}
                  </span>
                </div>
              </div>
            ) : null}

            {/* Stage: University (Verified 408-Institution List) */}
            {logicalStage === "university" ? (
              <div className="mt-5 flex min-h-0 flex-1 flex-col">
                <div className="flex h-[52px] shrink-0 items-center gap-2.5 rounded-2xl border border-outline bg-surface-container-lowest px-4 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
                  <Search
                    className="h-4 w-4 shrink-0 text-muted stroke-[2]"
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
                    placeholder={t.university.placeholder}
                    enterKeyHint={mode === "supporter" ? "done" : "next"}
                    aria-label={t.onboarding.universityLabel}
                    className="thai-safe h-full w-full bg-transparent text-[16px] text-on-surface caret-primary outline-none placeholder:text-sm placeholder:text-disabled-content"
                  />
                  {university ? (
                    <button
                      type="button"
                      aria-label={t.onboarding.clearAriaLabel}
                      onClick={() => {
                        setUniversity("");
                        universityInputRef.current?.focus();
                      }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-container-highest text-white transition-colors hover:bg-surface-container-highest"
                    >
                      <X className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <div className={styles.universityResults}>
                  {universityMatches.length > 0 ? (
                    <div
                      role="listbox"
                      aria-label={t.onboarding.universityLabel}
                      className="flex flex-col divide-y divide-outline-variant/70"
                    >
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
                                ? "bg-primary-container/60"
                                : "hover:bg-surface-container"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="thai-safe truncate text-[15px] font-medium text-on-surface">
                                {locale === "th" ? entry.nameTh : entry.nameEn}
                              </p>
                              <p className="thai-safe truncate text-xs text-muted">
                                {entry.abbrEn} · {entry.abbrTh} ·{" "}
                                {locale === "th" ? entry.nameEn : entry.nameTh}
                              </p>
                            </div>
                            {isSelected ? (
                              <Check
                                className="h-4 w-4 shrink-0 text-primary stroke-[2.5]"
                                aria-hidden="true"
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-4"
                    >
                      <div className="flex flex-col gap-1">
                        <p aria-live="polite" className="thai-safe text-sm font-semibold text-on-surface">
                          {isTh ? "ไม่พบสถาบันนี้ในรายชื่อที่รับรอง" : "Institution not found in the verified directory"}
                        </p>
                        <p className="thai-safe text-xs leading-relaxed text-on-surface-variant">
                          {isTh
                            ? "ลองค้นหาด้วยชื่อเต็มภาษาอังกฤษ หรือขอให้แอดมินตรวจสอบสถาบันจริงของคุณได้ รายชื่อจะยังใช้ได้เมื่อผ่านการยืนยันเท่านั้น"
                            : "Try the full English name, or ask an admin to verify your institution. Only verified institutions can be selected."}
                        </p>
                      </div>

                      {uniReqSent ? (
                        <p className="thai-safe rounded-xl bg-secondary-container px-3 py-2 text-xs font-medium text-on-secondary-container">
                          {isTh
                            ? "ส่งคำขอแล้ว แอดมินจะตรวจสอบและเพิ่มสถาบันให้"
                            : "Request received. An admin will review the institution."}
                        </p>
                      ) : !uniRequestOpen ? (
                        <button
                          type="button"
                          onClick={() => {
                            setUniReqName(cleanUniversity);
                            setUniRequestOpen(true);
                          }}
                          className="thai-safe inline-flex min-h-12 w-fit items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary-container px-4 text-sm font-semibold text-on-primary-container transition-colors hover:brightness-110"
                        >
                          <Send className="h-4 w-4" aria-hidden="true" />
                          <span>{isTh ? "ขอให้แอดมินเพิ่มสถาบันจริง" : "Request an institution review"}</span>
                        </button>
                      ) : (
                        <div className="flex flex-col gap-2.5 pt-1">
                          <label className="sr-only" htmlFor="uni-request-name">
                            {isTh ? "ชื่อเต็มสถาบัน" : "Official institution name"}
                          </label>
                          <input
                            id="uni-request-name"
                            type="text"
                            value={uniReqName}
                            onChange={(event) => setUniReqName(event.target.value)}
                            placeholder={isTh ? "ชื่อเต็มสถาบันจริง (ไทยหรืออังกฤษ)" : "Full official institution name"}
                            maxLength={120}
                            className="thai-safe min-h-12 rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface outline-none placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                          <label className="sr-only" htmlFor="uni-request-type">
                            {isTh ? "ประเทศหรือประเภทสถาบัน" : "Country or institution type"}
                          </label>
                          <input
                            id="uni-request-type"
                            type="text"
                            value={uniReqType}
                            onChange={(event) => setUniReqType(event.target.value)}
                            placeholder={isTh ? "ประเทศ / ประเภท (เช่น เทคนิคไทย, สหราชอาณาจักร)" : "Country / type (optional)"}
                            maxLength={80}
                            className="thai-safe min-h-12 rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface outline-none placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                          <label className="sr-only" htmlFor="uni-request-note">
                            {isTh ? "เว็บไซต์หรือหมายเหตุ" : "Website or note"}
                          </label>
                          <input
                            id="uni-request-note"
                            type="text"
                            value={uniReqNote}
                            onChange={(event) => setUniReqNote(event.target.value)}
                            placeholder={isTh ? "ลิงก์เว็บไซต์สถาบัน (ถ้ามี)" : "Official website (optional)"}
                            maxLength={200}
                            className="thai-safe min-h-12 rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface outline-none placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                          <button
                            type="button"
                            disabled={uniReqSending || uniReqName.trim().length < 4}
                            onClick={() => void handleSubmitMissingUniRequest()}
                            className="thai-safe inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
                          >
                            {uniReqSending ? <ActionLoadingIndicator /> : <Send className="h-4 w-4" aria-hidden="true" />}
                            <span>
                              {uniReqSending
                                ? isTh ? "กำลังส่งคำขอ…" : "Sending request…"
                                : isTh ? "ส่งคำขอให้แอดมินตรวจสอบ" : "Send for admin review"}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {/* Stage: Social Channels (Optional, Verified GSA Batch 2 only) */}
            {logicalStage === "social" ? (
              <div className="mt-5 flex flex-col gap-4 pb-2">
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
                              toast.dismiss(socialToastId);
                            }}
                            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                              active
                                ? "bg-primary-container text-on-primary-container ring-1 ring-primary"
                                : "border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-outline hover:text-on-surface"
                            }`}
                          >
                            <PlatformIcon platform={plat.id} className="h-3.5 w-3.5" />
                            <span>{plat.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex h-[52px] items-center gap-2 rounded-2xl border border-outline bg-surface-container-lowest pl-4 pr-2 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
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
                        aria-invalid={Boolean(draftSocialError)}
                        aria-describedby={draftSocialError ? "onboarding-social-error" : undefined}
                        className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-on-surface caret-primary outline-none placeholder:text-xs placeholder:text-disabled-content"
                      />
                      <button
                        type="button"
                        onClick={handleAddSocial}
                        className="thai-safe inline-flex h-[38px] shrink-0 items-center justify-center rounded-xl bg-inverse-surface px-4 text-[13px] font-semibold text-white transition-colors hover:bg-inverse-surface-hover"
                      >
                        {t.onboarding.addSocialBtn}
                      </button>
                    </div>

                    {draftSocialError && <span id="onboarding-social-error" hidden>{draftSocialError}</span>}
                  </div>
                ) : (
                  <p className="thai-safe text-xs text-muted">
                    {t.social.limitHint}
                  </p>
                )}

                {socialLinks.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {socialLinks.map((item, idx) => (
                      <div
                        key={`${item.platform}:${item.url}`}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-lowest">
                            <PlatformIcon platform={item.platform} className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-on-surface">
                              {getSocialPlatformLabel(item.platform)} · {item.handle}
                            </p>
                            <p className="truncate text-xs text-muted">{item.url}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${getSocialPlatformLabel(item.platform)}`}
                          onClick={() =>
                            setSocialLinks((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-container hover:text-error"
                        >
                          <Trash2 className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="thai-safe px-1 text-xs text-muted">
                    {t.social.sectionHint}
                  </p>
                )}
              </div>
            ) : null}
          </div>

          <footer className={styles.actions}>
            {step > 0 && (
              <button type="button" disabled={isPending} onClick={handleBack} className={styles.secondary}>
                <ChevronLeft size={18} aria-hidden="true" />
                {t.onboarding.backAriaLabel}
              </button>
            )}
            {logicalStage === "social" && (
              <button type="button" disabled={isPending} onClick={() => handleSave(true)} className={styles.secondary}>
                {t.onboarding.skip}
              </button>
            )}
            <M3eButton
              variant="filled"
              size="medium"
              className={styles.continue}
              disabled={isPending || !canAdvance}
              aria-busy={isPending}
              onClick={handleContinue}
            >
              {isPending && <span slot="icon"><ActionLoadingIndicator /></span>}
              {isPending
                ? t.onboarding.savingButton
                : step < stepperItems.length - 1
                  ? t.onboarding.continueButton
                  : mode === "supporter"
                    ? isTh
                      ? "เข้าร่วมกองเชียร์เลย"
                      : "Join as Supporter"
                    : t.onboarding.submitButton}
            </M3eButton>
          </footer>
        </div>
      </div>
    </main>
  );
}
