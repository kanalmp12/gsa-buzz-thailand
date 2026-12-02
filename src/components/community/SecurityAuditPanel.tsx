"use client";

import { useCallback, useMemo, useState } from "react";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import { M3eHeading } from "@m3e/react/heading";
import { AlertTriangle, LoaderCircle, RefreshCw, ShieldAlert, UserRoundCheck } from "lucide-react";
import { UniversityCombobox } from "@/components/shared/UniversityCombobox";
import { useLocale } from "@/components/i18n/LocaleContext";

interface AuditUser {
  uid: string;
  gsa_id: string | null;
  officialRosterName: string | null;
  isRosterForfeited: boolean;
  email: string;
  nickname: string;
  university: string;
  isVerifiedUniversity: boolean;
  canonicalUniversity: string | null;
  identityMethod: string | null;
  identityVerifiedAt: string | null;
  academicEmailDomain: string | null;
  created_at: string;
}

interface AuditTicket {
  feedback_id: string;
  user_uid: string;
  gsa_id: string | null;
  nickname: string | null;
  category: string;
  title: string;
  details: string;
  page_context: string | null;
  status: string;
  created_at: string;
}

export function SecurityAuditPanel({ secret }: { secret: string }) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const [users, setUsers] = useState<AuditUser[]>([]);
  const [tickets, setTickets] = useState<AuditTicket[]>([]);
  const [query, setQuery] = useState("");
  const [universityByUid, setUniversityByUid] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");

  const headers = useCallback((): HeadersInit => {
    const next: Record<string, string> = { "Content-Type": "application/json" };
    if (secret.trim()) next["x-admin-secret"] = secret.trim();
    return next;
  }, [secret]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/users", { headers: headers(), cache: "no-store" });
      const json = (await response.json()) as { ok?: boolean; error?: string; users?: AuditUser[]; tickets?: AuditTicket[] };
      if (!response.ok || !json.ok) {
        setError(json.error ?? (isTh ? "ไม่มีสิทธิ์ตรวจสอบบัญชี" : "Owner access is required."));
        return;
      }
      setUsers(json.users ?? []);
      setTickets(json.tickets ?? []);
    } catch {
      setError(isTh ? "โหลดข้อมูลตรวจสอบไม่สำเร็จ" : "Unable to load the security audit.");
    } finally {
      setLoading(false);
    }
  }, [headers, isTh]);

  const visibleUsers = useMemo(() => {
    const text = query.trim().toLowerCase();
    return users.filter((user) => {
      const needsReview = user.isRosterForfeited || !user.isVerifiedUniversity || !user.identityVerifiedAt;
      if (!needsReview && !text) return false;
      if (!text) return true;
      return [user.nickname, user.gsa_id, user.email, user.university, user.uid]
        .some((value) => String(value ?? "").toLowerCase().includes(text));
    }).slice(0, 100);
  }, [query, users]);

  const act = async (action: string, payload: Record<string, unknown>, busyId: string) => {
    setBusyKey(busyId);
    setError("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ action, ...payload }),
      });
      const json = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setError(json.error ?? (isTh ? "บันทึกไม่สำเร็จ" : "Unable to save this change."));
        return;
      }
      await load();
    } catch {
      setError(isTh ? "เชื่อมต่อ API ไม่สำเร็จ" : "Unable to reach the admin API.");
    } finally {
      setBusyKey("");
    }
  };

  const openTickets = tickets.filter((ticket) => ticket.status.toUpperCase() !== "REVIEWED");

  return (
    <M3eCard variant="outlined" className="w-full">
      <div slot="content" className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-error-container text-on-error-container">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <M3eHeading variant="title" size="medium" level={2} className="thai-safe text-on-surface">
                {isTh ? "ตรวจบัญชีและคำร้องยืนยันตัวตน" : "Identity and account audit"}
              </M3eHeading>
              <p className="thai-safe mt-1 text-sm text-on-surface-variant">
                {isTh ? `${openTickets.length} คำร้องที่รอตรวจ · ${visibleUsers.length} บัญชีที่ควรตรวจทาน` : `${openTickets.length} pending reports · ${visibleUsers.length} accounts flagged for review`}
              </p>
            </div>
          </div>
          <M3eButton variant="text" className="min-h-[44px]" disabled={loading} onClick={() => void load()}>
            {loading ? <LoaderCircle slot="icon" className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw slot="icon" className="h-4 w-4" aria-hidden="true" />}
            {isTh ? "รีเฟรช" : "Refresh"}
          </M3eButton>
        </div>

        {error ? <p role="alert" className="thai-safe rounded-xl bg-error-container px-3 py-2 text-sm text-on-error-container">{error}</p> : null}

        <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
          {isTh ? "ค้นหาบัญชี" : "Find an account"}
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={isTh ? "ชื่อ, GSA ID, อีเมล หรือ UID" : "Name, GSA ID, email, or UID"} className="min-h-[48px] rounded-xl border border-outline bg-surface-container-lowest px-3 outline-none focus-visible:ring-2 focus-visible:ring-primary" />
        </label>

        {openTickets.length > 0 ? (
          <section className="flex flex-col gap-2" aria-label={isTh ? "คำร้องที่รอตรวจ" : "Pending identity reports"}>
            <h3 className="thai-safe text-sm font-semibold text-on-surface">{isTh ? "คำร้องที่รอตรวจ" : "Pending reports"}</h3>
            {openTickets.map((ticket) => (
              <details key={ticket.feedback_id} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3">
                <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 text-sm font-medium text-on-surface">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{ticket.title}</span>
                  <span className="shrink-0 rounded-full bg-tertiary-container px-2 py-1 text-[11px] text-on-tertiary-container">{ticket.status}</span>
                </summary>
                <p className="thai-safe mt-2 whitespace-pre-wrap break-words text-sm text-on-surface-variant">{ticket.details}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {ticket.page_context === "onboarding:gsa-dispute" ? (
                    <M3eButton
                      variant="outlined"
                      className="min-h-[44px]"
                      disabled={Boolean(busyKey)}
                      onClick={() => {
                        if (!window.confirm(isTh ? `ปลดรหัส ${ticket.gsa_id ?? "GSA"} จากบัญชีเดิม เพื่อให้เจ้าของตัวจริงลงทะเบียนได้หรือไม่?` : `Release ${ticket.gsa_id ?? "this GSA ID"} from the current account?`)) return;
                        void act("RELEASE_GSA_ID", { uid: ticket.user_uid }, ticket.feedback_id);
                      }}
                    >
                      <UserRoundCheck slot="icon" className="h-4 w-4" aria-hidden="true" />
                      {isTh ? "ปลด GSA ID จากบัญชีนี้" : "Release this GSA ID"}
                    </M3eButton>
                  ) : null}
                  <M3eButton variant="tonal" className="min-h-[44px]" disabled={Boolean(busyKey)} onClick={() => void act("RESOLVE_TICKET", { feedback_id: ticket.feedback_id }, ticket.feedback_id)}>
                    {busyKey === ticket.feedback_id ? <LoaderCircle slot="icon" className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                    {isTh ? "ทำเครื่องหมายตรวจแล้ว" : "Mark reviewed"}
                  </M3eButton>
                </div>
              </details>
            ))}
          </section>
        ) : null}

        <section className="flex flex-col gap-2" aria-label={isTh ? "บัญชีที่ควรตรวจทาน" : "Accounts flagged for review"}>
          <h3 className="thai-safe text-sm font-semibold text-on-surface">{isTh ? "บัญชีที่ควรตรวจทาน" : "Accounts for review"}</h3>
          {visibleUsers.length === 0 ? (
            <p className="thai-safe rounded-xl bg-surface-container-low px-3 py-4 text-sm text-on-surface-variant">{loading ? (isTh ? "กำลังโหลด…" : "Loading…") : (isTh ? "ไม่พบบัญชีที่ตรงกับตัวกรอง" : "No accounts match this filter.")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {visibleUsers.map((user) => {
                const university = universityByUid[user.uid] ?? user.canonicalUniversity ?? user.university;
                return (
                  <li key={user.uid} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="thai-safe truncate text-sm font-semibold text-on-surface">{user.nickname || user.officialRosterName || user.gsa_id || "Ambassador"}</p>
                        <p className="break-all text-xs text-on-surface-variant">{user.gsa_id || "No GSA ID"} · {user.email}</p>
                        <p className="thai-safe mt-1 text-xs text-on-surface-variant">
                          {user.isRosterForfeited ? (isTh ? "GSA ID ถูกระบุว่าสละสิทธิ์" : "Roster marks this ID as forfeited") : user.officialRosterName ? `${isTh ? "Roster" : "Roster name"}: ${user.officialRosterName}` : (isTh ? "ไม่พบใน roster ที่ติดตั้งไว้" : "Not found in the bundled roster")}
                          {" · "}{user.identityVerifiedAt ? (isTh ? "ยืนยันแล้ว" : "Identity verified") : (isTh ? "ยังไม่มีสถานะยืนยัน" : "No verification record")}
                        </p>
                      </div>
                      {user.isVerifiedUniversity ? <span className="rounded-full bg-secondary-container px-2.5 py-1 text-xs font-medium text-on-secondary-container">{isTh ? "มหาวิทยาลัยผ่าน" : "University verified"}</span> : <span className="rounded-full bg-error-container px-2.5 py-1 text-xs font-medium text-on-error-container">{isTh ? "มหาวิทยาลัยต้องแก้" : "University needs repair"}</span>}
                    </div>
                    {!user.isVerifiedUniversity ? (
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                        <div className="min-w-0 flex-1">
                          <UniversityCombobox value={university} onChange={(value) => setUniversityByUid((prev) => ({ ...prev, [user.uid]: value }))} label={isTh ? "เลือกมหาวิทยาลัยที่ยืนยันได้" : "Select a verified university"} />
                        </div>
                        <M3eButton variant="tonal" className="min-h-[48px]" disabled={Boolean(busyKey) || !universityByUid[user.uid]} onClick={() => void act("FIX_UNIVERSITY", { uid: user.uid, university: universityByUid[user.uid] }, user.uid)}>
                          {busyKey === user.uid ? <LoaderCircle slot="icon" className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                          {isTh ? "บันทึกมหาวิทยาลัย" : "Save university"}
                        </M3eButton>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </M3eCard>
  );
}
