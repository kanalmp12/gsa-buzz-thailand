"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserX,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { UniversityCombobox } from "@/components/shared/UniversityCombobox";
import { isVerifiedUniversity } from "@/lib/universities";
import type {
  AdminAuditUserRow,
  AdminSecurityTicketRow,
} from "@/app/api/admin/users/route";

interface OwnerSecurityAuditTabProps {
  isUnlocked: boolean;
  adminSecret: string;
  onRefreshAppData: () => void;
}

export function OwnerSecurityAuditTab({
  isUnlocked,
  adminSecret,
  onRefreshAppData,
}: OwnerSecurityAuditTabProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";

  const [users, setUsers] = useState<AdminAuditUserRow[]>([]);
  const [tickets, setTickets] = useState<AdminSecurityTicketRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  // Inline university repair editor state
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editingUni, setEditingUni] = useState("");
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const authHeaders = useCallback((): HeadersInit => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (adminSecret.trim()) {
      headers["x-admin-secret"] = adminSecret.trim();
    }
    return headers;
  }, [adminSecret]);

  const loadAuditData = useCallback(async () => {
    if (!isUnlocked) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        users?: AdminAuditUserRow[];
        tickets?: AdminSecurityTicketRow[];
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error ?? "Failed to load audit list");
        return;
      }
      setUsers(json.users ?? []);
      setTickets(json.tickets ?? []);
    } catch {
      setErrorMsg(
        isTh ? "เชื่อมต่อ API ตรวจสิทธิ์ไม่สำเร็จ" : "Unable to load security audit",
      );
    } finally {
      setLoading(false);
    }
  }, [authHeaders, isTh, isUnlocked]);

  useEffect(() => {
    void loadAuditData();
  }, [loadAuditData]);

  const flaggedCount = useMemo(
    () =>
      users.filter(
        (u) =>
          (u.gsa_id && !u.isVerifiedUniversity) ||
          u.isRosterForfeited ||
          (u.gsa_id && !u.officialRosterName),
      ).length,
    [users],
  );

  const pendingTickets = useMemo(
    () => tickets.filter((t) => t.status === "PENDING"),
    [tickets],
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const isFlagged =
        (Boolean(u.gsa_id) && !u.isVerifiedUniversity) ||
        u.isRosterForfeited ||
        (Boolean(u.gsa_id) && !u.officialRosterName);
      if (onlyFlagged && !isFlagged) return false;
      if (!q) return true;
      return (
        (u.gsa_id ?? "").toLowerCase().includes(q) ||
        (u.officialRosterName ?? "").toLowerCase().includes(q) ||
        u.nickname.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.university.toLowerCase().includes(q)
      );
    });
  }, [onlyFlagged, search, users]);

  async function handleFixUniversity(uid: string) {
    if (!isVerifiedUniversity(editingUni)) {
      toast.warning(
        isTh
          ? "กรุณาเลือกสถาบันจริงจากรายการที่รับรองก่อนบันทึก"
          : "Please select a verified institution first",
      );
      return;
    }
    setBusyUid(uid);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          action: "FIX_UNIVERSITY",
          uid,
          university: editingUni,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        canonicalUniversity?: string;
      };
      if (!res.ok || !json.ok) {
        toast.error(json.error ?? "Update failed");
        return;
      }
      toast.success(
        isTh
          ? `แก้ชื่อมหาลัยเป็น ${json.canonicalUniversity} แล้ว`
          : `Updated to ${json.canonicalUniversity}`,
      );
      setEditingUid(null);
      setEditingUni("");
      await loadAuditData();
      onRefreshAppData();
    } finally {
      setBusyUid(null);
    }
  }

  async function handleReleaseGsaId(userRow: AdminAuditUserRow) {
    const confirmed = window.confirm(
      isTh
        ? `ยืนยันปลดรหัส ${userRow.gsa_id} ออกจากบัญชี ${userRow.email} (${userRow.nickname}) ใช่ไหม?\nเจ้าของรหัสตัวจริงจะสามารถลงทะเบียนเคลมรหัส ${userRow.gsa_id} ได้ทันที`
        : `Release ${userRow.gsa_id} from ${userRow.email}? The rightful owner will be able to claim it immediately.`,
    );
    if (!confirmed) return;

    setBusyUid(userRow.uid);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          action: "RELEASE_GSA_ID",
          uid: userRow.uid,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        toast.error(json.error ?? "Failed to release GSA ID");
        return;
      }
      toast.success(
        isTh
          ? `ปลดรหัส ${userRow.gsa_id} เรียบร้อย เจ้าของตัวจริงสมัครใหม่ได้ทันที`
          : `Released ${userRow.gsa_id}`,
      );
      await loadAuditData();
      onRefreshAppData();
    } finally {
      setBusyUid(null);
    }
  }

  async function handleResolveTicket(feedbackId: string) {
    setBusyUid(feedbackId);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          action: "RESOLVE_TICKET",
          feedback_id: feedbackId,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        toast.error(json.error ?? "Failed to update ticket");
        return;
      }
      toast.success(isTh ? "ปิดเคสเรียบร้อย" : "Ticket marked reviewed");
      await loadAuditData();
    } finally {
      setBusyUid(null);
    }
  }

  if (!isUnlocked) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-center text-xs text-[#64748B]">
        {isTh
          ? "กรุณาปลดล็อกสิทธิ์ Owner ด้านบนก่อนตรวจสอบบัญชีและเคสแจ้งสวมสิทธิ์"
          : "Unlock Owner controls above to view security audits."}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header Summary + Reload */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="thai-safe font-semibold text-[#0F172A]">
            {isTh ? `บัญชีทั้งหมด ${users.length} คน` : `${users.length} accounts`}
          </span>
          <span
            className={`thai-safe rounded-md px-2 py-0.5 font-semibold ${
              flaggedCount > 0
                ? "bg-[#FCE8E6] text-[#C5221F]"
                : "bg-[#E6F4EA] text-[#137333]"
            }`}
          >
            {isTh
              ? `มหาลัย/รหัสต้องตรวจ ${flaggedCount}`
              : `${flaggedCount} flagged`}
          </span>
          <span
            className={`thai-safe rounded-md px-2 py-0.5 font-semibold ${
              pendingTickets.length > 0
                ? "bg-[#FEF7E0] text-[#9A4A00]"
                : "bg-[#F1F5F9] text-[#64748B]"
            }`}
          >
            {isTh
              ? `เคสร้องเรียน/ขอเพิ่มสถาบัน ${pendingTickets.length}`
              : `${pendingTickets.length} pending tickets`}
          </span>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadAuditData()}
          className="thai-safe inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>{isTh ? "รีเฟรช" : "Refresh"}</span>
        </button>
      </div>

      {errorMsg ? (
        <div className="rounded-xl border border-[#EA4335]/30 bg-[#FCE8E6] px-4 py-3 text-xs font-medium text-[#C5221F]">
          {errorMsg}
        </div>
      ) : null}

      {/* Open Hijack Disputes & Missing University Requests */}
      {pendingTickets.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-[#FBBC04]/50 bg-[#FEF7E0] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#7C2D12]">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="thai-safe">
              {isTh
                ? `เคสแจ้งถูกสวมสิทธิ์ / ขอเพิ่มสถาบันที่รอตรวจสอบ (${pendingTickets.length})`
                : `Pending dispute & institution tickets (${pendingTickets.length})`}
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {pendingTickets.map((tk) => (
              <div
                key={tk.feedback_id}
                className="flex flex-col gap-2 rounded-xl border border-black/10 bg-white p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="thai-safe font-semibold text-[#0F172A]">
                    {tk.title}
                  </p>
                  <button
                    type="button"
                    disabled={busyUid === tk.feedback_id}
                    onClick={() => void handleResolveTicket(tk.feedback_id)}
                    className="thai-safe shrink-0 cursor-pointer rounded-lg bg-[#E6F4EA] px-2.5 py-1 text-[11px] font-semibold text-[#137333] hover:bg-[#CEEAD6]"
                  >
                    {isTh ? "ตรวจแล้ว" : "Mark reviewed"}
                  </button>
                </div>
                <pre className="thai-safe whitespace-pre-wrap font-sans text-[11.5px] leading-relaxed text-[#475569]">
                  {tk.details}
                </pre>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Search + Flagged Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isTh
                ? "ค้นหา GSATHB, ชื่อจริงทางการ, อีเมล Google, ชื่อมหาลัย..."
                : "Search GSA ID, roster name, Google email, university..."
            }
            className="thai-safe min-h-[40px] w-full rounded-xl border border-[#CBD5E1] bg-white pl-9 pr-3 text-xs text-[#0F172A] outline-none focus:border-[#1A73E8]"
          />
        </div>
        <button
          type="button"
          onClick={() => setOnlyFlagged((prev) => !prev)}
          className={`thai-safe min-h-[40px] cursor-pointer rounded-xl border px-3 text-xs font-semibold transition-colors ${
            onlyFlagged
              ? "border-[#EA4335] bg-[#FCE8E6] text-[#C5221F]"
              : "border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F8FAFC]"
          }`}
        >
          {isTh ? `เฉพาะบัญชีต้องตรวจ (${flaggedCount})` : `Flagged only (${flaggedCount})`}
        </button>
      </div>

      {/* Audit User Rows */}
      <div className="flex max-h-[380px] flex-col gap-2 overflow-y-auto pr-1">
        {filteredUsers.slice(0, 80).map((u) => {
          const isUniDirty = Boolean(u.gsa_id) && !u.isVerifiedUniversity;
          const isEditingThis = editingUid === u.uid;
          return (
            <div
              key={u.uid}
              className={`flex flex-col gap-2 rounded-2xl border p-3.5 text-xs ${
                isUniDirty || u.isRosterForfeited
                  ? "border-[#EA4335]/40 bg-[#FEF6F5]"
                  : "border-[#E2E8F0] bg-white"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-bold text-[#0F172A]">
                      {u.gsa_id ?? "ยังไม่ผูก GSA ID"}
                    </span>
                    {u.officialRosterName ? (
                      <span className="thai-safe rounded bg-[#E8F0FE] px-1.5 py-0.5 text-[11px] font-medium text-[#174EA6]">
                        {u.officialRosterName}
                      </span>
                    ) : null}
                    {u.identityMethod === "roster_name_and_google" ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[#E6F4EA] px-1.5 py-0.5 text-[10px] font-semibold text-[#137333]">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        <span>Google+Roster</span>
                      </span>
                    ) : u.identityVerifiedAt ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-medium text-[#475569]">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>2FA Name</span>
                      </span>
                    ) : null}
                  </div>

                  <p className="thai-safe mt-1 text-[#475569]">
                    {isTh ? "ชื่อเล่น:" : "Nick:"}{" "}
                    <strong className="text-[#0F172A]">{u.nickname || "—"}</strong>{" "}
                    · Google:{" "}
                    <span className="font-mono text-[11px]">{u.email}</span>
                  </p>

                  <p className="thai-safe mt-0.5 flex flex-wrap items-center gap-1.5 text-[#475569]">
                    <span>{isTh ? "สถาบัน:" : "Uni:"}</span>
                    {isUniDirty ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[#FCE8E6] px-1.5 py-0.5 font-semibold text-[#C5221F]">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {u.university || "(ว่าง)"} — ยังไม่รับรอง (ซ่อนจากตารางลีคแล้ว)
                        </span>
                      </span>
                    ) : (
                      <span className="font-medium text-[#0F172A]">
                        {u.canonicalUniversity || u.university || "—"}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyUid === u.uid}
                    onClick={() => {
                      if (isEditingThis) {
                        setEditingUid(null);
                      } else {
                        setEditingUid(u.uid);
                        setEditingUni(u.canonicalUniversity || "");
                      }
                    }}
                    className="thai-safe min-h-[34px] cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-[11px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                  >
                    {isEditingThis
                      ? isTh
                        ? "ยกเลิก"
                        : "Cancel"
                      : isTh
                        ? "แก้ชื่อมหาลัย"
                        : "Fix uni"}
                  </button>

                  {u.gsa_id ? (
                    <button
                      type="button"
                      disabled={busyUid === u.uid}
                      onClick={() => void handleReleaseGsaId(u)}
                      className="thai-safe inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-xl border border-[#EA4335]/35 bg-[#FCE8E6] px-2.5 text-[11px] font-semibold text-[#C5221F] hover:bg-[#FAD2CF] disabled:opacity-50"
                    >
                      <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isTh ? "ปลดรหัส GSA" : "Release ID"}</span>
                    </button>
                  ) : null}
                </div>
              </div>

              {isEditingThis ? (
                <div className="mt-1 flex flex-col gap-2 rounded-xl border border-[#CBD5E1] bg-white p-3">
                  <UniversityCombobox
                    value={editingUni}
                    onChange={setEditingUni}
                    allowRequestMissing={false}
                    label={
                      isTh
                        ? `เลือกสถาบันจริงให้ ${u.nickname || u.gsa_id}`
                        : `Assign verified institution for ${u.nickname || u.gsa_id}`
                    }
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={busyUid === u.uid || !isVerifiedUniversity(editingUni)}
                      onClick={() => void handleFixUniversity(u.uid)}
                      className="thai-safe min-h-[36px] cursor-pointer rounded-xl bg-[#1A73E8] px-4 text-xs font-semibold text-white hover:bg-[#1557B0] disabled:opacity-50"
                    >
                      {isTh ? "บันทึกชื่อสถาบัน" : "Save verified university"}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
