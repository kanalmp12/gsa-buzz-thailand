"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { ShieldAlert, CheckCircle2 } from "lucide-react";
import { toast } from "@yusufceng1z/ding-react";
import { updateProfileAction } from "@/app/actions";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { useModalPresence } from "@/components/shell/SnackbarContext";
import { UniversityCombobox } from "@/components/shared/UniversityCombobox";
import { isVerifiedUniversity } from "@/lib/universities";

/**
 * Forces already-onboarded users whose stored `university` is invalid/unverified
 * (such as legacy "--" or made-up free text) to pick a real verified institution
 * so their campus points count accurately and zero fake universities ever appear.
 */
export function UniversityRepairModal() {
  const { profile, memberRole, setProfile, refreshAppData } = useAppShell();
  const { locale } = useLocale();
  const isTh = locale === "th";

  const needsRepair =
    memberRole !== "pending" && !isVerifiedUniversity(profile.university);

  useModalPresence("university-repair-modal", needsRepair);

  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [university, setUniversity] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (needsRepair) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [needsRepair]);

  if (!needsRepair) return null;

  const isValidSelection = isVerifiedUniversity(university);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    if (!isValidSelection) {
      setErrorMsg(
        isTh
          ? "กรุณาเลือกชื่อมหาวิทยาลัยหรือสถาบันจริงจากรายการที่รับรองด้านบน"
          : "Please select a real verified university from the dropdown.",
      );
      return;
    }

    startTransition(async () => {
      const res = await updateProfileAction({
        nickname: profile.nickname?.trim() || profile.gsa_id || "Ambassador",
        university: university.trim(),
        social_links: profile.social_links,
        social_handle: profile.social_handle ?? undefined,
      });

      if (!res.ok || !res.data) {
        const msg =
          res.error ??
          (isTh ? "อัปเดตสถาบันไม่สำเร็จ" : "Unable to update institution");
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }

      setProfile(res.data);
      refreshAppData();
      toast.success(
        isTh
          ? "ยืนยันชื่อสถาบันเรียบร้อย คะแนนของคุณนับเข้าตารางลีคแล้ว"
          : "Verified institution saved — your campus points are live!",
      );
    });
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // Non-dismissible until user picks a verified institution
        e.preventDefault();
      }}
      className="gsa-native-dialog m-auto w-[min(94vw,480px)] rounded-3xl border border-outline-variant bg-surface-container-high p-0 text-on-surface shadow-2xl"
    >
      <form onSubmit={handleSave} noValidate className="flex flex-col gap-5 p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-error-container text-error">
            <ShieldAlert className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1
              id={titleId}
              className="thai-safe text-lg font-semibold text-on-surface"
            >
              {isTh
                ? "กรุณายืนยันชื่อมหาวิทยาลัยจริงของคุณ"
                : "Please verify your university"}
            </h1>
            <p className="thai-safe mt-1 text-xs leading-relaxed text-on-surface-variant">
              {isTh
                ? `ชื่อสถาบันเดิมในโปรไฟล์ (“${profile.university || "ยังไม่ระบุ"}”) ไม่ตรงกับรายชื่อสถาบันที่รับรอง ระบบจึงยังไม่นับคะแนนเข้าตารางลีคมหาวิทยาลัย กรุณาเลือกสถาบันจริงของคุณด้านล่าง (รองรับทั้งมหาลัยไทย อาชีวะ/เทคนิค และต่างประเทศ)`
                : `Your previous institution (“${profile.university || "empty"}”) is not in the verified directory. Please choose your real institution below so your points count on the campus leaderboard.`}
            </p>
          </div>
        </div>

        <UniversityCombobox
          value={university}
          onChange={(next) => {
            setUniversity(next);
            setErrorMsg(null);
          }}
          error={errorMsg}
          label={isTh ? "สถาบันการศึกษาจริงของคุณ" : "Your verified institution"}
          hint={
            isTh
              ? "พิมพ์ชื่อย่อหรือชื่อเต็ม แล้วคลิกเลือกจากรายการ (เช่น CU, SUT, วท.สัตหีบ, NUS, UCL)"
              : "Search by abbreviation or full name and pick from the list"
          }
        />

        <div className="flex items-center justify-end gap-2 border-t border-outline-variant pt-4">
          <button
            type="submit"
            disabled={isPending || !isValidSelection}
            className="taste-btn thai-safe inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            <span>
              {isPending
                ? isTh
                  ? "กำลังบันทึก..."
                  : "Saving..."
                : isTh
                  ? "ยืนยันสถาบันและเข้าสู่ระบบ"
                  : "Confirm verified university"}
            </span>
          </button>
        </div>
      </form>
    </dialog>
  );
}
