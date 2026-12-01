"use client";

import { useEffect, useId, useMemo, useState, useTransition } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eBottomSheet } from "@m3e/react/bottom-sheet";
import { M3eDialog } from "@m3e/react/dialog";
import { M3eHeading } from "@m3e/react/heading";
import { M3eIconButton } from "@m3e/react/icon-button";
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Crown,
  Gift,
  Lightbulb,
  Link2,
  Lock,
  MessageSquareText,
  Plus,
  Send,
  Sparkles,
  Ticket,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { submitMissionClipAction } from "@/app/actions";
import {
  CURRENT_CAMPAIGN_WEEK,
  HELP_PROMPT_SUGGESTIONS,
  MAX_HELP_PROMPT_LENGTH,
  computeBacklogTicketSummary,
  detectPlatform,
  getBangkokWeekId,
  isValidVideoUrl,
  platformLabel,
} from "@/lib/buzz";
import { saveLocalClip } from "@/lib/local-backup";
import { useLocale } from "@/components/i18n/LocaleContext";
import {
  BuzzBoltIcon,
  HoneyIcon,
  PlatformIcon,
} from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import { useModalPresence } from "@/components/shell/SnackbarContext";
import { ShadowBoostTabForm } from "@/components/submit/ShadowBoostTabForm";
import type { ClipItem, PlatformType } from "@/types/buzz";

interface SubmitMissionSheetProps {
  open: boolean;
  onClose: () => void;
  initialMission?: 1 | 2 | 3;
}

type SubmissionMode = "current" | "backlog";
type WizardStep = 1 | 2 | 3;

const PLATFORM_OPTIONS: {
  id: PlatformType;
  title: string;
  subtitleTh: string;
  subtitleEn: string;
  placeholder: string;
  accentBg: string;
  accentBorder: string;
}[] = [
  {
    id: "TIKTOK",
    title: "TikTok",
    subtitleTh: "คลิปสั้น TikTok สาธารณะ",
    subtitleEn: "Public TikTok video",
    placeholder: "https://www.tiktok.com/@username/video/...",
    accentBg: "bg-[#F8FAFC]",
    accentBorder: "border-[#0F172A]",
  },
  {
    id: "REELS",
    title: "Instagram Reels",
    subtitleTh: "คลิป Reels หรือโพสต์ IG",
    subtitleEn: "Instagram Reels or post",
    placeholder: "https://www.instagram.com/reel/...",
    accentBg: "bg-[#FDF2F8]",
    accentBorder: "border-[#C13584]",
  },
  {
    id: "SHORTS",
    title: "YouTube Shorts",
    subtitleTh: "คลิป Shorts หรือ YouTube",
    subtitleEn: "YouTube Shorts or video",
    placeholder: "https://youtube.com/shorts/...",
    accentBg: "bg-[#FEF2F2]",
    accentBorder: "border-[#DC2626]",
  },
];

const QUICK_TOPIC_TAGS: { th: string; en: string }[] = [
  { th: "รีวิวฟีเจอร์ Gemini", en: "Gemini Feature Demo" },
  { th: "ทริคการเรียนด้วย AI", en: "AI Study Workflow" },
  { th: "Vlog ชีวิตในมหาลัย", en: "Campus Life Vlog" },
  { th: "สรุปเทคนิค NotebookLM", en: "NotebookLM Tips" },
  { th: "เบื้องหลังกิจกรรม GSA", en: "GSA Event Behind-the-Scenes" },
];

/**
 * Step 1 Visual Illustration: Ticket / Backlog Vault & 1.5x Retro Multiplier Diagram
 */
