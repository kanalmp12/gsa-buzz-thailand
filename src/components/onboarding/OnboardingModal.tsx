"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "@yusufceng1z/ding-react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  MapPin,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  completeOnboardingAction,
  completeSupporterOnboardingAction,
  reportGsaDisputeAction,
  requestMissingUniversityAction,
  verifyGsaIdentityAction,
} from "@/app/actions";
import { GSA_ID_REGEX, normalizeGsaId } from "@/lib/buzz";
import {
  clearPendingHuntCode,
  clearPendingRallyUni,
  getPendingHuntCode,
  getPendingRallyUni,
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
  getCanonicalUniversityLabel,
  type ThaiUniversityEntry,
  type UniversityFilterGroup,
} from "@/lib/universities";
import type { SocialLinkItem, SocialPlatform } from "@/types/buzz";
import { LocaleSwitcher, useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { useModalPresence } from "@/components/shell/SnackbarContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";

type OnboardingStep = 0 | 1 | 2 | 3;
type OnboardingMode = "choose" | "gsa" | "supporter";

const OFFICIAL_ROSTER_PUBLIC_URL =
  "https://www.googlestudentambassador.info/th/listGSA";

export function OnboardingModal() {
  const { profile, memberRole, setProfile, refreshAppData } = useAppShell();
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const open = memberRole === "pending";

  useModalPresence("onboarding-modal", open);

  const titleId = useId();
  const gsaInputId = useId();
  const gsaHintId = useId();
  const gsaErrorId = useId();
  const fullNameInputId = useId();
  const fullNameHintId = useId();
  const fullNameErrorId = useId();

  const gsaInputRef = useRef<HTMLInputElement | null>(null);
  const fullNameInputRef = useRef<HTMLInputElement | null>(null);
  const nicknameInputRef = useRef<HTMLInputElement | null>(null);
  const universityInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<OnboardingMode>("choose");
  const [step, setStep] = useState<OnboardingStep>(0);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [rallyBannerUni, setRallyBannerUni] = useState<string | null>(null);

  // Step 0: Server-Verified 2-Factor GSA Identity (Code + Real Official Thai Full Name)
  const [gsaId, setGsaId] = useState("");
  const [realFullName, setRealFullName] = useState("");
  const [verifiedPair, setVerifiedPair] = useState<{
    gsaId: string;
    submittedName: string;
    officialName: string;
  } | null>(null);
  const [gsaFieldTouched, setGsaFieldTouched] = useState(false);
  const [nameFieldTouched, setNameFieldTouched] = useState(false);
  const [step0Error, setStep0Error] = useState<string | null>(null);
  const [step0ErrorCode, setStep0ErrorCode] = useState<string | null>(null);
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // Instant Hijack Dispute Form (shown when real owner's GSA ID was claimed by someone else)
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeContact, setDisputeContact] = useState("");
  const [disputeNote, setDisputeNote] = useState("");
  const [disputeSubmitting, setDisputeSubmitting] = useState(false);
  const [disputeSubmitted, setDisputeSubmitted] = useState(false);

  // One polite live region for announcing blur/server errors cleanly (accessible-error-announcement)
  const [politeAnnouncement, setPoliteAnnouncement] = useState("");
  const announceTimerRef = useRef<number | null>(null);

  const [pendingHuntCode, setPendingHuntCodeState] = useState<string | null>(null);
  const [nickname, setNickname] = useState(profile.nickname ?? "");
  const [university, setUniversity] = useState(
    findUniversityEntry(profile.university) ? (profile.university ?? "") : "",
  );
  const [uniGroup, setUniGroup] = useState<UniversityFilterGroup>("all");

  // Missing-university request form inside Step 2
  const [uniRequestOpen, setUniRequestOpen] = useState(false);
  const [uniReqName, setUniReqName] = useState("");
  const [uniReqType, setUniReqType] = useState("");
  const [uniReqNote, setUniReqNote] = useState("");
  const [uniReqSending, setUniReqSending] = useState(false);
  const [uniReqSent, setUniReqSent] = useState(false);

  const [socialLinks, setSocialLinks] = useState<SocialLinkItem[]>(() =>
    sanitizeSocialLinks(profile.social_links, profile.social_handle),
  );
  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform>("tiktok");
  const [draftSocialInput, setDraftSocialInput] = useState("");
  const [draftSocialError, setDraftSocialError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  const announcePolite = (msg: string) => {
    if (announceTimerRef.current !== null) {
      window.clearTimeout(announceTimerRef.current);
    }
    setPoliteAnnouncement("");
    announceTimerRef.current = window.setTimeout(() => {
      setPoliteAnnouncement(msg);
      announceTimerRef.current = null;
    }, 350);
  };

  useEffect(() => {
    return () => {
      if (announceTimerRef.current !== null) {
        window.clearTimeout(announceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const hunt = getPendingHuntCode();
    if (hunt) {
      setPendingHuntCodeState(hunt);
      setMode("gsa");
      setStep(0);
      return;
    }
    const pendingRally = getPendingRallyUni();
    if (pendingRally) {
      const matched = findUniversityEntry(pendingRally);
      if (matched) {
        const canonical = getCanonicalUniversityLabel(matched, locale);
        setUniversity(canonical);
        setRallyBannerUni(formatUniversityCompact(canonical, locale));
        setMode("supporter");
        setStep(1);
      }
    }
  }, [open, locale]);

  useEffect(() => {
    if (mode === "gsa" && step > 0 && pendingHuntCode) {
      clearPendingHuntCode();
    }
  }, [mode, step, pendingHuntCode]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open || mode === "choose") return;
    const timer = window.setTimeout(() => {
      if (mode === "gsa" && step === 0) gsaInputRef.current?.focus();
      else if (step === 1) nicknameInputRef.current?.focus();
      else if (step === 2) universityInputRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [open, mode, step]);

  const normalizedGsa = normalizeGsaId(gsaId);
  const startsWithPrefix = normalizedGsa.startsWith("GSATHB");
  const matchesFullPattern = GSA_ID_REGEX.test(normalizedGsa);
  const cleanFullName = realFullName.trim();
  const isFullNameEntered = cleanFullName.length >= 2;
  const isStep0Verified =
    verifiedPair !== null &&
    verifiedPair.gsaId === normalizedGsa &&
    verifiedPair.submittedName === cleanFullName;

  const gsaInlineError =
    gsaFieldTouched && !matchesFullPattern
      ? isTh
        ? "รูปแบบรหัสต้องเป็น GSATHB ตามด้วยตัวเลข 4 หลัก (เช่น GSATHB2134)"
        : "Format must be GSATHB followed by 4 digits (e.g. GSATHB2134)"
      : null;

  const fullNameInlineError =
    nameFieldTouched && !isFullNameEntered
      ? isTh
        ? "กรุณากรอกชื่อ-นามสกุลจริงภาษาไทยให้ครบตามรายชื่อ Batch 2"
        : "Please enter your real Thai full name from the official Batch 2 roster"
      : null;

  const cleanNickname = nickname.trim();
  const isNicknameValid = cleanNickname.length >= 1 && cleanNickname.length <= 40;

  const cleanUniversity = university.trim();
  const universityMatches = useMemo(
    () => filterUniversities(university, uniGroup),
    [university, uniGroup],
  );
  const selectedUniversityEntry = useMemo(
    () => findUniversityEntry(university),
    [university],
  );
  const isUniversityValid = Boolean(selectedUniversityEntry);

  const isSupporterMode = mode === "supporter";
  const totalSteps = isSupporterMode ? 2 : 4;
  const displayStepNumber = isSupporterMode ? Math.max(1, step) : step + 1;

  const canAdvance =
    mode === "choose"
      ? false
      : mode === "gsa" && step === 0
        ? matchesFullPattern && isFullNameEntered && !isVerifying
        : step === 1
          ? isNicknameValid
          : step === 2
            ? isUniversityValid
            : true;

  function goToStep(next: OnboardingStep, dir: "forward" | "back") {
    setDirection(dir);
    setStep(next);
  }

  function handleSelectRole(nextMode: "gsa" | "supporter") {
    setDirection("forward");
    setMode(nextMode);
    setStep(nextMode === "supporter" ? 1 : 0);
  }

  function handleBack() {
    if (isPending || isVerifying) return;
    if (mode === "supporter") {
      if (step <= 1) {
        setDirection("back");
        setMode("choose");
        return;
      }
      goToStep(1, "back");
      return;
    }
    if (mode === "gsa") {
      if (step === 0) {
        setDirection("back");
        setMode("choose");
        return;
      }
      goToStep((step - 1) as OnboardingStep, "back");
    }
  }

  async function handleVerifyAndAdvanceStep0() {
    if (isVerifying) return;
    setGsaFieldTouched(true);
    setNameFieldTouched(true);
    setStep0Error(null);
    setStep0ErrorCode(null);

    if (!matchesFullPattern) {
      const msg = t.onboarding.errGsaFormat;
      setStep0Error(msg);
      announcePolite(msg);
      gsaInputRef.current?.focus();
      return;
    }

    if (!isFullNameEntered) {
      const msg = isTh
        ? "กรุณากรอกชื่อ-นามสกุลจริงภาษาไทยให้ตรงกับประกาศรายชื่อ Batch 2"
        : "Please enter your official Thai full name from the Batch 2 roster";
      setStep0Error(msg);
      announcePolite(msg);
      fullNameInputRef.current?.focus();
      return;
    }

    if (isStep0Verified) {
      goToStep(1, "forward");
      return;
    }

    setIsVerifying(true);
    try {
      const res = await verifyGsaIdentityAction({
        gsa_id: normalizedGsa,
        full_name: cleanFullName,
      });

      if (!res.ok || !res.data) {
        const msg =
          res.error ??
          (isTh
            ? "ยืนยันตัวตนไม่สำเร็จ กรุณาตรวจสอบรหัส GSA และชื่อ-นามสกุลจริง"
            : "Verification failed — please check your GSA ID and full name");
        setStep0Error(msg);
        setStep0ErrorCode(res.code ?? "MISMATCH");
        setRemainingAttempts(
          typeof res.remainingAttempts === "number" ? res.remainingAttempts : null,
        );
        if (res.code === "ALREADY_CLAIMED") {
          setDisputeOpen(true);
        }
        announcePolite(msg);
        if (res.code === "INVALID_FORMAT" || res.code === "FORFEITED") {
          gsaInputRef.current?.focus();
        } else {
          fullNameInputRef.current?.focus();
        }
        return;
      }

      setVerifiedPair({
        gsaId: res.data.gsaId,
        submittedName: cleanFullName,
        officialName: res.data.verifiedName,
      });
      setStep0Error(null);
      setStep0ErrorCode(null);
      setRemainingAttempts(null);
      setDisputeOpen(false);
      toast.success(
        isTh
          ? `ยืนยันสิทธิ์สำเร็จ · ${res.data.gsaId}`
          : `Identity verified · ${res.data.gsaId}`,
        { duration: 2500 },
      );
      goToStep(1, "forward");
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleSubmitDispute() {
    if (disputeSubmitting) return;
    setDisputeSubmitting(true);
    try {
      const res = await reportGsaDisputeAction({
        gsa_id: normalizedGsa,
        full_name: cleanFullName,
        contact_info: disputeContact,
        note: disputeNote,
      });
      if (!res.ok) {
        toast.warning(res.error ?? (isTh ? "ส่งคำร้องไม่สำเร็จ" : "Submission failed"));
        return;
      }
      setDisputeSubmitted(true);
      toast.success(
        isTh
          ? "ส่งเรื่องแจ้งถูกสวมสิทธิ์ให้แอดมินแล้ว แอดมินจะตรวจสอบและคืนสิทธิ์ให้โดยเร็ว"
          : "Hijack dispute reported — admin will review and restore your GSA ID.",
        { duration: 5000 },
      );
    } finally {
      setDisputeSubmitting(false);
    }
  }

  async function handleSubmitMissingUniRequest() {
    if (uniReqSending) return;
    setUniReqSending(true);
    try {
      const res = await requestMissingUniversityAction({
        institution_name: uniReqName || cleanUniversity,
        country_or_type: uniReqType,
        note: uniReqNote,
      });
      if (!res.ok) {
        toast.warning(res.error ?? (isTh ? "ส่งคำขอไม่สำเร็จ" : "Request failed"));
        return;
      }
      setUniReqSent(true);
      toast.success(
        isTh
          ? "ส่งคำขอเพิ่มสถาบันจริงให้แอดมินตรวจสอบแล้ว"
          : "Institution request sent for admin verification",
      );
    } finally {
      setUniReqSending(false);
    }
  }

  function handleSaveSupporter() {
    if (isPending) return;
    if (!isNicknameValid) {
      goToStep(1, "back");
      toast.warning(t.onboarding.errNickname, { duration: 4000 });
      return;
    }
    if (!selectedUniversityEntry) {
      goToStep(2, "back");
      toast.warning(
        isTh
          ? "กรุณาคลิกเลือกมหาวิทยาลัยหรือสถาบันจริงจากรายการที่รับรองเท่านั้น"
          : "Please select a real verified institution from the list",
        { duration: 4500 },
      );
      return;
    }

    startTransition(async () => {
      const savePromise = completeSupporterOnboardingAction({
        nickname: cleanNickname,
        university: getCanonicalUniversityLabel(selectedUniversityEntry, "th"),
      }).then((result) => {
        if (!result.ok || !result.data) {
          throw new Error(result.error ?? t.onboarding.errorTitle);
        }
        return result.data;
      });

      try {
        const savedProfile = await toast.promise(savePromise, {
          loading: isTh ? "กำลังเปิดสิทธิ์กองเชียร์มหาลัย..." : "Joining as Campus Supporter...",
          success: isTh
            ? "พร้อมลุย! ดูและส่ง Buzz (+5 แต้ม/คลิป) กู้จังหวัดให้มหาลัยคุณได้เลย"
            : "Welcome! Watch & Buzz clips (+5 pts) to power your campus territory!",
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
    if (isPending || isVerifying) return;

    if (mode === "gsa" && step === 0) {
      void handleVerifyAndAdvanceStep0();
      return;
    }

    if (step === 1) {
      if (!isNicknameValid) {
        toast.warning(t.onboarding.errNickname, { duration: 4000 });
        nicknameInputRef.current?.focus();
        return;
      }
      goToStep(2, "forward");
      return;
    }

    if (step === 2) {
      if (!selectedUniversityEntry) {
        toast.warning(
          isTh
            ? "กรุณาคลิกเลือกมหาวิทยาลัยหรือสถาบันจริงจากรายการที่รับรองเท่านั้น"
            : "Please select a real verified institution from the list",
          { duration: 4500 },
        );
        universityInputRef.current?.focus();
        return;
      }
      if (mode === "supporter") {
        handleSaveSupporter();
        return;
      }
      goToStep(3, "forward");
      return;
    }

    handleSave(false);
  }

  function handleSelectUniversity(entry: ThaiUniversityEntry) {
    const canonical = getCanonicalUniversityLabel(entry, locale);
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
    if (!matchesFullPattern || !isFullNameEntered) {
      goToStep(0, "back");
      toast.warning(
        isTh
          ? "กรุณายืนยันรหัส GSA และชื่อ-นามสกุลจริงก่อน"
          : "Please verify your GSA ID and full name first",
        { duration: 4500 },
      );
      return;
    }
    if (!isNicknameValid) {
      goToStep(1, "back");
      toast.warning(t.onboarding.errNickname, { duration: 4500 });
      return;
    }
    if (!selectedUniversityEntry) {
      goToStep(2, "back");
      toast.warning(
        isTh
          ? "กรุณาเลือกมหาวิทยาลัยหรือสถาบันจริงจากรายการที่รับรองเท่านั้น"
          : "Please select a real verified university from the list",
        { duration: 4500 },
      );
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
        full_name: cleanFullName,
        nickname: cleanNickname,
        university: getCanonicalUniversityLabel(selectedUniversityEntry, "th"),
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
        clearPendingRallyUni();
        setProfile(savedProfile);
        refreshAppData();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        if (/gsa|gsathb|ชื่อ-นามสกุล|สวมสิทธิ์/i.test(msg)) {
          setStep0Error(msg);
          goToStep(0, "back");
        } else if (/มหาวิทยาลัย|สถาบัน|university/i.test(msg)) {
          goToStep(2, "back");
        }
      }
    });
  }

  if (!open) return null;

  const stepMeta: Record<OnboardingStep, { title: string; subtitle: string }> = {
    0: {
      title: isTh ? "ยืนยันตัวตน GSA Batch 2" : "Verify your GSA Batch 2 identity",
      subtitle: isTh
        ? "กรอกรหัส GSA ID คู่กับชื่อ-นามสกุลจริงภาษาไทยตามประกาศรายชื่อ เพื่อป้องกันการสวมสิทธิ์แทนเจ้าของตัวจริง"
        : "Enter your GSA ID paired with your official Thai full name to protect authentic Batch 2 seats.",
    },
    1: {
      title: isSupporterMode
        ? isTh
          ? "ตั้งชื่อเล่นกองเชียร์ของคุณ"
          : "Pick your Supporter nickname"
        : t.onboarding.stepNicknameTitle,
      subtitle: isSupporterMode
        ? isTh
          ? "ชื่อนี้จะแสดงเวลาคุณส่งกำลังใจ (Buzz) ให้เพื่อนๆ GSA และช่วยดันคะแนนจังหวัด"
          : "Shown when you Buzz clips and send encouragement to GSA creators."
        : t.onboarding.stepNicknameSubtitle,
    },
    2: {
      title: isSupporterMode
        ? isTh
          ? "เลือกมหาลัยที่คุณต้องการกู้ศักดิ์ศรี"
          : "Pick the university you want to rally for"
        : t.onboarding.stepUniTitle,
      subtitle: isTh
        ? "เลือกสถาบันการศึกษาจริงจากรายการที่รับรอง (มหาลัยไทย อาชีวะ/เทคนิค และต่างประเทศ) ทุกครั้งที่คุณกด Buzz แต้มจะพุ่งเข้าจังหวัดของสถาบันนี้ทันที"
        : "Pick a verified institution (Thai, vocational, or overseas). Every Buzz you send boosts this campus & its province immediately.",
    },
    3: {
      title: t.onboarding.stepSocialTitle,
      subtitle: t.onboarding.stepSocialSubtitle,
    },
  };

  const compactUni = selectedUniversityEntry
    ? formatUniversityCompact(
        getCanonicalUniversityLabel(selectedUniversityEntry, locale),
        locale,
      )
    : "";

  const stepperItems: Array<{
    index: OnboardingStep;
    displayNum: number;
    label: string;
    preview: string | null;
  }> = isSupporterMode
    ? [
        {
          index: 1,
          displayNum: 1,
          label: t.onboarding.stepLabelNickname,
          preview: cleanNickname || null,
        },
        {
          index: 2,
          displayNum: 2,
          label: t.onboarding.stepLabelUniversity,
          preview: compactUni || null,
        },
      ]
    : [
        {
          index: 0,
          displayNum: 1,
          label: t.onboarding.stepLabelGsa,
          preview: verifiedPair
            ? `${verifiedPair.gsaId} · ยืนยันตัวตนแล้ว`
            : normalizedGsa || null,
        },
        {
          index: 1,
          displayNum: 2,
          label: t.onboarding.stepLabelNickname,
          preview: cleanNickname || null,
        },
        {
          index: 2,
          displayNum: 3,
          label: t.onboarding.stepLabelUniversity,
          preview: compactUni || null,
        },
        {
          index: 3,
          displayNum: 4,
          label: t.onboarding.stepLabelSocials,
          preview:
            socialLinks.length > 0
              ? isTh
                ? `${socialLinks.length} ช่องทาง`
                : `${socialLinks.length} linked`
              : null,
        },
      ];

  const gsaDescribedBy = [gsaHintId, gsaInlineError ? gsaErrorId : null]
    .filter(Boolean)
    .join(" ");
  const fullNameDescribedBy = [
    fullNameHintId,
    fullNameInlineError ? fullNameErrorId : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F5F5F5] text-[#161823] md:bg-[rgba(22,24,35,0.45)] md:p-6 md:backdrop-blur-[2px]"
    >
      {/* Single polite live region for blur/server form errors (accessible-error-announcement) */}
      <div aria-live="polite" className="sr-only">
        {politeAnnouncement}
      </div>

      <div className="flex h-full w-full flex-col overflow-hidden bg-[#F5F5F5] md:h-[min(760px,92dvh)] md:max-w-[480px] md:rounded-[28px] md:shadow-[0_16px_48px_rgba(22,24,35,0.16)] md:ring-1 md:ring-[rgba(22,24,35,0.08)] lg:grid lg:h-[min(680px,90dvh)] lg:max-w-[940px] lg:grid-cols-12 lg:bg-white">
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
                {mode === "choose"
                  ? isTh
                    ? "เลือกบทบาทของคุณ"
                    : "Choose your role"
                  : isSupporterMode
                    ? isTh
                      ? "โหมดกองเชียร์กู้จังหวัด"
                      : "Campus Supporter Rally"
                    : t.onboarding.title}
              </h3>
              <p className="thai-safe mt-1.5 text-xs leading-relaxed text-[#A0A2AA]">
                {mode === "choose"
                  ? isTh
                    ? "ไม่ว่าจะเป็น GSA Batch 2 หรือบุคคลภายนอก ก็เข้ามาร่วมกู้ศักดิ์ศรีมหาลัยบนแผนที่ 77 จังหวัดได้!"
                    : "Whether you are a GSA Batch 2 Ambassador or a Campus Supporter, rally your university on the live 77-province map."
                  : isSupporterMode
                    ? isTh
                      ? "กรอกแค่ชื่อเล่นและเลือกมหาลัยจริง 2 ขั้นตอน แล้วไปปั๊มใจ (+5 แต้ม/คลิป) ดันจังหวัดทันที"
                      : "2 quick steps: nickname + verified university, then Buzz GSA clips (+5 pts) to power your province."
                    : t.onboarding.subtitle}
              </p>
            </div>

            {mode === "choose" ? (
              <div className="flex flex-col gap-2.5 pt-1 text-xs text-[#C7C8CE]">
                <div className="rounded-xl border border-white/10 bg-white/[0.05] p-3">
                  <p className="thai-safe font-semibold text-white">
                    {isTh ? "ยืนยันสิทธิ์ 2 ชั้น (GSA)" : "2FA Verified (GSA)"}
                  </p>
                  <p className="thai-safe mt-0.5 text-[11px] leading-relaxed text-[#9C9EA6]">
                    {isTh
                      ? "ลงคลิปภารกิจได้ +10/+15 แต้ม/Buzz · ปลดล็อกช่องในสมุดรุ่น 553 คน"
                      : "Submit mission clips · +10/+15 pts/Buzz · Unlock your seat in the 553 Mystery Dex"}
                  </p>
                </div>
                <div className="rounded-xl border border-[#1A73E8]/35 bg-[#1A73E8]/12 p-3">
                  <p className="thai-safe font-semibold text-[#93C5FD]">
                    {isTh ? "กองเชียร์มหาลัย (ไม่ใช่ GSA)" : "Campus Supporter (Non-GSA)"}
                  </p>
                  <p className="thai-safe mt-0.5 text-[11px] leading-relaxed text-[#C7D2FE]">
                    {isTh
                      ? "ไม่ต้องมีรหัส GSA · ปั๊มใจ (+5 แต้ม/คลิป) ดันจังหวัดตัวเองทันที · อัปเกรดเป็น GSA ทีหลังได้"
                      : "No GSA ID needed · Buzz clips (+5 pts) to boost your province · Upgrade to GSA anytime"}
                  </p>
                </div>
              </div>
            ) : (
              <nav aria-label="Onboarding steps" className="flex flex-col gap-2 pt-1">
                {stepperItems.map((item) => {
                  const isDone = item.index < step;
                  const isCurrent = item.index === step;
                  return (
                    <button
                      key={item.index}
                      type="button"
                      disabled={!isDone || isPending || isVerifying}
                      onClick={() => {
                        if (isDone && !isPending && !isVerifying) {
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
                              ? isSupporterMode
                                ? "bg-[#1A73E8] text-white"
                                : "bg-[#FE2C55] text-white"
                              : "border border-[rgba(255,255,255,0.28)] text-[#A0A2AA]"
                        }`}
                      >
                        {isDone ? (
                          <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                        ) : (
                          item.displayNum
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
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-[rgba(255,255,255,0.1)] pt-5">
            <div className="flex items-center justify-between gap-2">
              <LocaleSwitcher compact />
              {mode !== "choose" ? (
                <span className="tabular-nums text-xs text-[#9C9EA6]">
                  {displayStepNumber} / {totalSteps}
                </span>
              ) : null}
            </div>
            <p className="thai-safe text-[11px] text-[#7D7F89]">
              {isTh
                ? "77 จังหวัดไทย + 6 ฐานทัพต่างประเทศ · 408 สถาบันรับรอง"
                : "77 Thai Provinces + 6 Global Outposts · 408 verified institutions"}
            </p>
          </div>
        </aside>

        {/* Right / Mobile Form Pane */}
        <div className="flex min-h-0 flex-1 flex-col lg:col-span-7">
          {/* Top Navigation Bar */}
          <header className="flex h-14 shrink-0 items-center justify-between px-4 pt-[env(safe-area-inset-top,0px)] lg:h-auto lg:px-8 lg:pt-7">
            <div className="flex items-center gap-2">
              {mode !== "choose" ? (
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={isPending || isVerifying}
                  aria-label={t.onboarding.backAriaLabel}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[#161823] transition-colors hover:bg-[rgba(22,24,35,0.06)] disabled:opacity-40 lg:hidden"
                >
                  <ChevronLeft className="h-6 w-6 stroke-[2.2]" aria-hidden="true" />
                </button>
              ) : (
                <div className="lg:hidden">
                  <LocaleSwitcher compact />
                </div>
              )}

              <span className="thai-safe hidden text-xs font-semibold text-[#6B6D76] lg:inline">
                {mode === "choose"
                  ? isTh
                    ? "เริ่มต้นใช้งาน GSA Buzz Thailand"
                    : "Welcome to GSA Buzz Thailand"
                  : `${t.onboarding.stepOfPrefix} ${displayStepNumber} / ${totalSteps}`}
              </span>
            </div>

            {mode === "gsa" && step === 3 ? (
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleSave(true)}
                className="thai-safe min-h-[40px] rounded-full px-3 text-[15px] font-medium text-[#6B6D76] transition-colors hover:bg-[rgba(22,24,35,0.05)] hover:text-[#161823] disabled:opacity-40"
              >
                {t.onboarding.skip}
              </button>
            ) : mode !== "choose" ? (
              <span className="tabular-nums text-xs font-medium text-[#8A8B91] lg:hidden">
                {displayStepNumber} / {totalSteps}
              </span>
            ) : null}
          </header>

          {/* Segmented Progress Bar (Mobile & Tablet) */}
          {mode !== "choose" ? (
            <div className="px-6 pb-2 lg:hidden" aria-hidden="true">
              <div
                className={`grid gap-1.5 ${
                  isSupporterMode ? "grid-cols-2" : "grid-cols-4"
                }`}
              >
                {Array.from({ length: totalSteps }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-[3px] rounded-full transition-colors duration-200 ${
                      idx < displayStepNumber
                        ? isSupporterMode
                          ? "bg-[#1A73E8]"
                          : "bg-[#161823]"
                        : "bg-[rgba(22,24,35,0.12)]"
                    }`}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {/* Step Body */}
          <div
            key={`${mode}-${step}`}
            className={`flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pt-4 pb-3 lg:px-8 lg:pt-5 ${
              direction === "forward"
                ? "onboarding-step-forward"
                : "onboarding-step-back"
            }`}
          >
            {mode === "choose" ? (
              <>
                <h2
                  id={titleId}
                  className="thai-safe text-[24px] font-bold leading-tight tracking-tight text-[#161823] lg:text-[26px]"
                >
                  {isTh ? "คุณเข้าร่วมในฐานะอะไร?" : "How are you joining today?"}
                </h2>
                <p className="thai-safe mt-1.5 text-[13.5px] leading-relaxed text-[#6B6D76]">
                  {isTh
                    ? "เลือกบทบาทที่ตรงกับคุณเพื่อเปิดใช้งานแผนที่ 77 จังหวัดและตารางคะแนนลีคมหาวิทยาลัยอย่างถูกต้อง"
                    : "Choose your role to join the live 77-province territory battle and campus league."}
                </p>

                <div className="mt-5 flex flex-col gap-3">
                  {/* Option A: Verified GSA Batch 2 Ambassador */}
                  <button
                    type="button"
                    onClick={() => handleSelectRole("gsa")}
                    className="taste-card-interactive group flex w-full cursor-pointer flex-col gap-2.5 rounded-2xl border-2 border-[#E2E8F0] bg-white p-4 text-left transition-all hover:border-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF7E0] text-[#9A4A00]">
                          <ShieldCheck className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="thai-safe text-base font-bold text-[#0F172A]">
                            {isTh
                              ? "ฉันเป็น GSA Batch 2 ตัวจริง"
                              : "I'm a Verified GSA Batch 2"}
                          </p>
                          <p className="thai-safe text-xs text-[#64748B]">
                            {isTh
                              ? "มีรหัส GSATHB2xxx + ยืนยันชื่อจริง 2 ชั้น"
                              : "Has GSATHB2xxx ID + 2-factor official name check"}
                          </p>
                        </div>
                      </div>
                      <span className="tabular-nums shrink-0 rounded-full bg-[#FEF7E0] px-2.5 py-1 text-[11px] font-bold text-[#9A4A00]">
                        +10/+15 pts
                      </span>
                    </div>
                    <ul className="thai-safe flex flex-wrap gap-x-3 gap-y-1 pl-[52px] text-[11.5px] text-[#475569]">
                      <li>✓ {isTh ? "ลงคลิปภารกิจให้เพื่อนช่วยดัน" : "Submit mission clips"}</li>
                      <li>✓ {isTh ? "ปลดล็อกช่องในสมุดรุ่น 553 คน" : "Claim Mystery Dex seat"}</li>
                      <li>✓ {isTh ? "ติดอันดับ Top Bosses & แผนที่" : "Top Bosses + Territory Map"}</li>
                    </ul>
                  </button>

                  {/* Option B: Campus Supporter (Non-GSA Public Rally) */}
                  <button
                    type="button"
                    onClick={() => handleSelectRole("supporter")}
                    className="taste-card-interactive group flex w-full cursor-pointer flex-col gap-2.5 rounded-2xl border-2 border-[#1A73E8]/35 bg-[#F8FBFF] p-4 text-left transition-all hover:border-[#1A73E8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#1A73E8]">
                          <MapPin className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="thai-safe text-base font-bold text-[#0F172A]">
                            {isTh
                              ? "กองเชียร์กู้ศักดิ์ศรีมหาลัย (ไม่ใช่ GSA)"
                              : "Campus Supporter (Non-GSA)"}
                          </p>
                          <p className="thai-safe text-xs text-[#475569]">
                            {isTh
                              ? "บุคคลทั่วไป / เพื่อนร่วมสถาบัน · เข้าได้เลยใน 2 ขั้นตอน"
                              : "Students, alumni & friends · 2 quick steps, no GSA ID needed"}
                          </p>
                        </div>
                      </div>
                      <span className="tabular-nums shrink-0 rounded-full bg-[#E8F0FE] px-2.5 py-1 text-[11px] font-bold text-[#174EA6]">
                        +5 pts/Buzz
                      </span>
                    </div>
                    <ul className="thai-safe flex flex-wrap gap-x-3 gap-y-1 pl-[52px] text-[11.5px] text-[#475569]">
                      <li>✓ {isTh ? "เลือกมหาลัยจริงจาก 408 สถาบัน" : "Pick from 408 verified schools"}</li>
                      <li>✓ {isTh ? "ปั๊มใจดันจังหวัดบนแผนที่สด" : "Power your province on live map"}</li>
                      <li>· {isTh ? "ลงคลิปไม่ได้ (อัปเกรดเป็น GSA ทีหลังได้)" : "No clip uploads (upgrade anytime)"}</li>
                    </ul>
                  </button>
                </div>

                <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[11.5px] text-[#64748B] lg:bg-[#F8FAFC]">
                  <Users className="h-4 w-4 shrink-0 text-[#1A73E8]" aria-hidden="true" />
                  <p className="thai-safe">
                    {isTh
                      ? "บัญชี Google ของคุณ ("
                      : "Signed in as "}
                    <strong className="font-semibold text-[#0F172A]">
                      {profile.email}
                    </strong>
                    {isTh ? ") สามารถอัปเกรดเป็น GSA Batch 2 ตัวจริงได้ตลอดเวลาในหน้าโปรไฟล์" : " — you can upgrade to Verified GSA in Profile anytime."}
                  </p>
                </div>
              </>
            ) : (
              <>
                {isSupporterMode && rallyBannerUni ? (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#1A73E8]/30 bg-[#E8F0FE] px-3.5 py-2 text-xs text-[#174EA6]">
                    <span className="thai-safe font-semibold">
                      {isTh
                        ? `🗺️ เตรียมกู้จังหวัดให้ ${rallyBannerUni} (กรอกชื่อเล่นแล้วลุยเลย!)`
                        : `🗺️ Ready to rally for ${rallyBannerUni}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectRole("gsa")}
                      className="thai-safe cursor-pointer font-semibold underline underline-offset-2 hover:text-[#0F172A]"
                    >
                      {isTh ? "เป็น GSA? สลับโหมด" : "Are you GSA?"}
                    </button>
                  </div>
                ) : null}

                <h2
                  id={titleId}
                  className="thai-safe text-[24px] font-bold leading-tight tracking-tight text-[#161823] lg:text-[26px]"
                >
                  {stepMeta[step].title}
                </h2>
                <p className="thai-safe mt-1.5 text-[13.5px] leading-relaxed text-[#6B6D76]">
                  {stepMeta[step].subtitle}
                </p>

                {/* Step 0: 2-Factor Server-Side GSA Identity Verification */}
                {mode === "gsa" && step === 0 ? (
              <div className="mt-4 flex flex-col gap-4">
                {pendingHuntCode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setGsaId(pendingHuntCode);
                      setVerifiedPair(null);
                      setStep0Error(null);
                      fullNameInputRef.current?.focus();
                    }}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-[#1A73E8]/30 bg-[#E8F0FE] px-4 py-2.5 text-left text-xs font-semibold text-[#174EA6] transition-colors hover:bg-[#D2E3FC]"
                  >
                    <span className="thai-safe">
                      {isTh
                        ? `เพื่อนกำลังตามหารหัสนี้: ${pendingHuntCode} (แตะเพื่อเติมรหัส)`
                        : `Friend is hunting ${pendingHuntCode} (tap to fill)`}
                    </span>
                  </button>
                ) : null}

                {/* Field 1: GSA ID */}
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={gsaInputId}
                    className="thai-safe text-xs font-semibold text-[#161823]"
                  >
                    {t.onboarding.gsaIdLabel}
                  </label>
                  <span
                    id={gsaHintId}
                    className="thai-safe text-[11.5px] text-[#6B6D76]"
                  >
                    {isTh
                      ? "รูปแบบ: GSATHB ตามด้วยตัวเลข 4 หลัก (เช่น GSATHB2134)"
                      : "Format: GSATHB followed by 4 digits (e.g. GSATHB2134)"}
                  </span>
                  <div
                    className={`mt-0.5 flex h-[50px] items-center gap-2 rounded-2xl border px-4 transition-colors ${
                      gsaInlineError
                        ? "border-[#D93025] bg-[#FCE8E6]/50"
                        : matchesFullPattern
                          ? "border-[#14B86E]/50 bg-[#E6E6E8] lg:bg-[#F2F2F4]"
                          : "border-transparent bg-[#E6E6E8] lg:bg-[#F2F2F4]"
                    }`}
                  >
                    <input
                      ref={gsaInputRef}
                      id={gsaInputId}
                      type="text"
                      name="gsa_id"
                      required
                      maxLength={10}
                      value={gsaId}
                      aria-invalid={gsaInlineError ? "true" : "false"}
                      aria-describedby={gsaDescribedBy}
                      onBlur={() => setGsaFieldTouched(true)}
                      onChange={(e) => {
                        setGsaId(normalizeGsaId(e.target.value));
                        setVerifiedPair(null);
                        setStep0Error(null);
                        setStep0ErrorCode(null);
                        setDisputeOpen(false);
                        setDisputeSubmitted(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                        if (e.key === "Enter" && matchesFullPattern) {
                          e.preventDefault();
                          fullNameInputRef.current?.focus();
                        }
                      }}
                      placeholder="GSATHB2134"
                      autoCorrect="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      enterKeyHint="next"
                      className="tabular-nums h-full w-full bg-transparent text-[16px] font-medium uppercase text-[#161823] caret-[#FE2C55] outline-none placeholder:normal-case placeholder:font-normal placeholder:text-[#8A8B91]"
                    />
                    {gsaId ? (
                      <button
                        type="button"
                        aria-label={t.onboarding.clearAriaLabel}
                        onClick={() => {
                          setGsaId("");
                          setVerifiedPair(null);
                          setStep0Error(null);
                          gsaInputRef.current?.focus();
                        }}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8A8B91] text-white transition-colors hover:bg-[#6B6D76]"
                      >
                        <X className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                  {gsaInlineError ? (
                    <p
                      id={gsaErrorId}
                      className="thai-safe mt-0.5 flex items-center gap-1 text-xs font-medium text-[#D93025]"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{gsaInlineError}</span>
                    </p>
                  ) : null}
                </div>

                {/* Field 2: Official Thai Full Name (2-Factor Roster Verification) */}
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={fullNameInputId}
                    className="thai-safe text-xs font-semibold text-[#161823]"
                  >
                    {isTh
                      ? "ชื่อ-นามสกุลจริงภาษาไทย (ตามประกาศรายชื่อ Batch 2)"
                      : "Official Thai full name (from Batch 2 roster)"}
                  </label>
                  <span
                    id={fullNameHintId}
                    className="thai-safe text-[11.5px] text-[#6B6D76]"
                  >
                    {isTh
                      ? "พิมพ์ชื่อและนามสกุลภาษาไทยให้ตรงรายชื่อจริง (ไม่ต้องใส่คำนำหน้า นาย/นางสาว) เพื่อยืนยันว่าเป็นเจ้าของรหัสตัวจริง"
                      : "Enter your exact Thai first and last name (no title prefix) to prove ownership of this GSA ID"}
                  </span>
                  <div
                    className={`mt-0.5 flex h-[50px] items-center gap-2 rounded-2xl border px-4 transition-colors ${
                      fullNameInlineError || step0ErrorCode === "MISMATCH"
                        ? "border-[#D93025] bg-[#FCE8E6]/50"
                        : isStep0Verified
                          ? "border-[#14B86E] bg-[#F6FBF8]"
                          : "border-transparent bg-[#E6E6E8] lg:bg-[#F2F2F4]"
                    }`}
                  >
                    <input
                      ref={fullNameInputRef}
                      id={fullNameInputId}
                      type="text"
                      name="real_full_name"
                      required
                      maxLength={100}
                      value={realFullName}
                      aria-invalid={
                        fullNameInlineError || step0ErrorCode === "MISMATCH"
                          ? "true"
                          : "false"
                      }
                      aria-describedby={fullNameDescribedBy}
                      onBlur={() => setNameFieldTouched(true)}
                      onChange={(e) => {
                        setRealFullName(e.target.value);
                        setVerifiedPair(null);
                        setStep0Error(null);
                        setStep0ErrorCode(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                        if (e.key === "Enter" && matchesFullPattern && isFullNameEntered) {
                          e.preventDefault();
                          void handleVerifyAndAdvanceStep0();
                        }
                      }}
                      placeholder={isTh ? "เช่น สมชาย ใจดี" : "e.g. สมชาย ใจดี"}
                      enterKeyHint="next"
                      className="thai-safe h-full w-full bg-transparent text-[16px] font-medium text-[#161823] caret-[#FE2C55] outline-none placeholder:font-normal placeholder:text-[#8A8B91]"
                    />
                    {realFullName ? (
                      <button
                        type="button"
                        aria-label={t.onboarding.clearAriaLabel}
                        onClick={() => {
                          setRealFullName("");
                          setVerifiedPair(null);
                          setStep0Error(null);
                          fullNameInputRef.current?.focus();
                        }}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8A8B91] text-white transition-colors hover:bg-[#6B6D76]"
                      >
                        <X className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                  {fullNameInlineError ? (
                    <p
                      id={fullNameErrorId}
                      className="thai-safe mt-0.5 flex items-center gap-1 text-xs font-medium text-[#D93025]"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{fullNameInlineError}</span>
                    </p>
                  ) : null}
                </div>

                {/* Live Server Verification Feedback */}
                {isStep0Verified && verifiedPair ? (
                  <div className="flex items-center gap-3 rounded-2xl border border-[#14B86E]/35 bg-[#F6FBF8] px-4 py-3">
                    <CheckCircle2
                      className="h-5 w-5 shrink-0 text-[#14B86E]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="thai-safe text-xs font-medium text-[#137333]">
                        {isTh
                          ? "ยืนยันความเป็นเจ้าของรหัส GSA ตรงรายชื่อทางการแล้ว"
                          : "Verified against official GSA Batch 2 roster"}
                      </p>
                      <p className="thai-safe truncate text-sm font-semibold text-[#161823]">
                        {verifiedPair.gsaId} · {verifiedPair.officialName}
                      </p>
                    </div>
                  </div>
                ) : step0Error ? (
                  <div className="flex flex-col gap-2 rounded-2xl border border-[#D93025]/30 bg-[#FEF6F5] px-4 py-3 text-xs">
                    <div className="flex items-start gap-2 font-medium text-[#C5221F]">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="thai-safe leading-relaxed">{step0Error}</span>
                    </div>
                    {remainingAttempts !== null && step0ErrorCode !== "ALREADY_CLAIMED" ? (
                      <p className="thai-safe pl-6 text-[11px] text-[#7A271A]">
                        {isTh
                          ? `เหลือสิทธิ์ลองตรวจสอบอีก ${remainingAttempts} ครั้ง (ป้องกันการเดารหัสสุ่ม)`
                          : `${remainingAttempts} verification attempts remaining`}
                      </p>
                    ) : null}
                    <a
                      href={OFFICIAL_ROSTER_PUBLIC_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="thai-safe inline-flex w-fit items-center gap-1 pl-6 font-semibold text-[#174EA6] hover:underline"
                    >
                      <span>{t.onboarding.gsaCheckListLink}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                ) : null}

                {/* Instant GSA Hijack Dispute Form (when real owner's GSA ID was taken by someone else) */}
                {step0ErrorCode === "ALREADY_CLAIMED" && disputeOpen ? (
                  <div className="flex flex-col gap-2.5 rounded-2xl border border-[#FBBC04]/60 bg-[#FEF7E0] p-4 text-xs">
                    <div className="flex items-start gap-2 text-[#7C2D12]">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="thai-safe font-semibold">
                          {isTh
                            ? `นี่คือรหัส ${normalizedGsa} ของคุณจริงใช่ไหม?`
                            : `Is ${normalizedGsa} really yours?`}
                        </p>
                        <p className="thai-safe mt-0.5 leading-relaxed opacity-90">
                          {isTh
                            ? "ระบบตรวจสอบแล้วว่าชื่อ-นามสกุลของคุณตรงกับรายชื่อจริง ส่งคำร้องด้านล่างเพื่อให้แอดมินปลดรหัสออกจากผู้สวมสิทธิ์และคืนสิทธิ์ให้คุณทันที"
                            : "Your full name matches the official roster. Submit a dispute below so an admin can release the hijacked ID immediately."}
                        </p>
                      </div>
                    </div>

                    {disputeSubmitted ? (
                      <p className="thai-safe rounded-xl bg-white px-3 py-2 font-medium text-[#137333]">
                        {isTh
                          ? "ส่งคำร้องแจ้งถูกสวมสิทธิ์เรียบร้อยแล้ว แอดมินจะติดต่อกลับและปลดล็อกรหัสให้คุณโดยเร็วที่สุด"
                          : "Dispute ticket submitted! Admin will verify and release your GSA ID shortly."}
                      </p>
                    ) : (
                      <>
                        <input
                          type="text"
                          value={disputeContact}
                          onChange={(e) => setDisputeContact(e.target.value)}
                          placeholder={
                            isTh
                              ? "ช่องทางติดต่อกลับ (เช่น LINE ID หรือ IG @...)"
                              : "Contact handle (LINE ID or IG @...)"
                          }
                          maxLength={120}
                          className="thai-safe min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#1A73E8]"
                        />
                        <input
                          type="text"
                          value={disputeNote}
                          onChange={(e) => setDisputeNote(e.target.value)}
                          placeholder={
                            isTh
                              ? "รายละเอียดเพิ่มเติม / มหาลัยของคุณ (ไม่บังคับ)"
                              : "Additional note / your university (optional)"
                          }
                          maxLength={300}
                          className="thai-safe min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#1A73E8]"
                        />
                        <button
                          type="button"
                          disabled={disputeSubmitting}
                          onClick={() => void handleSubmitDispute()}
                          className="thai-safe inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-4 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {disputeSubmitting
                              ? isTh
                                ? "กำลังส่งคำร้อง..."
                                : "Submitting..."
                              : isTh
                                ? "ส่งคำร้องขอทวงคืนสิทธิ์รหัส GSA"
                                : "Report hijacked GSA ID"}
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                ) : null}

                {/* Accountability Notice (Records Real Google Email) */}
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[11.5px] text-[#475569] lg:bg-[#F8FAFC]">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#1A73E8]"
                    aria-hidden="true"
                  />
                  <p className="thai-safe leading-relaxed">
                    {isTh ? (
                      <>
                        ระบบจะบันทึกบัญชี Google{" "}
                        <strong className="font-semibold text-[#0F172A]">
                          {profile.email}
                        </strong>{" "}
                        คู่กับรหัส GSA นี้ถาวร หากมีการสวมสิทธิ์รหัสของเพื่อน เจ้าของตัวจริงสามารถแจ้งปลดสิทธิ์และตัดคะแนนได้ทันที
                      </>
                    ) : (
                      <>
                        Your Google account{" "}
                        <strong className="font-semibold text-[#0F172A]">
                          {profile.email}
                        </strong>{" "}
                        is permanently bound to this GSA ID. Impersonation can be disputed and revoked immediately.
                      </>
                    )}
                  </p>
                </div>

                {/* Rule Checklist */}
                <ul
                  aria-label={t.onboarding.gsaIdLabel}
                  className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-[#6B6D76]"
                >
                  <li className="flex items-center gap-1.5">
                    <Check
                      className={`h-3.5 w-3.5 shrink-0 stroke-[2.5] ${
                        startsWithPrefix ? "text-[#14B86E]" : "text-[#A0A1A8]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="thai-safe">{t.onboarding.gsaRulePrefix}</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check
                      className={`h-3.5 w-3.5 shrink-0 stroke-[2.5] ${
                        matchesFullPattern ? "text-[#14B86E]" : "text-[#A0A1A8]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="thai-safe">{t.onboarding.gsaRuleDigits}</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check
                      className={`h-3.5 w-3.5 shrink-0 stroke-[2.5] ${
                        isStep0Verified ? "text-[#14B86E]" : "text-[#A0A1A8]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="thai-safe">
                      {isTh ? "ชื่อจริงตรงรายชื่อทางการ" : "Official name verified"}
                    </span>
                  </li>
                </ul>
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

            {/* Step 2: Strict Verified Institution Selection (Thai + Vocational + Overseas) */}
            {step === 2 ? (
              <div className="mt-4 flex min-h-0 flex-1 flex-col">
                <div className="flex h-[50px] shrink-0 items-center gap-2.5 rounded-full bg-[#E6E6E8] px-4 lg:bg-[#F2F2F4]">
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
                      if (e.key === "Enter" && selectedUniversityEntry) {
                        e.preventDefault();
                        handleContinue();
                      }
                    }}
                    placeholder={
                      isTh
                        ? "ค้นหามหาลัยไทย, อาชีวะ/เทคนิค, หรือมหาลัยต่างประเทศ (เช่น CU, วท.สัตหีบ, NUS)"
                        : "Search verified Thai, vocational, or overseas university (e.g. CU, NUS, UCL)"
                    }
                    enterKeyHint="next"
                    aria-label={t.onboarding.universityLabel}
                    className="thai-safe h-full w-full bg-transparent text-[15px] text-[#161823] caret-[#FE2C55] outline-none placeholder:text-xs placeholder:text-[#8A8B91]"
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

                {/* Category Filter Tabs */}
                <div className="mt-2.5 flex shrink-0 flex-wrap gap-1.5">
                  {(
                    [
                      { id: "all" as const, label: isTh ? "ทั้งหมด (408)" : "All (408)" },
                      { id: "thai" as const, label: isTh ? "มหาลัยไทย" : "Thai Uni" },
                      { id: "vocational" as const, label: isTh ? "อาชีวะ / เทคนิค" : "Vocational" },
                      { id: "overseas" as const, label: isTh ? "ต่างประเทศ" : "Overseas" },
                    ]
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setUniGroup(cat.id)}
                      className={`thai-safe min-h-[30px] cursor-pointer rounded-full px-3 text-xs font-medium transition-colors ${
                        uniGroup === cat.id
                          ? "bg-[#161823] text-white"
                          : "bg-[#E6E6E8] text-[#475569] hover:bg-[#DCDCE0] lg:bg-[#F2F2F4]"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {selectedUniversityEntry ? (
                  <div className="mt-2.5 flex shrink-0 items-center gap-2 rounded-xl border border-[#14B86E]/35 bg-[#F6FBF8] px-3.5 py-2 text-xs font-medium text-[#137333]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="thai-safe truncate">
                      {isTh
                        ? `เลือกแล้ว: ${getCanonicalUniversityLabel(selectedUniversityEntry, locale)}`
                        : `Selected: ${getCanonicalUniversityLabel(selectedUniversityEntry, locale)}`}
                    </span>
                  </div>
                ) : null}

                <div
                  role="listbox"
                  aria-label={t.onboarding.universityLabel}
                  className="-mx-2 mt-2.5 flex-1 overflow-y-auto px-2 pb-2"
                >
                  {universityMatches.length > 0 ? (
                    <div className="flex flex-col divide-y divide-[rgba(22,24,35,0.06)]">
                      {universityMatches.slice(0, 60).map((entry) => {
                        const isSelected =
                          selectedUniversityEntry?.abbrEn === entry.abbrEn;
                        const catBadge =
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
                            onClick={() => handleSelectUniversity(entry)}
                            className={`flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                              isSelected
                                ? "bg-[#E6E6E8] lg:bg-[#F2F2F4]"
                                : "hover:bg-[rgba(22,24,35,0.04)]"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="thai-safe truncate text-[14.5px] font-medium text-[#161823]">
                                  {entry.category === "overseas"
                                    ? entry.nameEn
                                    : locale === "th"
                                      ? entry.nameTh
                                      : entry.nameEn}
                                </p>
                                {catBadge ? (
                                  <span className="thai-safe shrink-0 rounded bg-[#E8F0FE] px-1.5 py-0.5 text-[10px] font-medium text-[#174EA6]">
                                    {catBadge}
                                  </span>
                                ) : null}
                              </div>
                              <p className="thai-safe truncate text-xs text-[#6B6D76]">
                                {entry.abbrEn} · {entry.abbrTh}
                                {entry.category !== "overseas"
                                  ? ` · ${locale === "th" ? entry.nameEn : entry.nameTh}`
                                  : ""}
                              </p>
                            </div>
                            {isSelected ? (
                              <Check
                                className="h-4 w-4 shrink-0 text-[#14B86E] stroke-[2.5]"
                                aria-hidden="true"
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5 rounded-2xl border border-[#E2E8F0] bg-white p-4 text-xs lg:bg-[#F8FAFC]">
                      <p className="thai-safe font-semibold text-[#0F172A]">
                        {isTh
                          ? "ไม่พบสถาบันนี้ในรายชื่อที่รับรอง"
                          : "Institution not found in verified directory"}
                      </p>
                      <p className="thai-safe leading-relaxed text-[#64748B]">
                        {isTh
                          ? "เพื่อป้องกันการตั้งชื่อมหาลัยปลอมหรือพิมพ์สัญลักษณ์มั่ว (เช่น --) ระบบอนุญาตให้เลือกเฉพาะสถาบันจริงจากรายการเท่านั้น ลองค้นหาด้วยชื่อเต็มภาษาอังกฤษ หรือส่งคำขอให้แอดมินเพิ่มสถาบันจริงของคุณได้ทันที"
                          : "To keep the campus league fair and free of fake entries, only verified institutions can be selected. Try searching the English name or request an admin addition below."}
                      </p>

                      {uniReqSent ? (
                        <p className="thai-safe font-medium text-[#137333]">
                          {isTh
                            ? "ส่งคำขอเพิ่มสถาบันเรียบร้อยแล้ว แอดมินจะตรวจสอบและเพิ่มให้โดยเร็วที่สุด"
                            : "Request received — admin will verify and add your institution shortly."}
                        </p>
                      ) : !uniRequestOpen ? (
                        <button
                          type="button"
                          onClick={() => {
                            setUniReqName(cleanUniversity);
                            setUniRequestOpen(true);
                          }}
                          className="thai-safe inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-xl bg-[#E8F0FE] px-3.5 py-2 font-semibold text-[#174EA6] hover:bg-[#D2E3FC]"
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {isTh
                              ? "ขอให้แอดมินเพิ่มสถาบันจริงของคุณ"
                              : "Request admin to add your institution"}
                          </span>
                        </button>
                      ) : (
                        <div className="flex flex-col gap-2 pt-1">
                          <input
                            type="text"
                            value={uniReqName}
                            onChange={(e) => setUniReqName(e.target.value)}
                            placeholder={
                              isTh
                                ? "ชื่อเต็มสถาบันจริง (ไทยหรืออังกฤษ)"
                                : "Full official institution name"
                            }
                            maxLength={120}
                            className="thai-safe min-h-[38px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#1A73E8]"
                          />
                          <input
                            type="text"
                            value={uniReqType}
                            onChange={(e) => setUniReqType(e.target.value)}
                            placeholder={
                              isTh
                                ? "ประเทศ / ประเภท (เช่น เทคนิคไทย, สหราชอาณาจักร)"
                                : "Country / type"
                            }
                            maxLength={80}
                            className="thai-safe min-h-[38px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#1A73E8]"
                          />
                          <input
                            type="text"
                            value={uniReqNote}
                            onChange={(e) => setUniReqNote(e.target.value)}
                            placeholder={
                              isTh
                                ? "ลิงก์เว็บไซต์สถาบัน (ถ้ามี)"
                                : "Official website URL (optional)"
                            }
                            maxLength={200}
                            className="thai-safe min-h-[38px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#1A73E8]"
                          />
                          <button
                            type="button"
                            disabled={uniReqSending}
                            onClick={() => void handleSubmitMissingUniRequest()}
                            className="thai-safe inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl bg-[#1A73E8] px-4 text-xs font-semibold text-white hover:bg-[#1557B0] disabled:opacity-50"
                          >
                            {uniReqSending
                              ? isTh
                                ? "กำลังส่งคำขอ..."
                                : "Sending..."
                              : isTh
                                ? "ส่งคำขอเพิ่มสถาบันจริง"
                                : "Send institution request"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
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
              </>
            )}
          </div>

          {/* Footer CTA Bar (hidden on Role Picker step since tapping either card advances immediately) */}
          {mode !== "choose" ? (
            <footer className="shrink-0 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] pt-3 lg:flex lg:items-center lg:justify-between lg:gap-4 lg:border-t lg:border-[rgba(22,24,35,0.08)] lg:px-8 lg:py-5">
              <div className="hidden lg:block">
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={isPending || isVerifying}
                  className="thai-safe inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-[#575962] transition-colors hover:bg-[#F2F2F4] hover:text-[#161823] disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                  <span>{t.onboarding.backAriaLabel}</span>
                </button>
              </div>

              <button
                type="button"
                disabled={isPending || isVerifying || !canAdvance}
                onClick={handleContinue}
                className={`thai-safe flex h-[52px] w-full cursor-pointer items-center justify-center rounded-full text-[15.5px] font-semibold text-white transition-all focus-visible:outline-2 focus-visible:outline-offset-2 lg:h-[48px] lg:w-auto lg:min-w-[216px] lg:px-8 lg:text-[15px] ${
                  isSupporterMode
                    ? isPending || !canAdvance
                      ? "cursor-not-allowed bg-[#93C5FD] focus-visible:outline-[#1A73E8]"
                      : "bg-[#1A73E8] hover:bg-[#1557B0] active:scale-[0.99] focus-visible:outline-[#1A73E8]"
                    : isPending || isVerifying || !canAdvance
                      ? "cursor-not-allowed bg-[#F39EB0] focus-visible:outline-[#FE2C55]"
                      : "bg-[#FE2C55] hover:bg-[#E8254B] active:scale-[0.99] focus-visible:outline-[#FE2C55]"
                }`}
              >
                {isSupporterMode
                  ? step === 2
                    ? isPending
                      ? isTh
                        ? "กำลังเปิดสิทธิ์กองเชียร์..."
                        : "Joining..."
                      : isTh
                        ? "เริ่มปั๊มใจกู้จังหวัดเลย!"
                        : "Start Campus Rally!"
                    : t.onboarding.continueButton
                  : step === 0
                    ? isVerifying
                      ? isTh
                        ? "กำลังตรวจสอบตัวตน..."
                        : "Verifying..."
                      : isTh
                        ? "ตรวจสอบตัวตนและดำเนินการต่อ"
                        : "Verify & continue"
                    : step < 3
                      ? t.onboarding.continueButton
                      : isPending
                        ? t.onboarding.savingButton
                        : t.onboarding.submitButton}
              </button>
            </footer>
          ) : null}
        </div>
      </div>
    </div>
  );
}
