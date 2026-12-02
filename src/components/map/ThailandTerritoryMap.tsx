"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Globe2,
  MapPin,
  Shield,
  Users,
  Zap,
} from "lucide-react";
import { toast } from "@yusufceng1z/ding-react";
import {
  GLOBAL_OUTPOSTS,
  PROVINCE_BY_ID,
  THAILAND_77_PROVINCES,
  THAILAND_REGION_LABELS,
  type ThailandRegion,
} from "@/data/thailand-provinces";
import { renderTerritoryPosterBlob } from "@/lib/territory-poster";
import { getTerritoryIdForUniversityString } from "@/lib/territory-map";
import type {
  TerritoryMapSnapshot,
  TerritoryNodeSnapshot,
} from "@/types/buzz";

export interface ThailandTerritoryMapProps {
  snapshot: TerritoryMapSnapshot;
  locale: "th" | "en";
  myUniversity?: string | null;
  initialSelectedId?: string | null;
  isPublicVisitor?: boolean;
  onPublicRallyJoin?: (uniAbbrOrName?: string) => void;
  compactHeader?: boolean;
}

const HEX_R = 19.2;
const HEX_W = Math.sqrt(3) * HEX_R;
const ORIGIN_X = 122;
const ORIGIN_Y = 58;

function getHexCenter(col: number, row: number): { x: number; y: number } {
  const x = ORIGIN_X + col * HEX_W + (row % 2 === 1 ? HEX_W / 2 : 0);
  const y = ORIGIN_Y + row * (HEX_R * 1.5);
  return { x, y };
}

function getHexPoints(cx: number, cy: number, radius = HEX_R - 1.3): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

function legacyCopyText(text: string): boolean {
  const prevFocus = document.activeElement as HTMLElement | null;
  const ta = Object.assign(document.createElement("textarea"), { value: text });
  ta.style.cssText = "position:fixed;inset:0;opacity:0";
  document.body.append(ta);
  ta.select();
  try {
    return document.execCommand("copy");
  } finally {
    ta.remove();
    prevFocus?.focus({ preventScroll: true });
  }
}

type RegionFilter = "all" | ThailandRegion;

const REGION_TABS: readonly RegionFilter[] = [
  "all",
  "north",
  "northeast",
  "central",
  "east",
  "west",
  "south",
  "overseas",
];