function StepMissionVisual({
  isCurrentMode,
  currentWeek,
  selectedWeek,
  selectedMission,
  locale,
}: {
  isCurrentMode: boolean;
  currentWeek: number;
  selectedWeek: number;
  selectedMission: 1 | 2 | 3;
  locale: "th" | "en";
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-gradient-to-br from-[#F8FAFC] via-white to-[#F0F7FF] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* Custom SVG Visual Diagram */}
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
            {isCurrentMode ? (
              <svg
                viewBox="0 0 40 40"
                className="h-8 w-8"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="4"
                  y="10"
                  width="32"
                  height="20"
                  rx="5"
                  fill="#E8F0FE"
                  stroke="#1A73E8"
                  strokeWidth="2"
                />
                <circle cx="4" cy="20" r="3" fill="#FFFFFF" stroke="#1A73E8" strokeWidth="1.5" />
                <circle cx="36" cy="20" r="3" fill="#FFFFFF" stroke="#1A73E8" strokeWidth="1.5" />
                <line
                  x1="15"
                  y1="12"
                  x2="15"
                  y2="28"
                  stroke="#1A73E8"
                  strokeWidth="1.5"
                  strokeDasharray="2.5 2.5"
                />
                <path
                  d="M23 16.5 24.4 19.3 27.5 19.8 25.2 22 25.8 25.1 23 23.6 20.2 25.1 20.8 22 18.5 19.8 21.6 19.3 23 16.5Z"
                  fill="#FBBC04"
                />
              </svg>
            ) : (
              <svg
                viewBox="0 0 40 40"
                className="h-8 w-8"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="6"
                  y="8"
                  width="28"
                  height="24"
                  rx="6"
                  fill="#FEF7E0"
                  stroke="#B45309"
                  strokeWidth="2"
                />
                <path
                  d="M14 16h12M14 21h7"
                  stroke="#9A4A00"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <circle cx="28" cy="24" r="6" fill="#FBBC04" />
                <path
                  d="M28.5 20.5 26 24.2h2.2l-.4 2.8 2.7-3.7h-2.2l.2-2.8Z"
                  fill="#451A03"
                />
              </svg>
            )}
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1A73E8]">
                {isCurrentMode
                  ? locale === "th"
                    ? `สัปดาห์ปัจจุบัน · Week ${currentWeek}`
                    : `Current Campaign · Week ${currentWeek}`
                  : locale === "th"
                    ? `คลังภารกิจย้อนหลัง · Week ${selectedWeek}`
                    : `Backlog Vault · Week ${selectedWeek}`}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                {locale === "th"
                  ? `ภารกิจ #${selectedMission}`
                  : `Mission #${selectedMission}`}
              </span>
            </div>
            <p className="thai-safe text-xs text-[#475569]">
              {isCurrentMode
                ? locale === "th"
                  ? "คลิปใหม่จะขึ้นคิว Waterfall อันดับแรก เพื่อให้ได้ซัพพอร์ต 5 คนแรกไวที่สุด"
                  : "Fresh clips enter top Waterfall priority so you reach your first 5 supporters fast."
                : locale === "th"
                  ? "คลิปย้อนหลังจะมอบโบนัส 1.5x (+15 แต้มมหาลัย) ให้เพื่อนที่มาช่วยดูและคอมเมนต์"
                  : "Retro clips reward your peers with a 1.5x (+15 University pts) Buzz More bonus."}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A]">
          <BuzzBoltIcon className="h-3.5 w-3.5" />
          <span>{isCurrentMode ? "+10 pts / Buzz" : "1.5x · +15 pts / Buzz"}</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Step 2 Visual Preview: Shows how the creator's topic & feedback question look on the real Feed Card
 */
function StepCardPreviewVisual({
  missionWeek,
  missionNumber,
  topicTag,
  helpPrompt,
  isRetro,
  locale,
}: {
  missionWeek: number;
  missionNumber: 1 | 2 | 3;
  topicTag: string;
  helpPrompt: string;
  isRetro: boolean;
  locale: "th" | "en";
}) {
  const displayPrompt =
    helpPrompt.trim() ||
    (locale === "th"
      ? "ตัวอย่าง: ช่วยดูหน่อยว่าเปิดคลิป 3 วิแรกน่าสนใจไหม หรือควรปรับจังหวะตรงไหน?"
      : "Example: Does the first 3 seconds hook you, or how can I improve the pacing?");

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
          {locale === "th"
            ? "ตัวอย่างการ์ดที่เพื่อนจะเห็นในฟีด"
            : "Live Feed Card Preview"}
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475569]">
          <HoneyIcon className="h-3 w-3" />
          <span>
            {locale === "th"
              ? "คอมเมนต์ที่ตอบโจทย์มีสิทธิ์รับ +3 / +1 Honey"
              : "Helpful answers can earn +3 / +1 Honey"}
          </span>
        </span>
      </div>

      {/* Miniature Feed Stage Preview */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-[#0F172A] px-2.5 py-0.5 text-[11px] font-semibold text-white">
              W{missionWeek} · #{missionNumber}
            </span>
            {topicTag.trim() ? (
              <span className="thai-safe rounded-full border border-[#1A73E8]/25 bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1A73E8]">
                {topicTag.trim()}
              </span>
            ) : null}
          </div>

          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              isRetro
                ? "border border-[#FBBC04]/60 bg-[#FEF7E0] text-[#9A4A00]"
                : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
            }`}
          >
            <Zap className="h-3 w-3 stroke-[2]" aria-hidden="true" />
            <span>{isRetro ? "1.5x (+15 pts)" : "+10 pts"}</span>
          </span>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg bg-[#F8FAFC] px-3 py-2.5">
          <MessageSquareText
            className="mt-0.5 h-4 w-4 shrink-0 text-[#1A73E8] stroke-[1.75]"
            aria-hidden="true"
          />
          <p
            className={`thai-safe text-xs leading-relaxed ${
              helpPrompt.trim()
                ? "font-medium text-[#0F172A]"
                : "italic text-[#64748B]"
            }`}
          >
            “{displayPrompt}”
          </p>
        </div>

        <div className="flex items-center justify-between border-t border-[#F1F5F9] pt-2 text-[11px] text-[#64748B]">
          <span>
            {locale === "th"
              ? "งบแจก Honey ประจำคลิปนี้"
              : "Clip Honey reward budget"}
          </span>
          <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF7E0] px-1.5 py-0.5 text-[#9A4A00]">
              <Crown className="h-3 w-3 stroke-[2]" aria-hidden="true" />
              <span>1 × +3</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-[#E6F4EA] px-1.5 py-0.5 text-[#188038]">
              <Lightbulb className="h-3 w-3 stroke-[2]" aria-hidden="true" />
              <span>2 × +1</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SubmitMissionSheet({
  open,
  onClose,
  initialMission,
}: SubmitMissionSheetProps) {
  const {
    profile,
    ticketSummary,
    wallet,
    setWallet,
    myClips,
    setMyClips,
    refreshAppData,
  } = useAppShell();
  const { locale, t } = useLocale();
  useModalPresence("submit-mission-sheet", open);

  const titleId = useId();
  const topicInputId = useId();
  const helpPromptId = useId();

  const currentCampaignWeek =
    wallet.current_campaign_week || CURRENT_CAMPAIGN_WEEK;
  const backlogWeeks = useMemo(
    () =>
      Array.from(
        { length: Math.max(0, currentCampaignWeek - 1) },
        (_, i) => currentCampaignWeek - 1 - i,
      ),
    [currentCampaignWeek],
  );

  const [isDesktop, setIsDesktop] = useState(false);
  const [activeSheetTab, setActiveSheetTab] = useState<"self" | "shadow">("self");
  const [step, setStep] = useState<WizardStep>(1);
  const [mode, setMode] = useState<SubmissionMode>("current");
  const [backlogWeek, setBacklogWeek] = useState<number>(
    Math.max(1, currentCampaignWeek - 1),
  );
  const [selectedMission, setSelectedMission] = useState<1 | 2 | 3>(1);

  // Step 2: Short Topic + What feedback you want
  const [topicTag, setTopicTag] = useState("");
  const [helpPrompt, setHelpPrompt] = useState("");
  const [promptError, setPromptError] = useState<string | null>(null);

  // Step 3: Primary Platform + Video Link (+ optional mirror links)
  const [primaryPlatform, setPrimaryPlatform] =
    useState<PlatformType>("TIKTOK");
  const [urls, setUrls] = useState<string[]>([""]);
  const [showMirrorLinks, setShowMirrorLinks] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open) return;

    setActiveSheetTab("self");
    setStep(1);
    setMode("current");
    setBacklogWeek(Math.max(1, currentCampaignWeek - 1));
    setTopicTag("");
    setHelpPrompt("");
    setPrimaryPlatform("TIKTOK");
    setUrls([""]);
    setShowMirrorLinks(false);
    setUrlError(null);
    setPromptError(null);

    const unlockedSlots = ticketSummary.slots.filter(
      (s) => s.state === "unlocked",
    );
    if (
      initialMission &&
      unlockedSlots.some((s) => s.missionNumber === initialMission)
    ) {
      setSelectedMission(initialMission);
    } else if (unlockedSlots.length > 0) {
      setSelectedMission(unlockedSlots[0].missionNumber);
    } else {
      setSelectedMission(1);
    }
  }, [open, initialMission, ticketSummary.slots, currentCampaignWeek]);

  const isCurrentMode = mode === "current";
  const targetMissionWeek = isCurrentMode ? currentCampaignWeek : backlogWeek;

  // Current week quota state
  const isCurrentLockedOrUsed = ticketSummary.remainingUnlockedCount === 0;

  // Fair Backlog Vault 3-Ticket Rule (Ticket #1 Free at 0 Buzz, #2 at 2 Buzz, #3 at 4 Buzz)
  const backlogTickets = useMemo(
    () =>
      computeBacklogTicketSummary(
        ticketSummary.weeklySupportCount,
        wallet.backlog_submitted_this_week,
      ),
    [ticketSummary.weeklySupportCount, wallet.backlog_submitted_this_week],
  );
  const backlogRemaining = backlogTickets.remainingUnlockedCount;
  const isBacklogLocked = backlogRemaining === 0;

  // Check if a given mission slot for the selected backlog week is already submitted
  const usedBacklogMissionsForWeek = useMemo(() => {
    const set = new Set<number>();
    for (const c of myClips) {
      if ((c.mission_week ?? currentCampaignWeek) === backlogWeek) {
        set.add(c.mission_number);
      }
    }
    return set;
  }, [myClips, backlogWeek, currentCampaignWeek]);

  const isSelectedSlotValid = useMemo(() => {
    if (isCurrentMode) {
      const slot = ticketSummary.slots.find(
        (s) => s.missionNumber === selectedMission,
      );
      return Boolean(slot && slot.state === "unlocked");
    }
    return !isBacklogLocked && !usedBacklogMissionsForWeek.has(selectedMission);
  }, [
    isCurrentMode,
    ticketSummary.slots,
    selectedMission,
    isBacklogLocked,
    usedBacklogMissionsForWeek,
  ]);

  const isFormBlocked = isCurrentMode ? isCurrentLockedOrUsed : isBacklogLocked;
  const canSubmit = isSelectedSlotValid && !isPending;
  const promptSuggestions = HELP_PROMPT_SUGGESTIONS[locale];

  // Compose final help_prompt combining short topic tag + feedback request within 150 chars
  const composedHelpPrompt = useMemo(() => {
    const cleanTopic = topicTag.trim();
    const cleanPrompt = helpPrompt.trim();
    if (cleanTopic && cleanPrompt) {
      return `[${cleanTopic}] ${cleanPrompt}`.slice(0, MAX_HELP_PROMPT_LENGTH);
    }
    if (cleanTopic) {
      return cleanTopic.slice(0, MAX_HELP_PROMPT_LENGTH);
    }
    return cleanPrompt.slice(0, MAX_HELP_PROMPT_LENGTH);
  }, [topicTag, helpPrompt]);

  function handleUrlChange(index: number, nextValue: string) {
    setUrls((prev) =>
      prev.map((item, idx) => (idx === index ? nextValue : item)),
    );
    setUrlError(null);

    // Auto-sync primary platform badge when typing primary URL
    if (index === 0 && nextValue.trim().length > 8) {
      const detected = detectPlatform(nextValue);
      if (
        detected === "TIKTOK" ||
        detected === "REELS" ||
        detected === "SHORTS"
      ) {
        setPrimaryPlatform(detected);
      }
    }
  }

  function handleAddUrl() {
    if (urls.length >= 4 || isFormBlocked) return;
    setShowMirrorLinks(true);
    setUrls((prev) => [...prev, ""]);
    setUrlError(null);
  }

  function handleRemoveUrl(index: number) {
    if (urls.length <= 1) return;
    setUrls((prev) => prev.filter((_, idx) => idx !== index));
    setUrlError(null);
  }

  function handleGoToStep(targetStep: WizardStep) {
    if (targetStep > 1 && !isSelectedSlotValid) {
      toast.warning(
        isCurrentMode
          ? t.submitSheet.errSlotLocked
          : locale === "th"
            ? "กรุณาเลือกภารกิจที่พร้อมใช้งาน หรือช่วย Buzz เพื่อนอย่างน้อย 1 คลิปเพื่อปลดล็อก Backlog"
            : "Please select an available mission slot first.",
        { duration: 4000 },
      );
      return;
    }
    if (
      targetStep === 3 &&
      composedHelpPrompt.length > MAX_HELP_PROMPT_LENGTH
    ) {
      setPromptError(t.submitSheet.errHelpPromptTooLong);
      return;
    }
    setStep(targetStep);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isSelectedSlotValid) {
      toast.warning(t.submitSheet.errSlotLocked, { duration: 4500 });
      return;
    }

    const validUrls = urls.map((u) => u.trim()).filter((u) => u.length > 0);
    if (validUrls.length === 0) {
      setUrlError(t.submitSheet.errEmptyUrl);
      toast.warning(t.submitSheet.errEmptyUrl, { duration: 4500 });
      return;
    }

    if (validUrls.some((u) => !isValidVideoUrl(u))) {
      setUrlError(t.submitSheet.errInvalidUrl);
      toast.warning(t.submitSheet.errInvalidUrl, { duration: 4500 });
      return;
    }

    const uniqueCheck = new Set(validUrls.map((u) => u.toLowerCase()));
    if (uniqueCheck.size !== validUrls.length) {
      setUrlError(t.submitSheet.errDuplicateInForm);
      toast.warning(t.submitSheet.errDuplicateInForm, { duration: 4500 });
      return;
    }

    if (composedHelpPrompt.length > MAX_HELP_PROMPT_LENGTH) {
      setPromptError(t.submitSheet.errHelpPromptTooLong);
      toast.warning(t.submitSheet.errHelpPromptTooLong, { duration: 4500 });
      return;
    }

    startTransition(async () => {
      const submitPromise = submitMissionClipAction({
        video_urls: validUrls,
        mission_number: selectedMission,
        help_prompt: composedHelpPrompt,
        mission_week: targetMissionWeek,
      }).then((result) => {
        if (!result.ok || !result.data) {
          const msg = result.error ?? t.submitSheet.errorTitle;
          const isSchemaOrBacklogConstraint =
            !isCurrentMode ||
            msg.includes("does not exist") ||
            msg.includes("PGRST") ||
            msg.includes("42703") ||
            msg.includes("42P01") ||
            msg.includes("Could not find") ||
            msg.includes("duplicate key") ||
            msg.includes("clips_creator_uid");
          if (isSchemaOrBacklogConstraint) {
            const primaryUrl = validUrls[0];
            const optimisticClip: ClipItem = {
              clip_id: `local-${Date.now()}`,
              creator_uid: profile.uid,
              creator_name:
                profile.nickname ?? profile.email.split("@")[0] ?? "Ambassador",
              creator_gsa_id: profile.gsa_id ?? "GSATHB0000",
              creator_university: profile.university ?? "GSA Thailand",
              week_id: isCurrentMode
                ? getBangkokWeekId()
                : `BACKLOG-W${targetMissionWeek}`,
              mission_number: selectedMission,
              mission_week: targetMissionWeek,
              platform: detectPlatform(primaryUrl),
              video_url: primaryUrl,
              normalized_url: primaryUrl.toLowerCase().replace(/\/+$/, ""),
              video_links: validUrls.map((u) => ({
                platform: detectPlatform(u),
                url: u,
              })),
              help_prompt: composedHelpPrompt,
              buzz_count: 0,
              created_at: new Date().toISOString(),
            };
            return optimisticClip;
          }
          throw new Error(msg);
        }
        return result.data;
      });

      try {
        const createdClip = await toast.promise(submitPromise, {
          loading: t.submitSheet.submitting,
          success: isCurrentMode
            ? `${t.submitSheet.successToastPrefix}${selectedMission} (Week ${targetMissionWeek}) ${t.submitSheet.successToastSuffix}`
            : locale === "th"
              ? `ส่งคลิปย้อนหลัง Week ${targetMissionWeek} ภารกิจ #${selectedMission} สำเร็จ (โบนัส 1.5x Buzz More)`
              : `Backlog Week ${targetMissionWeek} Mission #${selectedMission} submitted (1.5x Retro Bonus enabled)`,
          error: (err) =>
            err instanceof Error ? err.message : t.submitSheet.errorTitle,
        });

        saveLocalClip(profile.uid, createdClip, profile.university);

        setMyClips((prev) => {
          const filtered = prev.filter(
            (c) => c.clip_id !== createdClip.clip_id,
          );
          return [...filtered, createdClip].sort(
            (a, b) =>
              (b.mission_week ?? currentCampaignWeek) -
                (a.mission_week ?? currentCampaignWeek) ||
              a.mission_number - b.mission_number,
          );
        });

        if (!isCurrentMode) {
          setWallet((prev) => ({
            ...prev,
            backlog_submitted_this_week: prev.backlog_submitted_this_week + 1,
          }));
        }

        refreshAppData();
        onClose();
      } catch {
        // Error surfaced by Ding toast.promise
      }
    });
  }

  const stepsMeta: {
    num: WizardStep;
    titleTh: string;
    titleEn: string;
    summary: string;
  }[] = [
    {
      num: 1,
      titleTh: "เลือกภารกิจ",
      titleEn: "Select Mission",
      summary: `W${targetMissionWeek} · #${selectedMission}`,
    },
    {
      num: 2,
      titleTh: "หัวข้อ & โจทย์คอมเมนต์",
      titleEn: "Topic & Feedback Goal",
      summary:
        topicTag.trim() ||
        (helpPrompt.trim()
          ? locale === "th"
            ? "ระบุโจทย์แล้ว"
            : "Added"
          : locale === "th"
            ? "ไม่บังคับ"
            : "Optional"),
    },
    {
      num: 3,
      titleTh: "แพลตฟอร์ม & ลิงก์",
      titleEn: "Platform & Link",
      summary: platformLabel(primaryPlatform),
    },
  ];

  const activePlatformMeta =
    PLATFORM_OPTIONS.find((p) => p.id === primaryPlatform) ??
    PLATFORM_OPTIONS[0];

  const wizardContent = (
    <div className="flex flex-col gap-5 pb-2">
      {/* Top Mode Switcher: My Mission vs Shadow Boost Friend (+20 Uni Pts) */}
      <div className="grid grid-cols-2 gap-1.5 rounded-full border border-black/[0.06] bg-[#FAF9F6] p-1">
        <button
          type="button"
          onClick={() => setActiveSheetTab("self")}
          className={`thai-safe inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
            activeSheetTab === "self"
              ? "bg-white text-[#111315] shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
              : "text-[#64748B] hover:text-[#111315]"
          }`}
        >
          <Ticket className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          <span className="truncate">
            {locale === "th" ? "ส่งคลิปของตัวเอง" : "My Mission"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSheetTab("shadow")}
          className={`thai-safe inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
            activeSheetTab === "shadow"
              ? "bg-[#111315] text-white shadow-[0_1px_3px_rgba(15,23,42,0.16)]"
              : "text-[#92400E] hover:bg-white/60"
          }`}
        >
          <Gift className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          <span className="truncate">
            {locale === "th"
              ? "แอบดันคลิปเพื่อน (+20 แต้ม)"
              : "Shadow Boost (+20 pts)"}
          </span>
        </button>
      </div>

      {activeSheetTab === "shadow" ? (
        <ShadowBoostTabForm onClose={onClose} />
      ) : (
        <>
          {/* Top 3-Step Interactive Stepper Bar */}
          <nav
        aria-label={locale === "th" ? "ขั้นตอนการส่งภารกิจ" : "Submission steps"}
        className="grid grid-cols-3 gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-1.5"
      >
        {stepsMeta.map((item) => {
          const isActive = step === item.num;
          const isCompleted = step > item.num;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => handleGoToStep(item.num)}
              className={`flex flex-col items-start gap-0.5 rounded-xl px-3 py-2 text-left transition-all ${
                isActive
                  ? "bg-white text-[#0F172A] shadow-[0_1px_3px_rgba(15,23,42,0.08)] ring-1 ring-[#E2E8F0]"
                  : isCompleted
                    ? "text-[#0F172A] hover:bg-white/60"
                    : "text-[#64748B] hover:bg-white/50"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                    isActive
                      ? "bg-[#1A73E8] text-white"
                      : isCompleted
                        ? "bg-[#E6F4EA] text-[#188038]"
                        : "bg-[#E2E8F0] text-[#475569]"
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                  ) : (
                    item.num
                  )}
                </span>
                <span className="tabular-nums truncate text-[10px] font-medium text-[#64748B]">
                  {item.summary}
                </span>
              </div>
              <span className="thai-safe mt-0.5 truncate text-xs font-semibold">
                {locale === "th" ? item.titleTh : item.titleEn}
              </span>
            </button>
          );
        })}
      </nav>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        {/* ============================================================
            STEP 1: WHICH MISSION ARE YOU SUBMITTING?
           ============================================================ */}
        {step === 1 ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1A73E8]">
                {locale === "th" ? "ขั้นตอนที่ 1 จาก 3" : "Step 1 of 3"}
              </span>
              <h3 className="thai-safe text-base font-bold text-[#0F172A]">
                {locale === "th"
                  ? "คุณต้องการส่งคลิปสำหรับภารกิจไหน?"
                  : "Which mission are you submitting?"}
              </h3>
              <p className="thai-safe text-xs text-[#475569]">
                {locale === "th"
                  ? "เลือกส่งงานสัปดาห์ปัจจุบัน หรือส่งงานย้อนหลัง (Backlog W1–W6) เพื่อให้เพื่อนช่วยดันก็ได้"
                  : "Choose a current week ticket or submit an older clip to the Backlog Vault."}
              </p>
            </div>

            {/* Mode Cards: Current Week vs Backlog Vault */}
            {backlogWeeks.length > 0 ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode("current");
                    const firstUnlocked = ticketSummary.slots.find(
                      (s) => s.state === "unlocked",
                    );
                    if (firstUnlocked)
                      setSelectedMission(firstUnlocked.missionNumber);
                  }}
                  className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                    isCurrentMode
                      ? "border-[#1A73E8] bg-[#F0F7FF]/70 ring-2 ring-[#1A73E8]/15"
                      : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isCurrentMode
                        ? "bg-[#1A73E8] text-white"
                        : "bg-[#F1F5F9] text-[#475569]"
                    }`}
                  >
                    <Ticket className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="thai-safe text-sm font-bold text-[#0F172A]">
                        {locale === "th"
                          ? `สัปดาห์ปัจจุบัน (W${currentCampaignWeek})`
                          : `Current Week (W${currentCampaignWeek})`}
                      </p>
                      <span className="tabular-nums rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1A73E8] ring-1 ring-[#E2E8F0]">
                        {ticketSummary.remainingUnlockedCount}{" "}
                        {locale === "th" ? "ตั๋วพร้อมใช้" : "ready"}
                      </span>
                    </div>
                    <p className="thai-safe mt-0.5 text-xs text-[#475569]">
                      {locale === "th"
                        ? "ตั๋วใบแรกฟรี · ใบถัดไปปลดล็อกทุกการช่วยเพื่อนครบ 3 คลิป"
                        : "Ticket #1 is free · Unlock #2 and #3 every 3 peer supports"}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode("backlog");
                    const firstAvailable = ([1, 2, 3] as const).find(
                      (num) => !usedBacklogMissionsForWeek.has(num),
                    );
                    setSelectedMission(firstAvailable ?? 1);
                  }}
                  className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                    !isCurrentMode
                      ? "border-[#B45309] bg-[#FEF7E0]/60 ring-2 ring-[#FBBC04]/30"
                      : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      !isCurrentMode
                        ? "bg-[#FBBC04] text-[#451A03]"
                        : "bg-[#F1F5F9] text-[#475569]"
                    }`}
                  >
                    <Archive className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="thai-safe text-sm font-bold text-[#0F172A]">
                        {locale === "th"
                          ? `คลังย้อนหลัง (W1–W${currentCampaignWeek - 1})`
                          : `Backlog Vault (W1–W${currentCampaignWeek - 1})`}
                      </p>
                      <span className="tabular-nums rounded-full bg-[#FEF7E0] px-2 py-0.5 text-[11px] font-bold text-[#9A4A00]">
                        {backlogRemaining}{" "}
                        {locale === "th" ? "ตั๋วพร้อมใช้" : "ready"}
                      </span>
                    </div>
                    <p className="thai-safe mt-0.5 text-xs text-[#475569]">
                      {backlogRemaining > 0
                        ? locale === "th"
                          ? `ตั๋วย้อนหลังใบที่ 1 ฟรี! · ใบที่ 2-3 ปลดล็อกที่ 2 และ 4 Buzz (เหลือ ${backlogRemaining} ใบ)`
                          : `Ticket #1 is free! · #2 & #3 unlock at 2 and 4 Buzz (${backlogRemaining} ready)`
                        : backlogTickets.nextUnlockSupportsNeeded > 0
                          ? locale === "th"
                            ? `ช่วย Buzz เพื่อนอีก ${backlogTickets.nextUnlockSupportsNeeded} คลิปเพื่อปลดล็อกตั๋วย้อนหลังใบถัดไป`
                            : `Support ${backlogTickets.nextUnlockSupportsNeeded} more peers to unlock your next Backlog ticket`
                          : locale === "th"
                            ? "ใช้ตั๋วย้อนหลังครบ 3 ใบของสัปดาห์นี้แล้ว"
                            : "All 3 weekly Backlog tickets used"}
                    </p>
                  </div>
                </button>
              </div>
            ) : null}

            {/* Backlog Week Pill Picker (when Backlog Mode is selected) */}
            {!isCurrentMode && backlogWeeks.length > 0 ? (
              <div className="flex flex-col gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <span className="thai-safe text-xs font-semibold text-[#0F172A]">
                  {locale === "th"
                    ? "เลือกสัปดาห์ที่ต้องการส่งย้อนหลัง:"
                    : "Choose which past week this clip belongs to:"}
                </span>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {backlogWeeks.map((wk) => {
                    const active = backlogWeek === wk;
                    return (
                      <button
                        key={wk}
                        type="button"
                        onClick={() => setBacklogWeek(wk)}
                        className={`flex min-h-[40px] flex-col items-center justify-center rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                          active
                            ? "border-[#0F172A] bg-[#0F172A] text-white shadow-xs"
                            : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                        }`}
                      >
                        <span>Week {wk}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Mission Slot Cards (#1, #2, #3) with Visual Status */}
            <div className="flex flex-col gap-2">
              <span className="thai-safe text-xs font-semibold text-[#0F172A]">
                {locale === "th"
                  ? `เลือกช่องภารกิจของ Week ${targetMissionWeek}:`
                  : `Select Mission Slot for Week ${targetMissionWeek}:`}
              </span>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {([1, 2, 3] as const).map((missionNum) => {
                  if (isCurrentMode) {
                    const slot = ticketSummary.slots[missionNum - 1];
                    const isUsed = slot.state === "used";
                    const isLocked = slot.state === "locked";
                    const isSelected =
                      slot.state === "unlocked" &&
                      selectedMission === missionNum;

                    return (
                      <button
                        key={missionNum}
                        type="button"
                        disabled={isUsed || isLocked}
                        onClick={() => setSelectedMission(missionNum)}
                        className={`flex flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition-all ${
                          isSelected
                            ? "border-[#1A73E8] bg-white shadow-[0_2px_8px_rgba(26,115,232,0.12)] ring-2 ring-[#1A73E8]/20"
                            : isUsed
                              ? "border-[#E2E8F0] bg-[#F8FAFC] opacity-75"
                              : isLocked
                                ? "border-[#E2E8F0] bg-[#F8FAFC] opacity-65"
                                : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#0F172A]">
                            {t.hub.missionLabel}
                            {missionNum}
                          </span>
                          {isUsed ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[11px] font-semibold text-[#188038]">
                              <CheckCircle2
                                className="h-3 w-3 stroke-[2]"
                                aria-hidden="true"
                              />
                              <span>{t.submitSheet.sentSuffix}</span>
                            </span>
                          ) : isLocked ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#64748B]">
                              <Lock
                                className="h-3 w-3 stroke-[2]"
                                aria-hidden="true"
                              />
                              <span>
                                {ticketSummary.weeklySupportCount}/
                                {slot.requiredSupports} Buzz
                              </span>
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                isSelected
                                  ? "bg-[#1A73E8] text-white"
                                  : "bg-[#E8F0FE] text-[#1A73E8]"
                              }`}
                            >
                              {locale === "th" ? "พร้อมใช้" : "Ready"}
                            </span>
                          )}
                        </div>

                        <p className="thai-safe text-xs text-[#475569]">
                          {missionNum === 1
                            ? locale === "th"
                              ? "ตั๋วฟรีประจำสัปดาห์ (0 Buzz)"
                              : "Free weekly ticket (0 Buzz)"
                            : locale === "th"
                              ? `ปลดล็อกเมื่อช่วยเพื่อนครบ ${slot.requiredSupports} คลิป`
                              : `Unlocks at ${slot.requiredSupports} peer Buzzes`}
                        </p>
                      </button>
                    );
                  }

                  // Backlog slot card
                  const isUsedBacklog =
                    usedBacklogMissionsForWeek.has(missionNum);
                  const isSelected =
                    !isUsedBacklog &&
                    !isBacklogLocked &&
                    selectedMission === missionNum;

                  return (
                    <button
                      key={missionNum}
                      type="button"
                      disabled={isUsedBacklog || isBacklogLocked}
                      onClick={() => setSelectedMission(missionNum)}
                      className={`flex flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition-all ${
                        isSelected
                          ? "border-[#B45309] bg-white shadow-[0_2px_8px_rgba(180,83,9,0.12)] ring-2 ring-[#FBBC04]/40"
                          : isUsedBacklog || isBacklogLocked
                            ? "border-[#E2E8F0] bg-[#F8FAFC] opacity-65"
                            : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#0F172A]">
                          {t.hub.missionLabel}
                          {missionNum}
                        </span>
                        {isUsedBacklog ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[11px] font-semibold text-[#188038]">
                            <CheckCircle2
                              className="h-3 w-3 stroke-[2]"
                              aria-hidden="true"
                            />
                            <span>{t.submitSheet.sentSuffix}</span>
                          </span>
                        ) : isBacklogLocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#64748B]">
                            <Lock
                              className="h-3 w-3 stroke-[2]"
                              aria-hidden="true"
                            />
                            <span>{locale === "th" ? "ล็อก" : "Locked"}</span>
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              isSelected
                                ? "bg-[#FBBC04] text-[#451A03]"
                                : "bg-[#FEF7E0] text-[#9A4A00]"
                            }`}
                          >
                            1.5x Retro
                          </span>
                        )}
                      </div>

                      <p className="thai-safe text-xs text-[#475569]">
                        {isUsedBacklog
                          ? locale === "th"
                            ? "ส่งภารกิจนี้แล้ว"
                            : "Already submitted"
                          : locale === "th"
                            ? `คลิปย้อนหลัง Week ${backlogWeek}`
                            : `Backlog Week ${backlogWeek} clip`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visual diagram explaining how this mission enters the ecosystem */}
            <StepMissionVisual
              isCurrentMode={isCurrentMode}
              currentWeek={currentCampaignWeek}
              selectedWeek={targetMissionWeek}
              selectedMission={selectedMission}
              locale={locale}
            />

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="thai-safe inline-flex min-h-[44px] items-center rounded-full px-4 text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              >
                {t.submitSheet.cancel}
              </button>
              <button
                type="button"
                disabled={!isSelectedSlotValid}
                onClick={() => handleGoToStep(2)}
                className="taste-btn thai-safe inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0F172A] px-5 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#94A3B8]"
              >
                <span>
                  {locale === "th"
                    ? "ถัดไป: ระบุหัวข้อคลิป"
                    : "Next: Topic & Goal"}
                </span>
                <ArrowRight className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        {/* ============================================================
            STEP 2: SHORT TOPIC & WHAT FEEDBACK DO YOU WANT?
           ============================================================ */}
        {step === 2 ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1A73E8]">
                {locale === "th" ? "ขั้นตอนที่ 2 จาก 3" : "Step 2 of 3"}
              </span>
              <h3 className="thai-safe text-base font-bold text-[#0F172A]">
                {locale === "th"
                  ? "คลิปนี้เกี่ยวกับอะไร และอยากให้เพื่อนช่วยดูจุดไหน?"
                  : "What is your clip about, and what feedback do you need?"}
              </h3>
              <p className="thai-safe text-xs text-[#475569]">
                {locale === "th"
                  ? "บอกหัวข้อสั้นๆ เพื่อให้เพื่อน 500 คนเข้าใจบริบททันที และคอมเมนต์ได้ตรงจุด"
                  : "Give peers quick context so they can leave thoughtful, actionable comments."}
              </p>
            </div>

            {/* Field A: Short Topic / About */}
            <div className="flex flex-col gap-2">
              <label
                htmlFor={topicInputId}
                className="thai-safe text-xs font-semibold text-[#0F172A]"
              >
                {locale === "th"
                  ? "1. หัวข้อสั้นๆ ของคลิปนี้ (เลือกหรือพิมพ์เอง)"
                  : "1. Short topic (pick one or type your own)"}
              </label>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_TOPIC_TAGS.map((tag) => {
                  const label = locale === "th" ? tag.th : tag.en;
                  const active = topicTag === label;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setTopicTag(active ? "" : label)}
                      className={`thai-safe inline-flex min-h-[32px] items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-[#1A73E8] bg-[#E8F0FE] font-semibold text-[#1A73E8]"
                          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <input
                id={topicInputId}
                type="text"
                maxLength={45}
                value={topicTag}
                onChange={(e) => setTopicTag(e.target.value)}
                placeholder={
                  locale === "th"
                    ? "เช่น รีวิว Gemini Live ช่วยติวสอบไฟนอล..."
                    : "e.g. Using Gemini Live to prep for finals..."
                }
                className="thai-safe min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-xs placeholder:text-[#94A3B8] focus:border-[#1A73E8]"
              />
            </div>

            {/* Field B: Specific Question / Feedback Request */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={helpPromptId}
                  className="thai-safe text-xs font-semibold text-[#0F172A]"
                >
                  {locale === "th"
                    ? "2. ประเด็นที่อยากให้เพื่อนช่วยคอมเมนต์"
                    : "2. What should peers focus on when commenting?"}
                </label>
                <span className="tabular-nums text-xs text-[#64748B]">
                  {composedHelpPrompt.length}/{MAX_HELP_PROMPT_LENGTH}
                </span>
              </div>

              <textarea
                id={helpPromptId}
                rows={2}
                maxLength={MAX_HELP_PROMPT_LENGTH}
                value={helpPrompt}
                onChange={(e) => {
                  setHelpPrompt(e.target.value);
                  setPromptError(null);
                }}
                placeholder={t.submitSheet.helpPromptPlaceholder}
                className={`thai-safe w-full resize-none rounded-xl border bg-white p-3.5 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-xs placeholder:text-[#94A3B8] ${
                  promptError
                    ? "border-[#EA4335] focus:border-[#EA4335]"
                    : "border-[#CBD5E1] focus:border-[#1A73E8]"
                }`}
              />

              {promptError ? (
                <p className="thai-safe text-xs text-[#EA4335]">{promptError}</p>
              ) : null}

              <div className="flex flex-wrap gap-1.5">
                {promptSuggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setHelpPrompt(suggestion);
                      setPromptError(null);
                    }}
                    className="thai-safe inline-flex min-h-[30px] items-center rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#475569] transition-colors hover:border-[#1A73E8]/40 hover:bg-[#F0F7FF] hover:text-[#1A73E8]"
                  >
                    + {suggestion}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Card Preview Illustration */}
            <StepCardPreviewVisual
              missionWeek={targetMissionWeek}
              missionNumber={selectedMission}
              topicTag={topicTag}
              helpPrompt={helpPrompt}
              isRetro={!isCurrentMode}
              locale={locale}
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="thai-safe inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <ArrowLeft className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                <span>{locale === "th" ? "ย้อนกลับ" : "Back"}</span>
              </button>

              <button
                type="button"
                onClick={() => handleGoToStep(3)}
                className="taste-btn thai-safe inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0F172A] px-5 text-xs font-semibold text-white hover:bg-[#1E293B]"
              >
                <span>
                  {locale === "th"
                    ? "ถัดไป: เลือกแพลตฟอร์ม & วางลิงก์"
                    : "Next: Platform & Link"}
                </span>
                <ArrowRight className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        {/* ============================================================
            STEP 3: CHOOSE PLATFORM & PASTE VIDEO URL
           ============================================================ */}
        {step === 3 ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1A73E8]">
                {locale === "th" ? "ขั้นตอนที่ 3 จาก 3" : "Step 3 of 3"}
              </span>
              <h3 className="thai-safe text-base font-bold text-[#0F172A]">
                {locale === "th"
                  ? "คุณลงคลิปหลักไว้ที่แพลตฟอร์มไหน?"
                  : "Which platform did you post your clip on?"}
              </h3>
              <p className="thai-safe text-xs text-[#475569]">
                {locale === "th"
                  ? "เลือกแพลตฟอร์มหลักแล้ววางลิงก์สาธารณะ (หากลงหลายที่ สามารถแนบลิงก์สำรองเพิ่มได้)"
                  : "Pick your primary platform and paste the public video link."}
              </p>
            </div>

            {/* Platform Visual Selector Cards */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {PLATFORM_OPTIONS.map((platform) => {
                const isSelected = primaryPlatform === platform.id;
                return (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={() => setPrimaryPlatform(platform.id)}
                    className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                      isSelected
                        ? `${platform.accentBorder} ${platform.accentBg} shadow-[0_2px_8px_rgba(15,23,42,0.06)] ring-2 ring-[#0F172A]/10`
                        : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white">
                      <PlatformIcon
                        platform={platform.id}
                        className="h-5 w-5"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#0F172A]">
                        {platform.title}
                      </p>
                      <p className="thai-safe truncate text-[11px] text-[#475569]">
                        {locale === "th"
                          ? platform.subtitleTh
                          : platform.subtitleEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Primary URL Input */}
            <div className="flex flex-col gap-2">
              <label
                htmlFor={`${titleId}-url-0`}
                className="thai-safe flex items-center justify-between text-xs font-semibold text-[#0F172A]"
              >
                <span>
                  {locale === "th"
                    ? `วางลิงก์คลิป ${activePlatformMeta.title}`
                    : `Paste your ${activePlatformMeta.title} link`}
                </span>
                {urls[0]?.trim() && isValidVideoUrl(urls[0].trim()) ? (
                  <span className="inline-flex items-center gap-1 text-[#188038]">
                    <CheckCircle2
                      className="h-3.5 w-3.5 stroke-[2]"
                      aria-hidden="true"
                    />
                    <span>
                      {locale === "th" ? "ลิงก์ถูกต้อง" : "Valid link"}
                    </span>
                  </span>
                ) : null}
              </label>

              <div className="relative flex items-center">
                <span className="pointer-events-none absolute left-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0F172A]">
                  <PlatformIcon
                    platform={
                      urls[0]?.trim()
                        ? detectPlatform(urls[0])
                        : primaryPlatform
                    }
                    className="h-4 w-4 shrink-0"
                  />
                  <span>
                    {platformLabel(
                      urls[0]?.trim()
                        ? detectPlatform(urls[0])
                        : primaryPlatform,
                    )}
                  </span>
                </span>

                <input
                  id={`${titleId}-url-0`}
                  type="url"
                  value={urls[0] ?? ""}
                  onChange={(e) => handleUrlChange(0, e.target.value)}
                  placeholder={activePlatformMeta.placeholder}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="done"
                  className={`min-h-[50px] w-full rounded-xl border bg-white pl-28 pr-3.5 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-xs placeholder:text-[#94A3B8] ${
                    urlError
                      ? "border-[#EA4335] focus:border-[#EA4335]"
                      : "border-[#CBD5E1] focus:border-[#1A73E8]"
                  }`}
                />
              </div>

              {urlError ? (
                <p className="thai-safe text-xs font-medium text-[#EA4335]">
                  {urlError}
                </p>
              ) : (
                <p className="thai-safe text-xs text-[#64748B]">
                  {t.submitSheet.urlHint}
                </p>
              )}
            </div>

            {/* Optional Mirror Links (Cross-posted to Reels / Shorts / TikTok) */}
            {showMirrorLinks || urls.length > 1 ? (
              <div className="flex flex-col gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <span className="thai-safe text-xs font-semibold text-[#0F172A]">
                  {locale === "th"
                    ? "ลิงก์แพลตฟอร์มสำรอง (สำหรับเพื่อนที่ถนัดแอปอื่น)"
                    : "Additional mirror links (optional)"}
                </span>

                {urls.slice(1).map((url, idx) => {
                  const realIndex = idx + 1;
                  const detected = detectPlatform(url);
                  return (
                    <div key={realIndex} className="flex items-center gap-2">
                      <div className="relative flex flex-1 items-center">
                        <span className="pointer-events-none absolute left-3 inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 text-xs font-medium text-[#0F172A]">
                          <PlatformIcon
                            platform={detected}
                            className="h-3.5 w-3.5 shrink-0"
                          />
                          <span>{platformLabel(detected)}</span>
                        </span>
                        <input
                          type="url"
                          value={url}
                          onChange={(e) =>
                            handleUrlChange(realIndex, e.target.value)
                          }
                          placeholder={t.submitSheet.urlPlaceholder}
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white pl-28 pr-3 text-sm text-[#0F172A] outline-none focus:border-[#1A73E8]"
                        />
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove link ${realIndex + 1}`}
                        onClick={() => handleRemoveUrl(realIndex)}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#EA4335]/30 hover:text-[#EA4335]"
                      >
                        <Trash2
                          className="h-4 w-4 stroke-[1.75]"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  );
                })}

                {urls.length < 4 ? (
                  <button
                    type="button"
                    onClick={handleAddUrl}
                    className="thai-safe inline-flex min-h-[36px] w-fit items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
                  >
                    <Plus className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                    <span>{t.submitSheet.addPlatformLink}</span>
                  </button>
                ) : null}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleAddUrl}
                className="thai-safe inline-flex min-h-[38px] w-fit items-center gap-2 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-xs font-semibold text-[#475569] transition-colors hover:border-[#94A3B8] hover:text-[#0F172A]"
              >
                <Link2 className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                <span>
                  {locale === "th"
                    ? "+ ลงคลิปนี้ในแพลตฟอร์มอื่นด้วย? แนบลิงก์สำรองเพิ่มได้"
                    : "+ Cross-posted to another platform? Add mirror link"}
                </span>
              </button>
            )}

            {/* Clean Final Submission Summary Card */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-[#E2E8F0]">
                  <Sparkles
                    className="h-4 w-4 text-[#1A73E8] stroke-[1.75]"
                    aria-hidden="true"
                  />
                </div>
                <div className="flex flex-col">
                  <span className="thai-safe text-xs font-bold text-[#0F172A]">
                    Week {targetMissionWeek} · {t.hub.missionLabel}
                    {selectedMission}
                    {!isCurrentMode ? " (1.5x Retro Bonus)" : ""}
                  </span>
                  <span className="thai-safe line-clamp-1 text-xs text-[#475569]">
                    {composedHelpPrompt ||
                      (locale === "th"
                        ? "ไม่ได้ระบุโจทย์เฉพาะ (เพื่อนคอมเมนต์อิสระ)"
                        : "Open feedback prompt")}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="text-xs font-semibold text-[#1A73E8] hover:underline"
              >
                {locale === "th" ? "แก้ไขโจทย์" : "Edit"}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="thai-safe inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <ArrowLeft className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                <span>{locale === "th" ? "ย้อนกลับ" : "Back"}</span>
              </button>

              <button
                type="submit"
                disabled={!canSubmit}
                className="taste-btn thai-safe inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#1A73E8] px-6 text-xs font-bold text-white shadow-[0_2px_8px_rgba(26,115,232,0.28)] hover:bg-[#1557B0] disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#94A3B8] disabled:shadow-none"
              >
                <Send className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                <span>
                  {isPending
                    ? t.submitSheet.submitting
                    : t.submitSheet.submitAction}
                </span>
              </button>
            </div>
          </div>
        ) : null}
      </form>
        </>
      )}
    </div>
  );

  if (isDesktop) {
    return (
      <M3eDialog
        open={open}
        dismissible
        aria-labelledby={titleId}
        onClosed={() => {
          if (open) onClose();
        }}
        style={
          {
            "--m3e-dialog-max-width": "620px",
            "--m3e-dialog-min-width": "min(94vw, 540px)",
          } as React.CSSProperties
        }
      >
        <div
          slot="header"
          className="flex items-start justify-between gap-3 pb-1"
        >
          <div className="flex flex-col gap-1">
            <M3eHeading
              id={titleId}
              variant="headline"
              size="small"
              level={2}
            >
              {t.submitSheet.title}
            </M3eHeading>
            <p className="thai-safe text-xs text-[#475569]">
              {locale === "th"
                ? "กรอกข้อมูลทีละขั้นเพื่อส่งคลิปเข้าคิว Waterfall ให้เพื่อนต่างมหาลัยช่วยซัพพอร์ต"
                : "Follow the 3 quick steps to add your clip to the cross-university Waterfall Queue."}
            </p>
          </div>
          <M3eIconButton aria-label={t.kudosDrawer.closeAria} onClick={onClose}>
            <X className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
          </M3eIconButton>
        </div>
        {wizardContent}
      </M3eDialog>
    );
  }

  return (
    <M3eBottomSheet
      open={open}
      modal
      handle
      hideable
      detents={["fit", "half"]}
      aria-labelledby={titleId}
      onClosed={() => {
        if (open) onClose();
      }}
    >
      <div
        slot="header"
        className="flex items-center justify-between gap-2 pb-2"
      >
        <div className="flex flex-col gap-0.5">
          <M3eHeading id={titleId} variant="title" size="large" level={2}>
            {t.submitSheet.title}
          </M3eHeading>
          <span className="thai-safe text-xs text-[#475569]">
            {locale === "th"
              ? `ขั้นตอนที่ ${step}/3 · Week ${targetMissionWeek}`
              : `Step ${step}/3 · Week ${targetMissionWeek}`}
          </span>
        </div>
        <M3eIconButton aria-label={t.kudosDrawer.closeAria} onClick={onClose}>
          <X className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
        </M3eIconButton>
      </div>
      {wizardContent}
    </M3eBottomSheet>
  );
}
