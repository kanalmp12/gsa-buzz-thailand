"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Crown,
  KeyRound,
  Layers,
  Pencil,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  TableProperties,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { UniversityCombobox } from "@/components/shared/UniversityCombobox";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { OwnerSecurityAuditTab } from "@/components/community/OwnerSecurityAuditTab";
import { formatRelativeBangkok } from "@/lib/buzz";
import { formatUniversityCompact } from "@/lib/universities";
import type {
  DirectoryMember,
  HallOfFameEntry,
  LeaderboardOverrideItem,
  LeaderboardOverrideMode,
  LeaderboardOverrideScope,
  ThreeTierLeaderboards,
} from "@/types/buzz";

export interface OwnerLeaderboardModalProps {
  open: boolean;
  onClose: () => void;
  isOwnerAdmin: boolean;
  leaderboards: ThreeTierLeaderboards;
  directory: DirectoryMember[];
  hallOfFame: HallOfFameEntry[];
  initialTab?: "universities" | "users" | "week-hof" | "overrides" | "audit";
  initialEditHof?: HallOfFameEntry | null;
  onLeaderboardsUpdated: (next: ThreeTierLeaderboards) => void;
  onHallOfFameUpdated: (next: HallOfFameEntry[]) => void;
  onRefreshAppData: () => void;
}

interface ParsedBulkRow {
  rawKey: string;
  points: number;
  honey: number | null;
}

function parseBulkLines(raw: string): ParsedBulkRow[] {
  const rows: ParsedBulkRow[] = [];
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    // Support Tab (Google Sheets / Excel copy-paste) or comma
    const parts = trimmed.includes("\t")
      ? trimmed.split("\t").map((p) => p.trim())
      : trimmed.split(",").map((p) => p.trim());
    if (parts.length < 2) continue;
    const rawKey = parts[0];
    const ptsRaw = parts[1].replace(/,/g, "");
    const points = Number(ptsRaw);
    if (!rawKey || !Number.isFinite(points)) continue;
    const honeyRaw = parts[2]?.replace(/,/g, "");
    const honey =
      honeyRaw !== undefined && honeyRaw !== "" && Number.isFinite(Number(honeyRaw))
        ? Math.trunc(Number(honeyRaw))
        : null;
    rows.push({
      rawKey,
      points: Math.trunc(points),
      honey,
    });
  }
  return rows;
}