export function ThailandTerritoryMap({
  snapshot,
  locale,
  myUniversity,
  initialSelectedId,
  isPublicVisitor = false,
  onPublicRallyJoin,
  compactHeader = false,
}: ThailandTerritoryMapProps) {
  const isTh = locale === "th";
  const copySourceId = useId();
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const myTerritoryId = useMemo(
    () => getTerritoryIdForUniversityString(myUniversity),
    [myUniversity],
  );

  const nodeById = useMemo(() => {
    const map = new Map<string, TerritoryNodeSnapshot>();
    for (const p of snapshot.provinces) map.set(p.id, p);
    for (const o of snapshot.outposts) map.set(o.id, o);
    return map;
  }, [snapshot]);

  const defaultSelectedId = useMemo(() => {
    if (initialSelectedId && nodeById.has(initialSelectedId)) {
      return initialSelectedId;
    }
    if (myTerritoryId && nodeById.has(myTerritoryId)) {
      return myTerritoryId;
    }
    const strongest = [...snapshot.provinces, ...snapshot.outposts]
      .filter((n) => n.status === "home")
      .sort((a, b) => b.totalPower - a.totalPower)[0];
    return strongest?.id ?? "TH-10";
  }, [initialSelectedId, myTerritoryId, nodeById, snapshot]);

  const [selectedId, setSelectedId] = useState<string>(defaultSelectedId);
  const [regionFilter, setRegionFilter] = useState<RegionFilter>("all");
  const [isExporting, setIsExporting] = useState(false);
  const [copiedFlag, setCopiedFlag] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialSelectedId && nodeById.has(initialSelectedId)) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId, nodeById]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const selectedNode =
    nodeById.get(selectedId) ??
    snapshot.provinces[0] ??
    snapshot.outposts[0] ??
    null;

  const bkkTile = PROVINCE_BY_ID.get("TH-10");
  const bkkCenter = bkkTile
    ? getHexCenter(bkkTile.col, bkkTile.row)
    : { x: 256, y: 270 };

  const rallyShareUrl = useMemo(() => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://gsa-buzz-thailand.vercel.app";
    if (!selectedNode) return `${origin}/map`;
    const params = new URLSearchParams();
    params.set("province", selectedNode.id);
    if (selectedNode.owner?.abbrEn) {
      params.set("uni", selectedNode.owner.abbrEn);
    }
    return `${origin}/map?${params.toString()}`;
  }, [selectedNode]);

  const rallyShareMessage = useMemo(() => {
    if (!selectedNode) return rallyShareUrl;
    const placeName = isTh ? selectedNode.nameTh : selectedNode.nameEn;
    if (selectedNode.owner) {
      if (!isTh) {
        return `${selectedNode.owner.abbrEn} currently leads ${placeName} on the GSA Buzz 77-Province Live Map (${selectedNode.owner.totalPower.toLocaleString()} pts)! Anyone can join as a Campus Supporter (no GSA ID needed) and Buzz clips to push your university:\n${rallyShareUrl}`;
      }
      return `ตอนนี้ ${selectedNode.owner.abbrTh} (${selectedNode.owner.abbrEn}) กำลังครอง${
        selectedNode.kind === "outpost" ? "ฐานทัพ" : "จังหวัด"
      }${placeName} อยู่ (${selectedNode.owner.totalPower.toLocaleString()} แต้ม)! ใครอยู่สถาบันนี้หรืออยากช่วยกู้จังหวัดตัวเอง เข้ามาเป็นกองเชียร์ช่วยปั๊มใจได้ทันที (ไม่ต้องเป็น GSA ก็เล่นได้):\n${rallyShareUrl}`;
    }
    if (!isTh) {
      return `${placeName} is still unclaimed on the GSA Buzz 77-Province Live Map! Join as a Campus Supporter (no GSA ID needed) and Buzz 1 clip to claim it first:\n${rallyShareUrl}`;
    }
    return `${selectedNode.kind === "outpost" ? "ฐานทัพ" : "จังหวัด"}${placeName} ยังว่างอยู่บนแผนที่สด GSA Buzz 77 จังหวัด! ใครเรียนอยู่ที่นี่กดเข้าลิงก์มาช่วยปั๊มใจแค่ 1 คลิป ปักธงครองพื้นที่ให้มหาลัยตัวเองคนแรกได้เลย (ไม่ต้องเป็น GSA ก็ช่วยได้):\n${rallyShareUrl}`;
  }, [isTh, rallyShareUrl, selectedNode]);

  const handleCopyRallyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(rallyShareMessage);
    } catch {
      legacyCopyText(rallyShareMessage);
    }
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    setCopiedFlag(true);
    toast.success(
      isTh
        ? "คัดลอกข้อความเรียกกองเชียร์ + ลิงก์แผนที่แล้ว!"
        : "Copied rally invite & live map link!",
    );
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedFlag(false);
      copyTimerRef.current = null;
    }, 2200);
  }, [isTh, rallyShareMessage]);

  const handleDownloadPoster = useCallback(async () => {
    if (!selectedNode || isExporting) return;
    setIsExporting(true);
    try {
      const blob = await renderTerritoryPosterBlob({
        territoryNameTh: selectedNode.nameTh,
        territoryNameEn: selectedNode.nameEn,
        isOutpost: selectedNode.kind === "outpost",
        ownerUniName: selectedNode.owner?.university ?? null,
        ownerAbbr: selectedNode.owner?.abbrEn ?? null,
        ownerColorHex: selectedNode.owner?.colorHex ?? "#8C5A00",
        ownerPower: selectedNode.owner?.totalPower ?? 0,
        runnerUpAbbr: selectedNode.runnerUp?.abbrEn ?? null,
        gapToFlip: selectedNode.gapToFlip,
        gsaCount: selectedNode.gsaCount,
        supporterCount: selectedNode.supporterCount,
        claimedProvincesCount: snapshot.claimedProvincesCount,
        locale,
      });
      if (!blob) {
        toast.error(isTh ? "สร้างรูปโปสเตอร์ไม่สำเร็จ" : "Unable to render poster");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `gsa-territory-${selectedNode.id.toLowerCase()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast.success(
        isTh
          ? `บันทึกรูปศึก${selectedNode.nameTh}แล้ว โพสต์ลง IG Story / กลุ่มคณะได้เลย!`
          : `Saved rally poster for ${selectedNode.nameEn}`,
      );
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, isTh, locale, selectedNode, snapshot.claimedProvincesCount]);

  function handleSelectRegionTab(
    nextRegion: RegionFilter,
    buttonEl?: HTMLButtonElement | null,
  ) {
    setRegionFilter(nextRegion);
    buttonEl?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
    if (nextRegion === "overseas") {
      const activeOut =
        snapshot.outposts.find((o) => o.status === "home") ?? snapshot.outposts[0];
      if (activeOut) setSelectedId(activeOut.id);
    } else if (nextRegion !== "all") {
      const firstInRegion =
        snapshot.provinces.find(
          (p) => p.region === nextRegion && p.status === "home",
        ) ?? snapshot.provinces.find((p) => p.region === nextRegion);
      if (firstInRegion) setSelectedId(firstInRegion.id);
    }
  }

  function handleTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, idx: number) {
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % REGION_TABS.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + REGION_TABS.length) % REGION_TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = REGION_TABS.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const targetBtn = tabButtonRefs.current[nextIdx];
      targetBtn?.focus();
      handleSelectRegionTab(REGION_TABS[nextIdx], targetBtn);
    }
  }

  return (
    <section
      aria-label={
        isTh
          ? "แผนที่ยึดครอง 77 จังหวัดและ 6 ฐานทัพต่างแดน"
          : "77-Province Thailand & 6 Global Outpost Live Territory Map"
      }
      className="flex flex-col gap-4 rounded-[28px] border border-outline-variant/65 bg-surface-container-lowest p-4 text-on-surface sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-container px-3 py-1 text-[11px] font-semibold text-on-primary-container">
              <MapPin className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
              <span className="thai-safe">
                {isTh
                  ? "LIVE 77 จังหวัด + 6 ฐานทัพต่างแดน"
                  : "LIVE 77 PROVINCES + 6 GLOBAL OUTPOSTS"}
              </span>
            </span>
            <span className="font-mono tabular-nums text-xs font-medium text-on-surface-variant">
              {isTh
                ? `ปักธงแล้ว ${snapshot.claimedProvincesCount}/77 จว. · ต่างแดน ${snapshot.activeOutpostsCount}/6`
                : `${snapshot.claimedProvincesCount}/77 provinces · ${snapshot.activeOutpostsCount}/6 outposts`}
            </span>
          </div>
          {!compactHeader ? (
            <h2 className="thai-safe mt-2.5 text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
              {isTh
                ? "แผนที่ศักดิ์ศรีมหาลัยไทย & เครือข่ายต่างแดน"
                : "Thailand Campus Territory & Global Outpost Map"}
            </h2>
          ) : null}
          <p className="thai-safe mt-1 text-xs leading-relaxed text-on-surface-variant sm:text-[13px]">
            {isTh
              ? "ทุกการปั๊มใจช่วยคลิปเปลี่ยนสีจังหวัดของสถาบันคุณ · เพื่อนต่างคณะหรือคนนอกเข้ามาเป็นกองเชียร์ช่วยกู้จังหวัดได้ (GSA +10 / กองเชียร์ +5)"
              : "Every watched Buzz lights up your institution's province or global outpost. Campus Supporters (+5 pts) rally alongside Verified GSAs (+10 pts)."}
          </p>
        </div>

        {/* Single-Row Scrollable Region Tabs (MWG tabs-compliant: zero aria-controls, forced-colors-safe underline) */}
        <div
          ref={tabListRef}
          role="tablist"
          aria-label={isTh ? "กรองภูมิภาคบนแผนที่" : "Filter map regions"}
          className="gsa-map-tablist flex max-w-full items-center gap-1 overflow-x-auto border-b border-outline-variant/60 pb-0.5"
        >
          {REGION_TABS.map((reg, idx) => {
            const active = regionFilter === reg;
            const label =
              reg === "all"
                ? isTh
                  ? "ทั้งหมด"
                  : "All"
                : isTh
                  ? THAILAND_REGION_LABELS[reg].th
                  : THAILAND_REGION_LABELS[reg].en;
            return (
              <button
                key={reg}
                ref={(el) => {
                  tabButtonRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                tabIndex={active ? 0 : -1}
                aria-selected={active}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                onClick={(e) => handleSelectRegionTab(reg, e.currentTarget)}
                className={`gsa-map-tab thai-safe relative flex-none cursor-pointer whitespace-nowrap px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  active
                    ? "text-primary"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Left 7-col Interactive SVG Map | Right 5-col Province/Outpost Inspector */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* Left: Crisp Interactive 77-Province Thailand Hex Map + 6 Orbiting Global Outposts */}
        <div className="relative overflow-hidden rounded-[22px] border border-outline-variant/55 bg-surface-container-low p-2.5 sm:p-3.5 lg:col-span-7">
          <svg
            viewBox="0 0 600 585"
            className="mx-auto block h-auto w-full max-h-[540px] select-none"
            role="img"
            aria-label={
              isTh
                ? "แผนที่ประเทศไทย 77 จังหวัดและ 6 ฐานทัพต่างแดน"
                : "Interactive map of 77 Thai provinces and 6 global outposts"
            }
          >
            {/* Subtle architectural coordinate hairlines */}
            <g stroke="var(--md-sys-color-outline-variant)" strokeOpacity="0.45" strokeWidth="1">
              <line x1="0" y1="145" x2="600" y2="145" />
              <line x1="0" y1="290" x2="600" y2="290" />
              <line x1="0" y1="435" x2="600" y2="435" />
              <line x1="150" y1="0" x2="150" y2="585" />
              <line x1="300" y1="0" x2="300" y2="585" />
              <line x1="450" y1="0" x2="450" y2="585" />
            </g>

            {/* International Flight Arcs connecting 6 Global Outposts to Thailand */}
            <g fill="none">
              {GLOBAL_OUTPOSTS.map((outpost) => {
                const node = nodeById.get(outpost.id);
                const isActive = node?.status === "home";
                const isSelected = selectedId === outpost.id;
                const midX = (outpost.anchorX + bkkCenter.x) / 2;
                const midY = Math.min(outpost.anchorY, bkkCenter.y) - 34;
                return (
                  <path
                    key={`arc-${outpost.id}`}
                    d={`M ${outpost.anchorX} ${outpost.anchorY} Q ${midX} ${midY} ${bkkCenter.x} ${bkkCenter.y}`}
                    stroke={
                      isSelected
                        ? "var(--md-sys-color-primary)"
                        : isActive && node?.owner
                          ? node.owner.colorHex
                          : "var(--md-sys-color-outline)"
                    }
                    strokeWidth={isSelected ? 2.2 : isActive ? 1.6 : 1}
                    strokeDasharray="4 4"
                    opacity={
                      regionFilter === "all" || regionFilter === "overseas"
                        ? isSelected || isActive
                          ? 0.9
                          : 0.42
                        : 0.14
                    }
                  />
                );
              })}
            </g>

            {/* 77 Thai Province Hex Tiles */}
            <g>
              {THAILAND_77_PROVINCES.map((prov) => {
                const node = nodeById.get(prov.id);
                const { x, y } = getHexCenter(prov.col, prov.row);
                const isSelected = selectedId === prov.id;
                const isMyHome = myTerritoryId === prov.id;
                const dimmed =
                  regionFilter !== "all" && regionFilter !== prov.region;

                let fill = "var(--md-sys-color-surface-container-high)";
                let fillOpacity = 0.92;
                let stroke = "var(--md-sys-color-outline-variant)";
                let strokeDasharray: string | undefined;

                if (node?.status === "home" && node.owner) {
                  fill = node.owner.colorHex;
                  fillOpacity = 0.94;
                  stroke = "var(--md-sys-color-surface-container-lowest)";
                } else if (node?.status === "influence" && node.owner) {
                  fill = node.owner.colorHex;
                  fillOpacity = 0.24;
                  stroke = node.owner.colorHex;
                  strokeDasharray = "3 2";
                }

                if (isSelected) {
                  stroke = "#FBBC04";
                }

                const tileText =
                  node?.status === "home" && node.owner
                    ? node.owner.abbrEn.slice(0, 5)
                    : prov.shortTh;

                return (
                  <g
                    key={prov.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${prov.nameTh} (${prov.nameEn}) — ${
                      node?.owner ? node.owner.university : "Unclaimed"
                    }`}
                    onClick={() => setSelectedId(prov.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(prov.id);
                      }
                    }}
                    className="cursor-pointer outline-none"
                    opacity={dimmed ? 0.22 : 1}
                  >
                    <polygon
                      points={getHexPoints(x, y)}
                      fill={fill}
                      fillOpacity={fillOpacity}
                      stroke={stroke}
                      strokeWidth={isSelected ? 2.8 : isMyHome ? 2.1 : 1.15}
                      strokeDasharray={isSelected ? undefined : strokeDasharray}
                    />
                    {isMyHome ? (
                      <circle
                        cx={x}
                        cy={y - 10.5}
                        r="2.5"
                        fill={node?.status === "home" ? "#FFFFFF" : "#FBBC04"}
                        pointerEvents="none"
                      />
                    ) : null}
                    <text
                      x={x}
                      y={y + 3.5}
                      textAnchor="middle"
                      fontSize={node?.status === "home" ? "7.8" : "8.4"}
                      fontWeight={node?.status === "home" ? "700" : "600"}
                      fill={
                        node?.status === "home"
                          ? "#FFFFFF"
                          : isSelected
                            ? "var(--md-sys-color-primary)"
                            : "var(--md-sys-color-on-surface-variant)"
                      }
                      pointerEvents="none"
                    >
                      {tileText}
                    </text>
                  </g>
                );
              })}
            </g>

            {/* 6 Global Outpost Satellite Badges */}
            <g>
              {GLOBAL_OUTPOSTS.map((outpost) => {
                const node = nodeById.get(outpost.id);
                const isSelected = selectedId === outpost.id;
                const isMyHome = myTerritoryId === outpost.id;
                const isClaimed = node?.status === "home" && Boolean(node.owner);
                const dimmed =
                  regionFilter !== "all" && regionFilter !== "overseas";
                const boxW = 92;
                const boxH = 38;
                const bx = outpost.anchorX - boxW / 2;
                const by = outpost.anchorY - boxH / 2;
                const accent = node?.owner?.colorHex ?? "#8C5A00";

                return (
                  <g
                    key={outpost.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${outpost.nameTh} (${outpost.nameEn})`}
                    onClick={() => setSelectedId(outpost.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(outpost.id);
                      }
                    }}
                    className="cursor-pointer outline-none"
                    opacity={dimmed ? 0.25 : 1}
                  >
                    <rect
                      x={bx}
                      y={by}
                      width={boxW}
                      height={boxH}
                      rx="12"
                      fill={
                        isClaimed
                          ? accent
                          : "var(--md-sys-color-surface-container-lowest)"
                      }
                      fillOpacity={isClaimed ? 0.94 : 1}
                      stroke={
                        isSelected
                          ? "#FBBC04"
                          : isMyHome
                            ? "var(--md-sys-color-primary)"
                            : isClaimed
                              ? "var(--md-sys-color-surface-container-lowest)"
                              : "var(--md-sys-color-outline-variant)"
                      }
                      strokeWidth={isSelected ? 2.5 : 1.3}
                    />
                    <text
                      x={outpost.anchorX}
                      y={outpost.anchorY - 3}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="700"
                      fill={isClaimed ? "#FFFFFF" : "var(--md-sys-color-on-surface)"}
                      pointerEvents="none"
                    >
                      {outpost.shortLabel}
                    </text>
                    <text
                      x={outpost.anchorX}
                      y={outpost.anchorY + 10}
                      textAnchor="middle"
                      fontSize="7.5"
                      fontWeight="600"
                      fill={
                        isClaimed
                          ? "#FEF9C3"
                          : "var(--md-sys-color-on-surface-variant)"
                      }
                      pointerEvents="none"
                    >
                      {isClaimed && node?.owner
                        ? `${node.owner.abbrEn.slice(0, 9)} · ${node.totalPower}`
                        : isTh
                          ? "รอปักธง"
                          : "Open"}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>

          {/* Compact Legend Bar */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/50 px-2 pt-2.5 text-[11px] text-on-surface-variant">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#188038]" />
                <span className="thai-safe">
                  {isTh ? "เจ้าเมืองครองจังหวัด" : "Home control"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-xs border border-dashed border-primary bg-primary-container/70" />
                <span className="thai-safe">
                  {isTh ? "อิทธิพลชายแดน" : "Border influence"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-xs border border-outline-variant bg-surface-container-high" />
                <span className="thai-safe">
                  {isTh ? "พื้นที่ว่าง" : "Unclaimed"}
                </span>
              </span>
            </div>
            <span className="thai-safe text-[11px] font-medium text-on-surface">
              {isTh ? "แตะจังหวัดเพื่อดูศึกชิงพื้นที่" : "Tap any tile to inspect"}
            </span>
          </div>
        </div>

        {/* Right: Live Province / Outpost Inspector Panel */}
        {selectedNode ? (
          <div className="flex flex-col justify-between gap-4 rounded-[22px] border border-outline-variant/55 bg-surface-container p-5 lg:col-span-5">
            <div className="flex flex-col gap-4">
              {/* Place Title + Status Badge */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-on-surface-variant">
                    {selectedNode.kind === "outpost" ? (
                      <Globe2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    ) : (
                      <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    )}
                    <span className="thai-safe">
                      {isTh
                        ? THAILAND_REGION_LABELS[
                            selectedNode.region as ThailandRegion
                          ]?.th ?? selectedNode.region
                        : THAILAND_REGION_LABELS[
                            selectedNode.region as ThailandRegion
                          ]?.en ?? selectedNode.region}
                    </span>
                  </div>
                  <h3 className="thai-safe mt-1 text-xl font-bold text-on-surface">
                    {isTh ? selectedNode.nameTh : selectedNode.nameEn}
                  </h3>
                </div>

                <span
                  className={`thai-safe shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold ${
                    selectedNode.status === "home"
                      ? "bg-secondary-container text-on-secondary-container"
                      : selectedNode.status === "influence"
                        ? "bg-primary-container text-on-primary-container"
                        : "bg-surface-container-high text-on-surface-variant"
                  }`}
                >
                  {selectedNode.status === "home"
                    ? isTh
                      ? "มีเจ้าเมืองแล้ว"
                      : "Claimed"
                    : selectedNode.status === "influence"
                      ? isTh
                        ? "อิทธิพลข้างเคียง"
                        : "Border influence"
                      : isTh
                        ? "พื้นที่ว่าง"
                        : "Unclaimed"}
                </span>
              </div>

              {/* Ruling Campus Box */}
              {selectedNode.owner ? (
                <div
                  className="rounded-[18px] border-2 bg-surface-container-lowest p-4"
                  style={{ borderColor: `${selectedNode.owner.colorHex}55` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="thai-safe text-[11px] font-medium text-on-surface-variant">
                      {selectedNode.status === "influence"
                        ? isTh
                          ? "กำลังถูกแผ่อิทธิพลจากจังหวัดข้างเคียง"
                          : "Influenced by neighboring stronghold"
                        : isTh
                          ? "เจ้าเมืองปัจจุบัน"
                          : "Current ruling campus"}
                    </span>
                    <span
                      className="font-mono rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                      style={{ backgroundColor: selectedNode.owner.colorHex }}
                    >
                      {selectedNode.owner.abbrEn}
                    </span>
                  </div>

                  <p className="thai-safe mt-1.5 text-base font-bold text-on-surface">
                    {selectedNode.owner.university}
                  </p>

                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-outline-variant/50 pt-3">
                    <div>
                      <p className="font-mono tabular-nums text-lg font-bold text-primary">
                        {selectedNode.owner.totalPower.toLocaleString()}
                      </p>
                      <p className="thai-safe text-[11px] text-on-surface-variant">
                        {isTh ? "พลังพื้นที่" : "Power"}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono tabular-nums text-lg font-bold text-on-surface">
                        {selectedNode.owner.gsaCount}
                      </p>
                      <p className="thai-safe text-[11px] text-on-surface-variant">
                        {isTh ? "GSA ตัวจริง" : "GSAs"}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono tabular-nums text-lg font-bold text-secondary">
                        {selectedNode.owner.supporterCount}
                      </p>
                      <p className="thai-safe text-[11px] text-on-surface-variant">
                        {isTh ? "กองเชียร์" : "Supporters"}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-[18px] border border-dashed border-outline-variant bg-surface-container-lowest p-4">
                  <p className="thai-safe text-sm font-bold text-on-surface">
                    {isTh
                      ? `${selectedNode.nameTh} ยังไม่มีสถาบันใดปักธง!`
                      : `${selectedNode.nameEn} is wide open!`}
                  </p>
                  <p className="thai-safe mt-1 text-xs leading-relaxed text-on-surface-variant">
                    {isTh
                      ? "ใครเรียนอยู่ในจังหวัดนี้ (ทั้ง GSA และคนนอกสายกองเชียร์) ปั๊มใจช่วยคลิปแค่ 1 คลิป ปักธงเป็นเจ้าเมืองคนแรกได้ทันที!"
                      : "Any GSA or Campus Supporter from this province can Buzz 1 clip to become its first ruling campus."}
                  </p>
                </div>
              )}

              {/* Contenders in this Province/Outpost */}
              {selectedNode.contenders.length > 1 ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs text-on-surface-variant">
                    <span className="thai-safe font-semibold text-on-surface">
                      {isTh ? "อันดับชิงพื้นที่ในเขตนี้" : "Top contenders here"}
                    </span>
                    <span className="thai-safe tabular-nums font-semibold text-primary">
                      {isTh
                        ? `ห่าง ${selectedNode.gapToFlip.toLocaleString()} แต้มเพื่อแซง`
                        : `${selectedNode.gapToFlip.toLocaleString()} pts to flip`}
                    </span>
                  </div>
                  <ul className="flex flex-col gap-1.5" role="list">
                    {selectedNode.contenders.slice(0, 4).map((c, idx) => (
                      <li
                        key={c.abbrEn}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-outline-variant/50 bg-surface-container-lowest px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono text-on-surface-variant">
                            #{idx + 1}
                          </span>
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: c.colorHex }}
                          />
                          <span className="thai-safe truncate font-semibold text-on-surface">
                            {c.abbrTh} ({c.abbrEn})
                          </span>
                        </div>
                        <span className="font-mono tabular-nums shrink-0 font-bold text-on-surface">
                          {c.totalPower.toLocaleString()} pts
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : selectedNode.status === "influence" ? (
                <div className="flex items-center gap-2.5 rounded-2xl bg-primary-container/65 px-3.5 py-2.5 text-xs text-on-primary-container">
                  <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="thai-safe font-medium">
                    {isTh
                      ? "ชาวพื้นที่นี้แค่เข้ามากดช่วยคลิป 1 ครั้ง (+5 แต้ม) ก็ทวงคืนจังหวัดจากอิทธิพลข้างเคียงได้ทันที!"
                      : "Just 1 watched Buzz (+5 pts) from a local campus reclaims this province immediately!"}
                  </span>
                </div>
              ) : null}
            </div>

            {/* Hidden rally text for copy */}
            <pre id={copySourceId} className="sr-only" aria-hidden="true">
              {rallyShareMessage}
            </pre>

            {/* M3 Expressive Action Buttons (>= 48px touch targets) */}
            <div className="flex flex-col gap-2 pt-1">
              {isPublicVisitor && onPublicRallyJoin ? (
                <button
                  type="button"
                  onClick={() =>
                    onPublicRallyJoin(selectedNode.owner?.abbrEn ?? undefined)
                  }
                  className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-bold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Zap className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                  <span>
                    {selectedNode.owner
                      ? isTh
                        ? `ช่วยปั๊มใจกู้ศักดิ์ศรี ${selectedNode.owner.abbrTh} (ไม่ต้องเป็น GSA)`
                        : `Rally for ${selectedNode.owner.abbrEn} (No GSA ID needed)`
                      : isTh
                        ? `ปักธงครอง${selectedNode.nameTh} (ไม่ต้องเป็น GSA)`
                        : `Claim ${selectedNode.nameEn} as Campus Supporter`}
                  </span>
                </button>
              ) : (
                <Link
                  href="/hub"
                  className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-bold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Zap className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                  <span>
                    {isTh
                      ? "ไปปั๊มใจช่วยคลิปเพื่อดันจังหวัดนี้"
                      : "Buzz clips to boost this territory"}
                  </span>
                </Link>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyRallyLink()}
                  className="m3e-morph-pill thai-safe inline-flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-3 text-xs font-semibold text-on-surface hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {copiedFlag ? (
                    <Check className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {copiedFlag
                      ? isTh
                        ? "คัดลอกแล้ว!"
                        : "Copied!"
                      : isTh
                        ? "แชร์เรียกกองเชียร์"
                        : "Copy rally link"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleDownloadPoster()}
                  className="m3e-morph-pill thai-safe inline-flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-3 text-xs font-semibold text-on-surface hover:bg-surface-container-high disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isExporting
                      ? isTh
                        ? "กำลังสร้าง..."
                        : "Rendering..."
                      : isTh
                        ? "เซฟรูปลง Story"
                        : "Save PNG"}
                  </span>
                </button>
              </div>

              {!isPublicVisitor ? (
                <Link
                  href={`/map?province=${encodeURIComponent(selectedNode.id)}${
                    selectedNode.owner
                      ? `&uni=${encodeURIComponent(selectedNode.owner.abbrEn)}`
                      : ""
                  }`}
                  target="_blank"
                  className="thai-safe inline-flex min-h-9 items-center justify-center gap-1 text-xs font-medium text-on-surface-variant hover:text-primary"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isTh
                      ? "เปิดดูหน้าแผนที่สาธารณะที่คนนอกเห็น"
                      : "Preview public rally map link"}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
