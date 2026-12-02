"use client";

import { useCallback, useState } from "react";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import { M3eHeading } from "@m3e/react/heading";
import { KeyRound, LoaderCircle, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { SecurityAuditPanel } from "@/components/community/SecurityAuditPanel";
import { useAppShell } from "@/components/shell/AppShellContext";
import type { LeaderboardOverrideItem } from "@/types/buzz";

interface LeaderboardAdminPanelProps {
  onUpdated: () => void;
}

export function LeaderboardAdminPanel({ onUpdated }: LeaderboardAdminPanelProps) {
  const { locale } = useLocale();
  const { refreshAppData, showToast } = useAppShell();
  const isTh = locale === "th";
  const [open, setOpen] = useState(false);
  const [secret, setSecret] = useState("");
  const [overrides, setOverrides] = useState<LeaderboardOverrideItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [targetType, setTargetType] = useState<"USER" | "UNIVERSITY">("UNIVERSITY");
  const [targetKey, setTargetKey] = useState("");
  const [displayLabel, setDisplayLabel] = useState("");
  const [scope, setScope] = useState<"WEEKLY" | "SEASON" | "BOTH">("BOTH");
  const [mode, setMode] = useState<"SET" | "DELTA">("DELTA");
  const [points, setPoints] = useState("0");
  const [honey, setHoney] = useState("");
  const [note, setNote] = useState("");

  const headers = useCallback((): HeadersInit => {
    const value: Record<string, string> = { "Content-Type": "application/json" };
    if (secret.trim()) value["x-admin-secret"] = secret.trim();
    return value;
  }, [secret]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/leaderboard", { headers: headers(), cache: "no-store" });
      const json = (await response.json()) as { ok?: boolean; error?: string; overrides?: LeaderboardOverrideItem[] };
      if (!response.ok || !json.ok) {
        setError(json.error ?? (isTh ? "ไม่มีสิทธิ์จัดการคะแนน" : "Owner access is required."));
        return;
      }
      setOverrides(json.overrides ?? []);
    } catch {
      setError(isTh ? "เชื่อมต่อ API ไม่สำเร็จ" : "Unable to reach the admin API.");
    } finally {
      setLoading(false);
    }
  }, [headers, isTh]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/leaderboard", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          target_type: targetType,
          target_key: targetKey,
          display_label: displayLabel,
          scope,
          mode,
          points_value: Number(points),
          honey_value: honey === "" ? null : Number(honey),
          note,
        }),
      });
      const json = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setError(json.error ?? (isTh ? "บันทึกไม่สำเร็จ" : "Unable to save the override."));
        return;
      }
      setTargetKey("");
      setDisplayLabel("");
      setPoints("0");
      setHoney("");
      setNote("");
      await load();
      await refreshAppData();
      onUpdated();
      showToast(isTh ? "อัปเดตคะแนนแล้ว" : "Leaderboard score updated", "success");
    } catch {
      setError(isTh ? "เชื่อมต่อ API ไม่สำเร็จ" : "Unable to reach the admin API.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/leaderboard", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ action: "delete_override", id }),
      });
      const json = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setError(json.error ?? (isTh ? "ลบรายการไม่สำเร็จ" : "Unable to remove the override."));
        return;
      }
      await load();
      await refreshAppData();
      onUpdated();
    } catch {
      setError(isTh ? "เชื่อมต่อ API ไม่สำเร็จ" : "Unable to reach the admin API.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="flex flex-col gap-3" aria-label={isTh ? "จัดการอันดับ" : "Leaderboard administration"}>
      <M3eButton
        variant={open ? "tonal" : "outlined"}
        className="min-h-[44px]"
        aria-expanded={open}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void load();
        }}
      >
        <KeyRound slot="icon" className="h-4 w-4" aria-hidden="true" />
        {isTh ? "เครื่องมือเจ้าของระบบ" : "Owner tools"}
      </M3eButton>

      {open ? (
        <>
        <M3eCard variant="outlined" className="w-full">
          <div slot="content" className="flex flex-col gap-5 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary-container text-primary">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <M3eHeading variant="title" size="medium" level={2} className="thai-safe text-on-surface">
                    {isTh ? "ปรับคะแนนอันดับ" : "Leaderboard score adjustments"}
                  </M3eHeading>
                  <p className="thai-safe mt-1 max-w-2xl text-sm text-on-surface-variant">
                    {isTh
                      ? "ตั้งคะแนนหรือเพิ่ม/ลดคะแนนรายคนและมหาวิทยาลัย ข้อมูลกิจกรรมจริงยังอยู่ครบ และการปรับนี้มีผลกับอันดับที่แสดง"
                      : "Set or adjust a person’s or university’s score. Activity records remain intact; this overlay changes leaderboard totals."}
                  </p>
                </div>
              </div>
              <M3eButton variant="text" className="min-h-[44px]" disabled={loading} onClick={() => void load()}>
                {loading ? <LoaderCircle slot="icon" className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw slot="icon" className="h-4 w-4" aria-hidden="true" />}
                {isTh ? "รีเฟรช" : "Refresh"}
              </M3eButton>
            </div>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
              {isTh ? "รหัสเจ้าของระบบ (ถ้าจำเป็น)" : "Owner secret (if needed)"}
              <input
                type="password"
                autoComplete="current-password"
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
                onBlur={() => { if (open) void load(); }}
                className="min-h-[48px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-on-surface outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>

            <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
                {isTh ? "ประเภทเป้าหมาย" : "Target type"}
                <select value={targetType} onChange={(event) => setTargetType(event.target.value as typeof targetType)} className="min-h-[48px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-on-surface">
                  <option value="UNIVERSITY">{isTh ? "มหาวิทยาลัย" : "University"}</option>
                  <option value="USER">{isTh ? "GSA ID หรือ UID" : "GSA ID or UID"}</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
                {isTh ? "รหัสเป้าหมาย" : "Target key"}
                <input required value={targetKey} onChange={(event) => setTargetKey(event.target.value)} className="min-h-[48px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-on-surface outline-none focus-visible:ring-2 focus-visible:ring-primary" />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
                {isTh ? "ชื่อที่แสดง" : "Display label"}
                <input value={displayLabel} onChange={(event) => setDisplayLabel(event.target.value)} className="min-h-[48px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-on-surface outline-none focus-visible:ring-2 focus-visible:ring-primary" />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
                {isTh ? "ช่วงอันดับ" : "Leaderboard scope"}
                <select value={scope} onChange={(event) => setScope(event.target.value as typeof scope)} className="min-h-[48px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-on-surface">
                  <option value="BOTH">{isTh ? "รายสัปดาห์และซีซัน" : "Weekly and season"}</option>
                  <option value="WEEKLY">{isTh ? "รายสัปดาห์" : "Weekly"}</option>
                  <option value="SEASON">{isTh ? "ซีซัน" : "Season"}</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
                {isTh ? "วิธีปรับ" : "Adjustment mode"}
                <select value={mode} onChange={(event) => setMode(event.target.value as typeof mode)} className="min-h-[48px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-on-surface">
                  <option value="DELTA">{isTh ? "เพิ่ม/ลดจากคะแนนปัจจุบัน" : "Add or subtract"}</option>
                  <option value="SET">{isTh ? "กำหนดคะแนนใหม่" : "Set total"}</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
                {isTh ? "คะแนน" : "Points"}
                <input required type="number" step="1" value={points} onChange={(event) => setPoints(event.target.value)} className="min-h-[48px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-on-surface outline-none focus-visible:ring-2 focus-visible:ring-primary" />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface">
                {isTh ? "Honey (ไม่บังคับ)" : "Honey (optional)"}
                <input type="number" step="1" value={honey} onChange={(event) => setHoney(event.target.value)} className="min-h-[48px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-on-surface outline-none focus-visible:ring-2 focus-visible:ring-primary" />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface sm:col-span-2">
                {isTh ? "หมายเหตุ" : "Note"}
                <input maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} className="min-h-[48px] rounded-xl border border-outline bg-surface-container-lowest px-3 text-on-surface outline-none focus-visible:ring-2 focus-visible:ring-primary" />
              </label>
              <div className="flex items-end">
                <M3eButton type="submit" variant="filled" className="min-h-[48px] w-full" disabled={saving}>
                  {saving ? <LoaderCircle slot="icon" className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShieldCheck slot="icon" className="h-4 w-4" aria-hidden="true" />}
                  {isTh ? "บันทึกคะแนน" : "Save adjustment"}
                </M3eButton>
              </div>
            </form>

            {error ? <p role="alert" className="thai-safe rounded-xl bg-error-container px-3 py-2 text-sm text-on-error-container">{error}</p> : null}

            <div className="flex flex-col gap-2">
              <h3 className="thai-safe text-sm font-semibold text-on-surface">{isTh ? `รายการปรับคะแนน (${overrides.length})` : `Current adjustments (${overrides.length})`}</h3>
              {overrides.length === 0 ? (
                <p className="thai-safe rounded-xl bg-surface-container-low px-3 py-4 text-sm text-on-surface-variant">
                  {loading ? (isTh ? "กำลังโหลด…" : "Loading…") : (isTh ? "ยังไม่มีรายการปรับคะแนน" : "No score adjustments yet.")}
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-outline-variant rounded-xl border border-outline-variant bg-surface-container-lowest">
                  {overrides.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
                      <div className="min-w-0">
                        <p className="thai-safe truncate text-sm font-semibold text-on-surface">{item.display_label || item.target_key}</p>
                        <p className="tabular-nums text-xs text-on-surface-variant">
                          {item.target_type} · {item.scope} · {item.mode} {item.points_value >= 0 ? "+" : ""}{item.points_value}{item.honey_value === null ? "" : ` · ${item.honey_value >= 0 ? "+" : ""}${item.honey_value} Honey`}
                        </p>
                        {item.note ? <p className="thai-safe mt-1 text-xs text-on-surface-variant">{item.note}</p> : null}
                      </div>
                      <M3eButton variant="text" className="min-h-[44px]" disabled={saving} aria-label={isTh ? `ลบรายการ ${item.display_label}` : `Remove ${item.display_label}`} onClick={() => void remove(item.id)}>
                        <Trash2 slot="icon" className="h-4 w-4 text-error" aria-hidden="true" />
                        {isTh ? "ลบ" : "Remove"}
                      </M3eButton>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </M3eCard>
        <SecurityAuditPanel secret={secret} />
        </>
      ) : null}
    </section>
  );
}