export function OwnerLeaderboardModal({
  open,
  onClose,
  isOwnerAdmin,
  leaderboards,
  directory,
  hallOfFame,
  initialTab = "universities",
  initialEditHof = null,
  onLeaderboardsUpdated,
  onHallOfFameUpdated,
  onRefreshAppData,
}: OwnerLeaderboardModalProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";

  const [tab, setTab] = useState<
    "universities" | "users" | "week-hof" | "overrides" | "audit"
  >(initialTab);
  const [adminSecret, setAdminSecret] = useState("");
  const [isUnlocked, setIsUnlocked] = useState(isOwnerAdmin);
  const [isLoadingOverrides, setIsLoadingOverrides] = useState(false);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [overrides, setOverrides] = useState<LeaderboardOverrideItem[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  // University form state
  const [uniSubMode, setUniSubMode] = useState<"single" | "bulk">("single");
  const [uniName, setUniName] = useState("");
  const [uniMode, setUniMode] = useState<LeaderboardOverrideMode>("SET");
  const [uniScope, setUniScope] = useState<LeaderboardOverrideScope>("BOTH");
  const [uniPoints, setUniPoints] = useState("0");
  const [uniHoney, setUniHoney] = useState("");
  const [uniNote, setUniNote] = useState("");
  const [bulkText, setBulkText] = useState("");

  // Ambassador form state
  const [userSearch, setUserSearch] = useState("");
  const [selectedUserKey, setSelectedUserKey] = useState("");
  const [selectedUserLabel, setSelectedUserLabel] = useState("");
  const [userMode, setUserMode] = useState<LeaderboardOverrideMode>("SET");
  const [userPoints, setUserPoints] = useState("0");
  const [userHoney, setUserHoney] = useState("");
  const [userNote, setUserNote] = useState("");

  // Campaign week & Hall of Fame state
  const [campaignWeekInput, setCampaignWeekInput] = useState(
    String(leaderboards.currentCampaignWeek),
  );
  const [finalizeResetWeekly, setFinalizeResetWeekly] = useState(true);
  const [hofWeek, setHofWeek] = useState("1");
  const [hofBossName, setHofBossName] = useState("");
  const [hofBossGsa, setHofBossGsa] = useState("");
  const [hofBossUni, setHofBossUni] = useState("");
  const [hofBossHoney, setHofBossHoney] = useState("20");
  const [hofTopUni, setHofTopUni] = useState("");
  const [hofTopUniPts, setHofTopUniPts] = useState("500");

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setCampaignWeekInput(String(leaderboards.currentCampaignWeek));
    if (initialEditHof) {
      setHofWeek(String(initialEditHof.week_number));
      setHofBossName(initialEditHof.boss_nickname);
      setHofBossGsa(initialEditHof.boss_gsa_id);
      setHofBossUni(initialEditHof.boss_university);
      setHofBossHoney(String(initialEditHof.boss_honey_earned));
      setHofTopUni(initialEditHof.top_university);
      setHofTopUniPts(String(initialEditHof.top_university_buzz_more));
    }
  }, [open, initialTab, initialEditHof, leaderboards.currentCampaignWeek]);

  const buildHeaders = useCallback(
    (includeJson = true): Record<string, string> => {
      const h: Record<string, string> = {};
      if (includeJson) h["Content-Type"] = "application/json";
      if (adminSecret.trim()) h["x-admin-secret"] = adminSecret.trim();
      return h;
    },
    [adminSecret],
  );

  const fetchOverrides = useCallback(async () => {
    setIsLoadingOverrides(true);
    try {
      const res = await fetch("/api/admin/leaderboard", {
        method: "GET",
        headers: buildHeaders(false),
      });
      const json = (await res.json()) as {
        ok: boolean;
        migrationMissing?: boolean;
        overrides?: LeaderboardOverrideItem[];
        leaderboards?: ThreeTierLeaderboards | null;
        error?: string;
      };
      if (res.status === 403) {
        setIsUnlocked(false);
        return false;
      }
      setIsUnlocked(true);
      setMigrationMissing(Boolean(json.migrationMissing));
      if (Array.isArray(json.overrides)) {
        setOverrides(json.overrides);
      }
      if (json.leaderboards) {
        onLeaderboardsUpdated(json.leaderboards);
      }
      return true;
    } catch {
      return false;
    } finally {
      setIsLoadingOverrides(false);
    }
  }, [buildHeaders, onLeaderboardsUpdated]);

  useEffect(() => {
    if (open && (isOwnerAdmin || isUnlocked)) {
      void fetchOverrides();
    }
  }, [open, isOwnerAdmin, isUnlocked, fetchOverrides]);

  const parsedBulkRows = useMemo(() => parseBulkLines(bulkText), [bulkText]);

  const filteredAmbassadors = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const scoreByUid = new Map(
      leaderboards.liveWeeklyArena.topBosses.map((b) => [b.uid, b]),
    );
    const list = directory.map((m) => {
      const live = scoreByUid.get(m.uid);
      return {
        ...m,
        currentPoints: live?.weekly_buzz_more ?? 0,
        currentHoney: live?.weekly_honey_earned ?? 0,
      };
    });
    if (!q) {
      return list
        .sort((a, b) => b.currentPoints - a.currentPoints)
        .slice(0, 12);
    }
    return list
      .filter(
        (m) =>
          m.nickname.toLowerCase().includes(q) ||
          m.gsa_id.toLowerCase().includes(q) ||
          m.university.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [directory, leaderboards.liveWeeklyArena.topBosses, userSearch]);

  if (!open) return null;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await fetchOverrides();
    if (ok) {
      toast.success(isTh ? "ปลดล็อกสิทธิ์เจ้าของสำเร็จ" : "Owner access unlocked");
    } else {
      toast.error(
        isTh
          ? "รหัส Admin Secret ไม่ถูกต้อง หรือบัญชีนี้ยังไม่อยู่ใน ADMIN_GSA_IDS / ADMIN_EMAILS"
          : "Invalid Admin Secret or account not in ADMIN_GSA_IDS / ADMIN_EMAILS",
      );
    }
  };

  const runAdminLeaderboardAction = async (
    payload: Record<string, unknown>,
    loadingMsg: string,
    successMsg: string,
  ) => {
    if (isSaving) return false;
    setIsSaving(true);
    const toastId = toast.loading(loadingMsg);
    try {
      const res = await fetch("/api/admin/leaderboard", {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        overrides?: LeaderboardOverrideItem[];
        leaderboards?: ThreeTierLeaderboards | null;
      };
      if (!res.ok || !json.ok) {
        toast.update(toastId, {
          type: "error",
          title: json.error ?? "Failed to update leaderboard",
          duration: 5000,
        });
        return false;
      }
      if (Array.isArray(json.overrides)) {
        setOverrides(json.overrides);
      }
      if (json.leaderboards) {
        onLeaderboardsUpdated(json.leaderboards);
      }
      toast.update(toastId, {
        type: "success",
        title: successMsg,
        duration: 3500,
      });
      onRefreshAppData();
      return true;
    } catch {
      toast.update(toastId, {
        type: "error",
        title: isTh ? "เกิดข้อผิดพลาดในการเชื่อมต่อ" : "Network error",
        duration: 4500,
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveUniversity = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUni = uniName.trim();
    if (!trimmedUni) {
      toast.error(isTh ? "กรุณาระบุชื่อมหาวิทยาลัย" : "Please enter a university name");
      return;
    }
    const ok = await runAdminLeaderboardAction(
      {
        action: "upsert_override",
        target_type: "UNIVERSITY",
        target_key: trimmedUni,
        display_label: trimmedUni,
        scope: uniScope,
        mode: uniMode,
        points_value: Number(uniPoints),
        honey_value: uniHoney.trim() === "" ? null : Number(uniHoney),
        note: uniNote.trim(),
      },
      isTh ? "กำลังอัปเดตคะแนนมหาวิทยาลัย..." : "Updating university score...",
      isTh
        ? `อัปเดตคะแนน ${formatUniversityCompact(trimmedUni, locale) || trimmedUni} เรียบร้อย`
        : `Updated ${trimmedUni} score`,
    );
    if (ok) {
      setUniNote("");
    }
  };

  const handleSaveBulkUniversities = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedBulkRows.length === 0) {
      toast.error(
        isTh
          ? "ไม่พบข้อมูลที่ถูกต้อง (รูปแบบ: ชื่อมหาวิทยาลัย, คะแนน)"
          : "No valid rows found (format: University, Points)",
      );
      return;
    }
    const ok = await runAdminLeaderboardAction(
      {
        action: "bulk_upsert",
        target_type: "UNIVERSITY",
        scope: uniScope,
        mode: uniMode,
        note: uniNote.trim() || (isTh ? "อัปเดตตารางคะแนนแบบกลุ่ม" : "Bulk scoreboard update"),
        items: parsedBulkRows.map((r) => ({
          target_key: r.rawKey,
          display_label: r.rawKey,
          points_value: r.points,
          honey_value: r.honey,
        })),
      },
      isTh
        ? `กำลังอัปเดต ${parsedBulkRows.length} มหาวิทยาลัย...`
        : `Updating ${parsedBulkRows.length} universities...`,
      isTh
        ? `อัปเดตคะแนน ${parsedBulkRows.length} มหาวิทยาลัยสำเร็จ!`
        : `Updated ${parsedBulkRows.length} universities!`,
    );
    if (ok) {
      setBulkText("");
    }
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = selectedUserKey.trim();
    if (!key) {
      toast.error(
        isTh ? "กรุณาเลือกสมาชิกหรือกรอกรหัส GSA ID" : "Select an ambassador or enter GSA ID",
      );
      return;
    }
    const ok = await runAdminLeaderboardAction(
      {
        action: "upsert_override",
        target_type: "USER",
        target_key: key,
        display_label: selectedUserLabel.trim() || key,
        scope: "BOTH",
        mode: userMode,
        points_value: Number(userPoints),
        honey_value: userHoney.trim() === "" ? null : Number(userHoney),
        note: userNote.trim(),
      },
      isTh ? "กำลังอัปเดตคะแนนสมาชิก..." : "Updating ambassador score...",
      isTh
        ? `อัปเดตคะแนน ${selectedUserLabel || key} เรียบร้อย`
        : `Updated ${selectedUserLabel || key} score`,
    );
    if (ok) {
      setUserNote("");
    }
  };

  const handleUpdateCampaignWeek = async (e: React.FormEvent) => {
    e.preventDefault();
    const weekNum = Number(campaignWeekInput);
    await runAdminLeaderboardAction(
      {
        action: "update_campaign_week",
        week_number: weekNum,
      },
      isTh ? "กำลังเปลี่ยนสัปดาห์แคมเปญ..." : "Updating campaign week...",
      isTh ? `เปลี่ยนเป็น Week ${weekNum} เรียบร้อย` : `Switched to Week ${weekNum}`,
    );
  };

  const handleFinalizeWeek = async () => {
    if (isSaving) return;
    setIsSaving(true);
    const toastId = toast.loading(
      isTh
        ? `กำลังล็อกแชมป์ Week ${leaderboards.currentCampaignWeek}...`
        : `Finalizing Week ${leaderboards.currentCampaignWeek}...`,
    );
    try {
      const res = await fetch("/api/admin/hall-of-fame", {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({
          action: "finalize",
          week_number: leaderboards.currentCampaignWeek,
          reset_weekly: finalizeResetWeekly,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: HallOfFameEntry;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.update(toastId, {
          type: "error",
          title: json.error ?? "Failed to finalize week",
          duration: 5000,
        });
        return;
      }
      const saved = json.data;
      onHallOfFameUpdated(
        [...hallOfFame.filter((h) => h.week_number !== saved.week_number), saved].sort(
          (a, b) => a.week_number - b.week_number,
        ),
      );
      toast.update(toastId, {
        type: "success",
        title: isTh
          ? `ล็อกแชมป์ Week ${saved.week_number} เข้าทำเนียบแล้ว!`
          : `Week ${saved.week_number} locked into Hall of Fame!`,
        duration: 4000,
      });
      await fetchOverrides();
      onRefreshAppData();
    } catch {
      toast.update(toastId, {
        type: "error",
        title: isTh ? "เกิดข้อผิดพลาดในการเชื่อมต่อ" : "Network error",
        duration: 4500,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveHof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    const toastId = toast.loading(
      isTh ? "กำลังบันทึกทำเนียบแชมป์..." : "Saving Hall of Fame...",
    );
    try {
      const res = await fetch("/api/admin/hall-of-fame", {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({
          action: "upsert",
          week_number: Number(hofWeek),
          boss_gsa_id: hofBossGsa.trim(),
          boss_nickname: hofBossName.trim(),
          boss_university: hofBossUni.trim(),
          boss_honey_earned: Number(hofBossHoney),
          top_university: hofTopUni.trim(),
          top_university_buzz_more: Number(hofTopUniPts),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: HallOfFameEntry;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.update(toastId, {
          type: "error",
          title: json.error ?? "Failed to save Hall of Fame",
          duration: 5000,
        });
        return;
      }
      const saved = json.data;
      onHallOfFameUpdated(
        [...hallOfFame.filter((h) => h.week_number !== saved.week_number), saved].sort(
          (a, b) => a.week_number - b.week_number,
        ),
      );
      toast.update(toastId, {
        type: "success",
        title: isTh
          ? `บันทึกแชมป์ Week ${saved.week_number} เรียบร้อย`
          : `Saved Week ${saved.week_number} Hall of Fame`,
        duration: 3500,
      });
      onRefreshAppData();
    } catch {
      toast.update(toastId, {
        type: "error",
        title: isTh ? "เกิดข้อผิดพลาดในการเชื่อมต่อ" : "Network error",
        duration: 4500,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteHof = async (weekNumber: number) => {
    if (isSaving) return;
    setIsSaving(true);
    const toastId = toast.loading(
      isTh ? `กำลังลบ Week ${weekNumber}...` : `Deleting Week ${weekNumber}...`,
    );
    try {
      const res = await fetch("/api/admin/hall-of-fame", {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({
          action: "delete",
          week_number: weekNumber,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        toast.update(toastId, {
          type: "error",
          title: json.error ?? "Failed to delete Hall of Fame entry",
          duration: 5000,
        });
        return;
      }
      onHallOfFameUpdated(hallOfFame.filter((h) => h.week_number !== weekNumber));
      toast.update(toastId, {
        type: "success",
        title: isTh ? `ลบ Week ${weekNumber} เรียบร้อย` : `Deleted Week ${weekNumber}`,
        duration: 3500,
      });
      onRefreshAppData();
    } catch {
      toast.update(toastId, {
        type: "error",
        title: isTh ? "เกิดข้อผิดพลาดในการเชื่อมต่อ" : "Network error",
        duration: 4500,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isTh ? "อัปเดตตารางคะแนน (Owner)" : "Owner Leaderboard Manager"}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E8F0FE] text-[#1A73E8]">
              <TableProperties className="h-5 w-5 stroke-[2]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="thai-safe truncate text-base font-bold text-[#0F172A]">
                {isTh ? "จัดการและอัปเดตตารางคะแนน (Owner)" : "Owner Leaderboard Manager"}
              </h2>
              <p className="thai-safe truncate text-xs text-[#475569]">
                {isTh
                  ? "อัปเดตคะแนนมหาลัย คะแนนรายบุคคล สัปดาห์ปัจจุบัน และทำเนียบแชมป์ให้เป็นปัจจุบันทันที"
                  : "Keep university scores, ambassador rankings, campaign week, and Hall of Fame up to date."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isTh ? "ปิดหน้าต่าง" : "Close modal"}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:bg-[#F1F5F9]"
          >
            <X className="h-5 w-5 stroke-[2]" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          {/* Owner Unlock Banner (only when not auto-authorized via ADMIN_GSA_IDS / ADMIN_EMAILS) */}
          {!isUnlocked ? (
            <form
              onSubmit={(e) => void handleUnlock(e)}
              className="flex flex-col gap-3 rounded-2xl border border-[#FBBC04]/50 bg-[#FEF7E0] p-4"
            >
              <div className="flex items-start gap-2.5">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                <div className="text-xs text-[#78350F]">
                  <p className="thai-safe font-semibold">
                    {isTh
                      ? "ยืนยันสิทธิ์เจ้าของด้วย Admin Secret"
                      : "Verify Owner access with Admin Secret"}
                  </p>
                  <p className="thai-safe mt-0.5 opacity-90">
                    {isTh
                      ? "หรือตั้งค่า ADMIN_GSA_IDS / ADMIN_EMAILS ในระบบเพื่อให้บัญชีนี้เข้าใช้งานได้อัตโนมัติ"
                      : "Or add your GSA ID / email to ADMIN_GSA_IDS / ADMIN_EMAILS for automatic access."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="password"
                  value={adminSecret}
                  onChange={(e) => setAdminSecret(e.target.value)}
                  placeholder="x-admin-secret"
                  className="min-h-[44px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                />
                <button
                  type="submit"
                  disabled={isLoadingOverrides}
                  className="thai-safe inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1A73E8] px-4 text-sm font-semibold text-white hover:bg-[#1557B0] disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>{isTh ? "ปลดล็อก" : "Unlock"}</span>
                </button>
              </div>
            </form>
          ) : null}

          {migrationMissing ? (
            <div className="rounded-2xl border border-[#EA4335]/35 bg-[#FCE8E6] p-3.5 text-xs text-[#A50E0E]">
              <p className="thai-safe font-semibold">
                {isTh
                  ? "ยังไม่ได้สร้างตาราง leaderboard_overrides ใน Supabase"
                  : "Table leaderboard_overrides not yet migrated in Supabase"}
              </p>
              <p className="thai-safe mt-1">
                {isTh
                  ? "กรุณารันไฟล์ supabase/migrations/20261201000004_owner_leaderboard_overrides.sql ใน Supabase SQL Editor ก่อนบันทึกคะแนน (ส่วน Hall of Fame และ Campaign Week ใช้งานได้ทันที)"
                  : "Run supabase/migrations/20261201000004_owner_leaderboard_overrides.sql in Supabase SQL Editor to persist score overrides."}
              </p>
            </div>
          ) : null}

          {/* Navigation Tabs */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(
              [
                {
                  id: "universities" as const,
                  icon: Building2,
                  label: isTh ? "มหาลัย" : "Universities",
                },
                {
                  id: "users" as const,
                  icon: User,
                  label: isTh ? "รายบุคคล" : "Ambassadors",
                },
                {
                  id: "week-hof" as const,
                  icon: Crown,
                  label: isTh ? "สัปดาห์ & แชมป์" : "Week & HoF",
                },
                {
                  id: "overrides" as const,
                  icon: Layers,
                  label: isTh
                    ? `ที่ปรับอยู่ (${overrides.length})`
                    : `Overrides (${overrides.length})`,
                },
                {
                  id: "audit" as const,
                  icon: ShieldCheck,
                  label: isTh ? "ตรวจสิทธิ์" : "Security",
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`thai-safe inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[#1A73E8] bg-[#E8F0FE] text-[#174EA6]"
                      : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 stroke-[2]" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: UNIVERSITIES */}
          {tab === "universities" ? (
            <div className="flex flex-col gap-4">
              {/* Sub-mode switcher: Single vs Bulk Paste */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                  <button
                    type="button"
                    onClick={() => setUniSubMode("single")}
                    className={`thai-safe min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                      uniSubMode === "single"
                        ? "bg-white text-[#0F172A] shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    {isTh ? "อัปเดตทีละมหาลัย" : "Single University"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUniSubMode("bulk")}
                    className={`thai-safe inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                      uniSubMode === "bulk"
                        ? "bg-white text-[#0F172A] shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isTh ? "วางจากตาราง (Bulk)" : "Bulk Paste (CSV/Sheets)"}</span>
                  </button>
                </div>

                {/* Scope & Mode selectors shared across Single & Bulk */}
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Update mode"
                    value={uniMode}
                    onChange={(e) =>
                      setUniMode(e.target.value as LeaderboardOverrideMode)
                    }
                    className="thai-safe min-h-[38px] rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#0F172A]"
                  >
                    <option value="SET">
                      {isTh ? "กำหนดคะแนนตรง (Set)" : "Set Exact Score"}
                    </option>
                    <option value="DELTA">
                      {isTh ? "บวก/ลบเพิ่ม (+/- Delta)" : "Adjust (+/- Delta)"}
                    </option>
                  </select>
                  <select
                    aria-label="Target scope"
                    value={uniScope}
                    onChange={(e) =>
                      setUniScope(e.target.value as LeaderboardOverrideScope)
                    }
                    className="thai-safe min-h-[38px] rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#0F172A]"
                  >
                    <option value="BOTH">
                      {isTh ? "ทั้ง Week สด & รวมซีซัน" : "Both Weekly & Season"}
                    </option>
                    <option value="WEEKLY">
                      {isTh ? "เฉพาะ Week สด" : "Live Weekly Only"}
                    </option>
                    <option value="SEASON">
                      {isTh ? "เฉพาะรวมซีซัน" : "Season Ranking Only"}
                    </option>
                  </select>
                </div>
              </div>

              {uniSubMode === "single" ? (
                <form
                  onSubmit={(e) => void handleSaveUniversity(e)}
                  className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  {/* Quick-pick chips from current standings */}
                  {leaderboards.liveWeeklyArena.topUniversities.length > 0 ? (
                    <div className="flex flex-col gap-1.5">
                      <span className="thai-safe text-[11px] font-semibold text-[#64748B]">
                        {isTh
                          ? "เลือกด่วนจากอันดับปัจจุบัน (คลิกเพื่อดึงคะแนนปัจจุบัน):"
                          : "Quick pick from current standings:"}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {leaderboards.liveWeeklyArena.topUniversities
                          .slice(0, 8)
                          .map((u) => (
                            <button
                              key={u.university}
                              type="button"
                              onClick={() => {
                                setUniName(u.university);
                                setUniPoints(
                                  uniMode === "SET"
                                    ? String(u.weekly_buzz_more)
                                    : "0",
                                );
                                setUniHoney(
                                  uniMode === "SET" ? String(u.total_honey) : "",
                                );
                              }}
                              className="tabular-nums thai-safe inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#CBD5E1] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:border-[#1A73E8] hover:bg-[#E8F0FE]"
                            >
                              <span className="font-bold text-[#1A73E8]">
                                #{u.rank}
                              </span>
                              <span>
                                {formatUniversityCompact(u.university, locale) ||
                                  u.university}
                              </span>
                              <span className="text-[#64748B]">
                                ({u.weekly_buzz_more.toLocaleString()})
                              </span>
                            </button>
                          ))}
                      </div>
                    </div>
                  ) : null}

                  <UniversityCombobox
                    value={uniName}
                    onChange={setUniName}
                    label={isTh ? "มหาวิทยาลัย *" : "University *"}
                  />

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                      <span className="thai-safe">
                        {uniMode === "SET"
                          ? isTh
                            ? "คะแนนมหาลัยใหม่ (Set) *"
                            : "Exact Campus Score *"
                          : isTh
                            ? "ปรับคะแนน (+/- เช่น 50 หรือ -20) *"
                            : "Points Delta (+/-) *"}
                      </span>
                      <input
                        type="number"
                        required
                        min={uniMode === "SET" ? 0 : undefined}
                        value={uniPoints}
                        onChange={(e) => setUniPoints(e.target.value)}
                        className="tabular-nums min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0F172A]"
                      />
                    </label>

                    <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                      <span className="thai-safe">
                        {isTh ? "Honey รวม (ไม่บังคับ)" : "Total Honey (optional)"}
                      </span>
                      <input
                        type="number"
                        min={uniMode === "SET" ? 0 : undefined}
                        value={uniHoney}
                        onChange={(e) => setUniHoney(e.target.value)}
                        placeholder={isTh ? "เว้นว่างเพื่อใช้ค่าเดิม" : "Leave blank to keep"}
                        className="tabular-nums min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                    <span className="thai-safe">
                      {isTh ? "หมายเหตุ (ไม่บังคับ)" : "Note (optional)"}
                    </span>
                    <input
                      type="text"
                      value={uniNote}
                      onChange={(e) => setUniNote(e.target.value)}
                      placeholder={
                        isTh
                          ? "เช่น อัปเดตคะแนนทางการ Week 7 จาก Google Sheets"
                          : "e.g. Official Week 7 sync from spreadsheet"
                      }
                      className="thai-safe min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={isSaving || !isUnlocked}
                    className="thai-safe inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#1A73E8] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1557B0] disabled:opacity-50"
                  >
                    <Save className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                    <span>
                      {isSaving
                        ? isTh
                          ? "กำลังบันทึก..."
                          : "Saving..."
                        : isTh
                          ? "บันทึกคะแนนมหาวิทยาลัย"
                          : "Save University Score"}
                    </span>
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={(e) => void handleSaveBulkUniversities(e)}
                  className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  <p className="thai-safe text-xs text-[#475569]">
                    {isTh
                      ? "คัดลอก 2–3 คอลัมน์จาก Google Sheets หรือพิมพ์ทีละบรรทัด: ชื่อมหาวิทยาลัย (หรือตัวย่อ เช่น CU, KU, SUT), คะแนน [, Honey]"
                      : "Paste 2–3 columns from Google Sheets or enter one per line: University (or abbr like CU, KU, SUT), Points [, Honey]"}
                  </p>
                  <textarea
                    rows={6}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={"CU, 1250\nKU, 1120\nKMUTT, 980\nSUT, 860"}
                    className="thai-safe w-full rounded-xl border border-[#CBD5E1] bg-white p-3 font-mono text-xs text-[#0F172A]"
                  />

                  <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                    <span className="thai-safe">
                      {isTh ? "หมายเหตุรอบการอัปเดต" : "Batch note"}
                    </span>
                    <input
                      type="text"
                      value={uniNote}
                      onChange={(e) => setUniNote(e.target.value)}
                      placeholder={
                        isTh ? "เช่น อัปเดตตารางประจำวัน" : "e.g. Daily scoreboard sync"
                      }
                      className="thai-safe min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                    />
                  </label>

                  {parsedBulkRows.length > 0 ? (
                    <div className="max-h-40 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                          <tr>
                            <th className="px-3 py-2">
                              {isTh ? "มหาวิทยาลัย" : "University"}
                            </th>
                            <th className="px-3 py-2 text-right">
                              {uniMode === "SET" ? "Set Pts" : "Delta Pts"}
                            </th>
                            <th className="px-3 py-2 text-right">Honey</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {parsedBulkRows.map((row, idx) => (
                            <tr key={`${row.rawKey}-${idx}`}>
                              <td className="thai-safe px-3 py-1.5 font-medium text-[#0F172A]">
                                {formatUniversityCompact(row.rawKey, locale) ||
                                  row.rawKey}
                              </td>
                              <td className="tabular-nums px-3 py-1.5 text-right font-bold text-[#1A73E8]">
                                {uniMode === "DELTA" && row.points > 0
                                  ? `+${row.points}`
                                  : row.points.toLocaleString()}
                              </td>
                              <td className="tabular-nums px-3 py-1.5 text-right text-[#B45309]">
                                {row.honey !== null ? row.honey : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    disabled={isSaving || !isUnlocked || parsedBulkRows.length === 0}
                    className="thai-safe inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#1A73E8] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1557B0] disabled:opacity-50"
                  >
                    <Upload className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                    <span>
                      {isTh
                        ? `อัปเดตทั้งหมด (${parsedBulkRows.length} รายการ)`
                        : `Apply Bulk Update (${parsedBulkRows.length} rows)`}
                    </span>
                  </button>
                </form>
              )}
            </div>
          ) : null}

          {/* TAB 2: AMBASSADORS (INDIVIDUAL) */}
          {tab === "users" ? (
            <div className="flex flex-col gap-4">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder={
                    isTh
                      ? "ค้นหาสมาชิกจากชื่อเล่น, รหัส GSA (GSATHB...) หรือมหาวิทยาลัย"
                      : "Search ambassador by nickname, GSA ID, or university"
                  }
                  className="thai-safe min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white pl-10 pr-3 text-sm text-[#0F172A]"
                />
              </div>

              <div className="grid max-h-44 grid-cols-1 gap-1.5 overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-2 sm:grid-cols-2">
                {filteredAmbassadors.map((m) => {
                  const isPicked = selectedUserKey === m.uid;
                  return (
                    <button
                      key={m.uid}
                      type="button"
                      onClick={() => {
                        setSelectedUserKey(m.uid);
                        setSelectedUserLabel(
                          `${m.nickname}${m.gsa_id ? ` (${m.gsa_id})` : ""}`,
                        );
                        setUserPoints(
                          userMode === "SET" ? String(m.currentPoints) : "0",
                        );
                        setUserHoney(
                          userMode === "SET" ? String(m.currentHoney) : "",
                        );
                      }}
                      className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                        isPicked
                          ? "border-[#1A73E8] bg-[#E8F0FE]"
                          : "border-transparent bg-white hover:border-[#CBD5E1]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <UserAvatar
                          src={m.avatar_url}
                          name={m.nickname}
                          size="xs"
                        />
                        <div className="min-w-0">
                          <p className="thai-safe truncate text-xs font-semibold text-[#0F172A]">
                            {m.nickname}
                          </p>
                          <p className="tabular-nums truncate text-[11px] text-[#64748B]">
                            {m.gsa_id}
                          </p>
                        </div>
                      </div>
                      <span className="tabular-nums shrink-0 rounded-lg bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#1A73E8]">
                        {m.currentPoints} pts
                      </span>
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => void handleSaveUser(e)}
                className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                    <span className="thai-safe">
                      {isTh ? "สมาชิกที่เลือก / รหัส GSA ID *" : "Selected User / GSA ID *"}
                    </span>
                    <input
                      type="text"
                      required
                      value={selectedUserLabel || selectedUserKey}
                      onChange={(e) => {
                        setSelectedUserKey(e.target.value);
                        setSelectedUserLabel(e.target.value);
                      }}
                      placeholder="GSATHB2134"
                      className="thai-safe min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                    <span className="thai-safe">
                      {isTh ? "รูปแบบการปรับคะแนน" : "Update Mode"}
                    </span>
                    <select
                      value={userMode}
                      onChange={(e) =>
                        setUserMode(e.target.value as LeaderboardOverrideMode)
                      }
                      className="thai-safe min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0F172A]"
                    >
                      <option value="SET">
                        {isTh ? "กำหนดคะแนนตรง (Set)" : "Set Exact Score"}
                      </option>
                      <option value="DELTA">
                        {isTh ? "บวก/ลบเพิ่ม (+/- Delta)" : "Adjust (+/- Delta)"}
                      </option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                    <span className="thai-safe">
                      {userMode === "SET"
                        ? isTh
                          ? "คะแนน Buzz More ใหม่ *"
                          : "Exact Buzz More Points *"
                        : isTh
                          ? "ปรับ Buzz More (+/-) *"
                          : "Buzz More Delta (+/-) *"}
                    </span>
                    <input
                      type="number"
                      required
                      min={userMode === "SET" ? 0 : undefined}
                      value={userPoints}
                      onChange={(e) => setUserPoints(e.target.value)}
                      className="tabular-nums min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0F172A]"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                    <span className="thai-safe">
                      {isTh ? "Honey (ไม่บังคับ)" : "Honey (optional)"}
                    </span>
                    <input
                      type="number"
                      min={userMode === "SET" ? 0 : undefined}
                      value={userHoney}
                      onChange={(e) => setUserHoney(e.target.value)}
                      placeholder={isTh ? "เว้นว่างเพื่อใช้ค่าเดิม" : "Leave blank to keep"}
                      className="tabular-nums min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                  <span className="thai-safe">
                    {isTh ? "หมายเหตุ (ไม่บังคับ)" : "Note (optional)"}
                  </span>
                  <input
                    type="text"
                    value={userNote}
                    onChange={(e) => setUserNote(e.target.value)}
                    placeholder={
                      isTh ? "เช่น รางวัลพิเศษจากกิจกรรม" : "e.g. Special campaign bonus"
                    }
                    className="thai-safe min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                  />
                </label>

                <button
                  type="submit"
                  disabled={isSaving || !isUnlocked}
                  className="thai-safe inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#1A73E8] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1557B0] disabled:opacity-50"
                >
                  <Save className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                  <span>
                    {isTh ? "บันทึกคะแนนสมาชิก" : "Save Ambassador Score"}
                  </span>
                </button>
              </form>
            </div>
          ) : null}

          {/* TAB 3: CAMPAIGN WEEK & HALL OF FAME */}
          {tab === "week-hof" ? (
            <div className="flex flex-col gap-4">
              {/* Campaign Week + Finalize */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <form
                  onSubmit={(e) => void handleUpdateCampaignWeek(e)}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  <div>
                    <h3 className="thai-safe inline-flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
                      <CalendarClock className="h-4 w-4 text-[#1A73E8]" aria-hidden="true" />
                      <span>{isTh ? "สัปดาห์แคมเปญปัจจุบัน" : "Current Campaign Week"}</span>
                    </h3>
                    <p className="thai-safe mt-1 text-xs text-[#64748B]">
                      {isTh
                        ? `ตอนนี้ระบบแสดงผลอยู่ที่ Week ${leaderboards.currentCampaignWeek}`
                        : `Currently live on Week ${leaderboards.currentCampaignWeek}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={52}
                      required
                      value={campaignWeekInput}
                      onChange={(e) => setCampaignWeekInput(e.target.value)}
                      className="tabular-nums min-h-[44px] w-24 rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-bold text-[#0F172A]"
                    />
                    <button
                      type="submit"
                      disabled={isSaving || !isUnlocked}
                      className="thai-safe min-h-[44px] flex-1 rounded-xl bg-[#1A73E8] px-3 text-xs font-semibold text-white hover:bg-[#1557B0] disabled:opacity-50"
                    >
                      {isTh ? "เปลี่ยนสัปดาห์" : "Update Week"}
                    </button>
                  </div>
                </form>

                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#FBBC04]/50 bg-[#FFFBEB] p-4">
                  <div>
                    <h3 className="thai-safe inline-flex items-center gap-1.5 text-sm font-bold text-[#78350F]">
                      <Crown className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                      <span>
                        {isTh
                          ? `ล็อกแชมป์ Week ${leaderboards.currentCampaignWeek}`
                          : `Finalize Week ${leaderboards.currentCampaignWeek}`}
                      </span>
                    </h3>
                    <p className="thai-safe mt-1 text-xs text-[#92400E]">
                      {isTh
                        ? "บันทึกอันดับ 1 ปัจจุบันเข้าสู่ทำเนียบแชมป์ (Hall of Fame) อัตโนมัติ"
                        : "Snapshot current #1 Boss & #1 University into Hall of Fame."}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="thai-safe inline-flex items-center gap-2 text-xs text-[#78350F]">
                      <input
                        type="checkbox"
                        checked={finalizeResetWeekly}
                        onChange={(e) => setFinalizeResetWeekly(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#B45309]"
                      />
                      <span>
                        {isTh
                          ? "รีเซ็ตคะแนนรายสัปดาห์หลังล็อกแชมป์"
                          : "Reset weekly counters after locking"}
                      </span>
                    </label>
                    <button
                      type="button"
                      disabled={isSaving || !isUnlocked}
                      onClick={() => void handleFinalizeWeek()}
                      className="thai-safe inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#B45309] px-3 text-xs font-semibold text-white hover:bg-[#92400E] disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isTh
                          ? `ล็อกแชมป์ Week ${leaderboards.currentCampaignWeek}`
                          : `Finalize Week ${leaderboards.currentCampaignWeek}`}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Existing Hall of Fame quick Edit / Delete list */}
              {hallOfFame.length > 0 ? (
                <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                      <tr>
                        <th className="px-3 py-2">Week</th>
                        <th className="px-3 py-2">Boss</th>
                        <th className="px-3 py-2">Top University</th>
                        <th className="px-3 py-2 text-right">
                          {isTh ? "จัดการ" : "Actions"}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {hallOfFame.map((row) => (
                        <tr key={row.week_number}>
                          <td className="tabular-nums px-3 py-2 font-bold text-[#B45309]">
                            W{row.week_number}
                          </td>
                          <td className="thai-safe px-3 py-2 font-medium text-[#0F172A]">
                            {row.boss_nickname} ({row.boss_honey_earned})
                          </td>
                          <td className="thai-safe px-3 py-2 text-[#475569]">
                            {formatUniversityCompact(row.top_university, locale) ||
                              row.top_university}{" "}
                            ({row.top_university_buzz_more.toLocaleString()})
                          </td>
                          <td className="px-3 py-2 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                aria-label={`Edit Week ${row.week_number}`}
                                onClick={() => {
                                  setHofWeek(String(row.week_number));
                                  setHofBossName(row.boss_nickname);
                                  setHofBossGsa(row.boss_gsa_id);
                                  setHofBossUni(row.boss_university);
                                  setHofBossHoney(String(row.boss_honey_earned));
                                  setHofTopUni(row.top_university);
                                  setHofTopUniPts(String(row.top_university_buzz_more));
                                }}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#1A73E8] hover:bg-[#E8F0FE]"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={isSaving || !isUnlocked}
                                aria-label={`Delete Week ${row.week_number}`}
                                onClick={() => void handleDeleteHof(row.week_number)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#D93025] hover:bg-[#FCE8E6] disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {/* Upsert Hall of Fame Entry Form */}
              <form
                onSubmit={(e) => void handleSaveHof(e)}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                <div className="sm:col-span-2 lg:col-span-3">
                  <p className="thai-safe text-xs font-bold text-[#0F172A]">
                    {isTh
                      ? "เพิ่ม / แก้ไขข้อมูลทำเนียบแชมป์รายสัปดาห์"
                      : "Add / Edit Weekly Hall of Fame Entry"}
                  </p>
                </div>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                  <span>Week # *</span>
                  <input
                    type="number"
                    min={1}
                    max={52}
                    required
                    value={hofWeek}
                    onChange={(e) => setHofWeek(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                  <span>Boss Nickname *</span>
                  <input
                    type="text"
                    required
                    value={hofBossName}
                    onChange={(e) => setHofBossName(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                  <span>Boss GSA ID</span>
                  <input
                    type="text"
                    value={hofBossGsa}
                    onChange={(e) => setHofBossGsa(e.target.value)}
                    placeholder="GSATHB2134"
                    className="min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                  <span>Boss Honey *</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={hofBossHoney}
                    onChange={(e) => setHofBossHoney(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                  <span>Top University *</span>
                  <input
                    type="text"
                    required
                    value={hofTopUni}
                    onChange={(e) => setHofTopUni(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
                  <span>Top Uni Score *</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={hofTopUniPts}
                    onChange={(e) => setHofTopUniPts(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#475569] sm:col-span-2">
                  <span>Boss University</span>
                  <input
                    type="text"
                    value={hofBossUni}
                    onChange={(e) => setHofBossUni(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                  />
                </label>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={isSaving || !isUnlocked}
                    className="thai-safe min-h-[42px] w-full rounded-xl bg-[#1A73E8] px-4 text-sm font-semibold text-white hover:bg-[#1557B0] disabled:opacity-50"
                  >
                    {isTh ? "บันทึกแชมป์" : "Save Champion"}
                  </button>
                </div>
              </form>
            </div>
          ) : null}

          {/* TAB 4: ACTIVE OVERRIDES LOG */}
          {tab === "overrides" ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="thai-safe text-xs text-[#475569]">
                  {isTh
                    ? "รายการคะแนนที่เจ้าของปรับแต่งอยู่ (สามารถกดคืนค่ากลับไปใช้การคำนวณอัตโนมัติได้ทุกเมื่อ)"
                    : "Active manual score overrides. Revert any entry to restore automatic DB scoring."}
                </p>
                {overrides.length > 0 ? (
                  <button
                    type="button"
                    disabled={isSaving || !isUnlocked}
                    onClick={() =>
                      void runAdminLeaderboardAction(
                        { action: "reset_overrides" },
                        isTh ? "กำลังรีเซ็ตทั้งหมด..." : "Resetting all overrides...",
                        isTh
                          ? "รีเซ็ตคะแนนกลับเป็นอัตโนมัติทั้งหมดแล้ว"
                          : "All overrides reset to automatic scoring",
                      )
                    }
                    className="thai-safe inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EA4335]/35 bg-[#FCE8E6] px-3 text-xs font-semibold text-[#C5221F] hover:bg-[#FAD2CF] disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isTh ? "รีเซ็ตทั้งหมด" : "Reset All"}</span>
                  </button>
                ) : null}
              </div>

              {overrides.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-8 text-center text-xs text-[#64748B]">
                  {isTh
                    ? "ยังไม่มีการปรับคะแนนด้วยตนเอง — ตารางกำลังใช้คะแนนคำนวณอัตโนมัติทั้งหมด"
                    : "No active manual overrides — all standings are auto-calculated from live activity."}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {overrides.map((ov) => (
                    <div
                      key={ov.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              ov.target_type === "UNIVERSITY"
                                ? "bg-[#E8F0FE] text-[#174EA6]"
                                : "bg-[#FEF7E0] text-[#B45309]"
                            }`}
                          >
                            {ov.target_type}
                          </span>
                          <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#475569]">
                            {ov.scope} · {ov.mode}
                          </span>
                          <p className="thai-safe truncate text-sm font-semibold text-[#0F172A]">
                            {ov.display_label || ov.target_key}
                          </p>
                        </div>
                        <p className="tabular-nums thai-safe mt-1 text-xs text-[#475569]">
                          <strong className="text-[#1A73E8]">
                            {ov.mode === "DELTA" && ov.points_value > 0
                              ? `+${ov.points_value}`
                              : ov.points_value.toLocaleString()}{" "}
                            pts
                          </strong>
                          {ov.honey_value !== null ? (
                            <span className="ml-2 text-[#B45309]">
                              · {ov.honey_value} Honey
                            </span>
                          ) : null}
                          {ov.note ? (
                            <span className="ml-2 text-[#64748B]">· {ov.note}</span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                          {ov.updated_by} · {formatRelativeBangkok(ov.updated_at, locale)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isSaving || !isUnlocked}
                        onClick={() =>
                          void runAdminLeaderboardAction(
                            { action: "delete_override", id: ov.id },
                            isTh ? "กำลังคืนค่า..." : "Reverting override...",
                            isTh ? "คืนค่าอัตโนมัติเรียบร้อย" : "Reverted to auto score",
                          )
                        }
                        className="thai-safe inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#475569] hover:border-[#EA4335]/40 hover:bg-[#FCE8E6] hover:text-[#C5221F] disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isTh ? "คืนค่า" : "Revert"}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {/* TAB 5: SECURITY & IDENTITY AUDIT */}
          {tab === "audit" ? (
            <OwnerSecurityAuditTab
              isUnlocked={isUnlocked}
              adminSecret={adminSecret}
              onRefreshAppData={onRefreshAppData}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
