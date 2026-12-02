"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Flame,
  Globe2,
  MapPin,
  Shield,
  Sparkles,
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
import { UserAvatar } from "@/components/shared/UserAvatar";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import { findUniversityEntry } from "@/lib/universities";
import { renderTerritoryPosterBlob } from "@/lib/territory-poster";
import {
  findNextExpansionTarget,
  getTerritoryIdForUniversityString,
  type NextExpansionTarget,
} from "@/lib/territory-map";
import type {
  TerritoryMapSnapshot,
  TerritoryNodeSnapshot,
} from "@/types/buzz";

export interface ThailandTerritoryMapProps {
  snapshot: TerritoryMapSnapshot;
  locale: "th" | "en";
  myUniversity?: string | null;
  myEarnedPower?: number;
  initialMyPoured?: number;
  onPouredSuccess?: (poured: number, nextMap: TerritoryMapSnapshot) => void;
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

/**
 * Generates a soft-cornered organic hexagon pebble path using quadratic curves
 * so every province nests cleanly without harsh angles or dashed borders.
 */
function getRoundedHexPath(
  cx: number,
  cy: number,
  radius = HEX_R - 1.1,
  cornerFactor = 0.24,
): string {
  const verts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    verts.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  }

  let d = "";
  for (let i = 0; i < 6; i += 1) {
    const prev = verts[(i + 5) % 6];
    const curr = verts[i];
    const next = verts[(i + 1) % 6];

    const p1x = curr.x + (prev.x - curr.x) * cornerFactor;
    const p1y = curr.y + (prev.y - curr.y) * cornerFactor;
    const p2x = curr.x + (next.x - curr.x) * cornerFactor;
    const p2y = curr.y + (next.y - curr.y) * cornerFactor;

    if (i === 0) {
      d += `M ${p1x.toFixed(2)} ${p1y.toFixed(2)}`;
    } else {
      d += ` L ${p1x.toFixed(2)} ${p1y.toFixed(2)}`;
    }
    d += ` Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${p2x.toFixed(2)} ${p2y.toFixed(2)}`;
  }
  return `${d} Z`;
}

function getProvinceCenterById(id: string | null | undefined): {
  x: number;
  y: number;
} | null {
  if (!id) return null;
  const prov = PROVINCE_BY_ID.get(id);
  if (!prov) return null;
  return getHexCenter(prov.col, prov.row);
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

interface WaveFxState {
  kind: "expand" | "bounce";
  originX: number;
  originY: number;
  pushDx: number;
  pushDy: number;
  color: string;
  key: number;
}

interface PourFeedbackState {
  kind: "expanded" | "bounce" | "no_power";
  added: number;
  gainedProvinces: string[];
  nextTarget: NextExpansionTarget | null;
}

export function ThailandTerritoryMap({
  snapshot,
  locale,
  myUniversity,
  myEarnedPower = 0,
  initialMyPoured = 0,
  onPouredSuccess,
  initialSelectedId,
  isPublicVisitor = false,
  onPublicRallyJoin,
  compactHeader = false,
}: ThailandTerritoryMapProps) {
  const isTh = locale === "th";
  const copySourceId = useId();
  const svgUid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const [liveSnapshot, setLiveSnapshot] =
    useState<TerritoryMapSnapshot>(snapshot);
  const [myPoured, setMyPoured] = useState<number>(Math.max(0, initialMyPoured));
  const [isPouring, setIsPouring] = useState(false);
  const [waveFx, setWaveFx] = useState<WaveFxState | null>(null);
  const [pourFeedback, setPourFeedback] = useState<PourFeedbackState | null>(
    null,
  );
  const [showAllContributors, setShowAllContributors] = useState(false);

  useEffect(() => {
    setLiveSnapshot(snapshot);
  }, [snapshot]);

  useEffect(() => {
    setMyPoured((prev) => Math.max(prev, Math.max(0, initialMyPoured)));
  }, [initialMyPoured]);

  const myCampusEntry = useMemo(
    () => findUniversityEntry(myUniversity),
    [myUniversity],
  );
  const myTerritoryId = useMemo(
    () => getTerritoryIdForUniversityString(myUniversity),
    [myUniversity],
  );

  const nodeById = useMemo(() => {
    const map = new Map<string, TerritoryNodeSnapshot>();
    for (const p of liveSnapshot.provinces) map.set(p.id, p);
    for (const o of liveSnapshot.outposts) map.set(o.id, o);
    return map;
  }, [liveSnapshot]);

  const myHomeNode = myTerritoryId ? nodeById.get(myTerritoryId) ?? null : null;

  const defaultSelectedId = useMemo(() => {
    if (initialSelectedId && nodeById.has(initialSelectedId)) {
      return initialSelectedId;
    }
    if (myTerritoryId && nodeById.has(myTerritoryId)) {
      return myTerritoryId;
    }
    const hotspotFirst = liveSnapshot.hotspots[0]?.territoryId;
    if (hotspotFirst && nodeById.has(hotspotFirst)) {
      return hotspotFirst;
    }
    const strongest = [...liveSnapshot.provinces, ...liveSnapshot.outposts]
      .filter(
        (n) =>
          n.status === "home" ||
          n.status === "contested" ||
          n.status === "overrun",
      )
      .sort((a, b) => b.totalPower - a.totalPower)[0];
    return strongest?.id ?? "TH-10";
  }, [initialSelectedId, liveSnapshot, myTerritoryId, nodeById]);

  const [selectedId, setSelectedId] = useState<string>(defaultSelectedId);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedFlag, setCopiedFlag] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const waveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialSelectedId && nodeById.has(initialSelectedId)) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId, nodeById]);

  useEffect(() => {
    setShowAllContributors(false);
  }, [selectedId]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (waveTimerRef.current !== null) {
        window.clearTimeout(waveTimerRef.current);
      }
    };
  }, []);

  const selectedNode =
    nodeById.get(selectedId) ??
    liveSnapshot.provinces[0] ??
    liveSnapshot.outposts[0] ??
    null;

  const nextExpansionTarget = useMemo(
    () => findNextExpansionTarget(liveSnapshot, myUniversity),
    [liveSnapshot, myUniversity],
  );

  const pendingPower = Math.max(0, Math.round(myEarnedPower) - myPoured);

  // Personal psychological invasion warning when user's home province is contested or overrun
  const myHomeThreat = useMemo(() => {
    if (!myHomeNode || !myCampusEntry) return null;
    if (myHomeNode.status !== "contested" && myHomeNode.status !== "overrun") {
      return null;
    }
    const myAbbr = myCampusEntry.abbrEn;
    if (
      myHomeNode.status === "overrun" &&
      myHomeNode.owner &&
      myHomeNode.owner.abbrEn !== myAbbr
    ) {
      return {
        severity: "overrun" as const,
        invaderAbbr: myHomeNode.owner.abbrEn,
        invaderTh: myHomeNode.owner.abbrTh,
        invaderColor: myHomeNode.owner.colorHex,
        invaderShare: myHomeNode.dominantShare,
        gapToReclaim: Math.max(5, myHomeNode.gapToFlip),
        provinceNameTh: myHomeNode.nameTh,
        provinceNameEn: myHomeNode.nameEn,
        provinceId: myHomeNode.id,
      };
    }
    if (
      myHomeNode.status === "contested" &&
      myHomeNode.runnerUp &&
      myHomeNode.runnerUp.abbrEn !== myAbbr &&
      myHomeNode.challengerShare >= 15
    ) {
      return {
        severity: "contested" as const,
        invaderAbbr: myHomeNode.runnerUp.abbrEn,
        invaderTh: myHomeNode.runnerUp.abbrTh,
        invaderColor: myHomeNode.runnerUp.colorHex,
        invaderShare: myHomeNode.challengerShare,
        gapToReclaim: Math.max(5, myHomeNode.gapToFlip),
        provinceNameTh: myHomeNode.nameTh,
        provinceNameEn: myHomeNode.nameEn,
        provinceId: myHomeNode.id,
      };
    }
    return null;
  }, [myCampusEntry, myHomeNode]);

  const bkkTile = PROVINCE_BY_ID.get("TH-10");
  const bkkCenter = bkkTile
    ? getHexCenter(bkkTile.col, bkkTile.row)
    : { x: 256, y: 270 };

  const triggerWaveAnimation = useCallback(
    (
      kind: "expand" | "bounce",
      originId: string,
      targetId: string | null,
      color: string,
    ) => {
      const origin = getProvinceCenterById(originId) ?? bkkCenter;
      const target = getProvinceCenterById(targetId);
      let pushDx = 24;
      let pushDy = -18;
      if (target) {
        const dx = target.x - origin.x;
        const dy = target.y - origin.y;
        const dist = Math.hypot(dx, dy) || 1;
        const clampedDist = Math.min(44, Math.max(20, dist * 0.72));
        pushDx = (dx / dist) * clampedDist;
        pushDy = (dy / dist) * clampedDist;
      }

      if (waveTimerRef.current !== null) {
        window.clearTimeout(waveTimerRef.current);
      }
      setWaveFx({
        kind,
        originX: origin.x,
        originY: origin.y,
        pushDx,
        pushDy,
        color,
        key: Date.now(),
      });
      waveTimerRef.current = window.setTimeout(() => {
        setWaveFx(null);
        waveTimerRef.current = null;
      }, 1350);
    },
    [bkkCenter],
  );

  const handlePourPower = useCallback(async () => {
    if (isPouring || !myUniversity || !myTerritoryId) return;

    const myColor =
      myHomeNode?.homeOwner?.colorHex ??
      myHomeNode?.owner?.colorHex ??
      "#FBBC04";

    if (pendingPower <= 0) {
      setSelectedId(myTerritoryId);
      triggerWaveAnimation(
        "bounce",
        myTerritoryId,
        nextExpansionTarget?.targetProvinceId ?? null,
        myColor,
      );
      setPourFeedback({
        kind: "no_power",
        added: 0,
        gainedProvinces: [],
        nextTarget: nextExpansionTarget,
      });
      return;
    }

    setIsPouring(true);
    try {
      const myAbbr = myCampusEntry?.abbrEn ?? null;
      const beforeOwnedIds = new Set(
        liveSnapshot.provinces
          .filter((p) => myAbbr && p.owner?.abbrEn === myAbbr)
          .map((p) => p.id),
      );

      const res = await fetch("/api/territory/pour", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const json = (await res.json()) as {
        ok?: boolean;
        poured?: number;
        added?: number;
        territoryMap?: TerritoryMapSnapshot;
        error?: string;
      };

      if (!res.ok || !json.ok || !json.territoryMap) {
        toast.error(
          json.error ??
            (isTh
              ? "เติมพลังจังหวัดไม่สำเร็จ"
              : "Unable to pour territory power"),
        );
        return;
      }

      const nextMap = json.territoryMap;
      const nextPoured = Math.max(0, json.poured ?? myPoured);
      const added = Math.max(0, json.added ?? 0);

      setLiveSnapshot(nextMap);
      setMyPoured(nextPoured);
      onPouredSuccess?.(nextPoured, nextMap);

      const gainedNodes = nextMap.provinces.filter(
        (p) => myAbbr && p.owner?.abbrEn === myAbbr && !beforeOwnedIds.has(p.id),
      );
      const afterTarget = findNextExpansionTarget(nextMap, myUniversity);

      setSelectedId(gainedNodes[0]?.id ?? myTerritoryId);

      if (gainedNodes.length > 0) {
        const gainedNames = gainedNodes.map((n) => (isTh ? n.nameTh : n.nameEn));
        triggerWaveAnimation("expand", myTerritoryId, gainedNodes[0].id, myColor);
        setPourFeedback({
          kind: "expanded",
          added,
          gainedProvinces: gainedNames,
          nextTarget: afterTarget,
        });
        toast.success(
          isTh
            ? `เติมพลัง +${added.toLocaleString()} แต้มสำเร็จ! ขยายสีกิน${gainedNames.join(", ")} แล้ว!`
            : `Poured +${added.toLocaleString()} pts! Captured ${gainedNames.join(", ")}!`,
        );
      } else {
        triggerWaveAnimation(
          "bounce",
          myTerritoryId,
          afterTarget?.targetProvinceId ?? null,
          myColor,
        );
        setPourFeedback({
          kind: "bounce",
          added,
          gainedProvinces: [],
          nextTarget: afterTarget,
        });
        toast.success(
          isTh
            ? `เติมพลัง +${added.toLocaleString()} แต้มเข้าจังหวัดแล้ว! ดันต่ออีกนิดเพื่อกินจังหวัดข้างเคียง`
            : `Poured +${added.toLocaleString()} pts into your province! Push a little more to expand!`,
        );
      }
    } catch {
      toast.error(
        isTh
          ? "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่"
          : "Network error. Please try again.",
      );
    } finally {
      setIsPouring(false);
    }
  }, [
    isPouring,
    isTh,
    liveSnapshot.provinces,
    myCampusEntry?.abbrEn,
    myHomeNode?.homeOwner?.colorHex,
    myHomeNode?.owner?.colorHex,
    myPoured,
    myTerritoryId,
    myUniversity,
    nextExpansionTarget,
    onPouredSuccess,
    pendingPower,
    triggerWaveAnimation,
  ]);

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
    if (
      selectedNode.status === "overrun" &&
      selectedNode.owner &&
      selectedNode.homeOwner
    ) {
      if (!isTh) {
        return `ALERT! ${selectedNode.owner.abbrEn} overtook ${placeName} (${selectedNode.dominantShare}%) from ${selectedNode.homeOwner.abbrEn}! Join as a Campus Supporter (no GSA ID needed) to Buzz & reclaim our province:\n${rallyShareUrl}`;
      }
      return `ด่วนมาก! ${selectedNode.owner.abbrTh} (${selectedNode.owner.abbrEn}) กำลังกลืนสีจังหวัด${placeName} ไปแล้ว ${selectedNode.dominantShare}%! ชาว ${selectedNode.homeOwner.abbrTh} และคนจังหวัดนี้เข้ามากดช่วยปั๊มใจทวงคืนจังหวัดด่วน (ไม่ต้องเป็น GSA ก็ช่วยได้):\n${rallyShareUrl}`;
    }
    if (
      selectedNode.status === "contested" &&
      selectedNode.owner &&
      selectedNode.runnerUp
    ) {
      if (!isTh) {
        return `Turf War in ${placeName}! ${selectedNode.owner.abbrEn} (${selectedNode.dominantShare}%) vs ${selectedNode.runnerUp.abbrEn} (${selectedNode.challengerShare}%) — only ${selectedNode.gapToFlip} pts apart! Join as a Campus Supporter:\n${rallyShareUrl}`;
      }
      return `จังหวัด${placeName} กำลังผสมสีชิงพื้นที่ ${selectedNode.owner.abbrTh} (${selectedNode.dominantShare}%) vs ${selectedNode.runnerUp.abbrTh} (${selectedNode.challengerShare}%) ห่างแค่ ${selectedNode.gapToFlip.toLocaleString()} แต้ม! เข้ามาเป็นกองเชียร์ช่วยปั๊มใจให้มหาลัยเราได้เลย (ไม่ต้องเป็น GSA):\n${rallyShareUrl}`;
    }
    if (selectedNode.owner) {
      if (!isTh) {
        return `${selectedNode.owner.abbrEn} currently leads ${placeName} on the GSA Buzz 77-Province Live Map (${selectedNode.owner.totalPower.toLocaleString()} pts)! Anyone can join as a Campus Supporter:\n${rallyShareUrl}`;
      }
      return `ตอนนี้ ${selectedNode.owner.abbrTh} (${selectedNode.owner.abbrEn}) กำลังครอง${
        selectedNode.kind === "outpost" ? "ฐานทัพ" : "จังหวัด"
      }${placeName} อยู่ (${selectedNode.owner.totalPower.toLocaleString()} แต้ม)! ใครอยู่สถาบันนี้หรืออยากช่วยขยายสีจังหวัด เข้ามาเป็นกองเชียร์ช่วยปั๊มใจได้ทันที (ไม่ต้องเป็น GSA ก็เล่นได้):\n${rallyShareUrl}`;
    }
    if (!isTh) {
      return `${placeName} is still unclaimed on the GSA Buzz 77-Province Live Map! Join as a Campus Supporter and Buzz 1 clip to claim it first:\n${rallyShareUrl}`;
    }
    return `${selectedNode.kind === "outpost" ? "ฐานทัพ" : "จังหวัด"}${placeName} ยังว่างอยู่บนแผนที่สด GSA Buzz 77 จังหวัด! ใครเรียนอยู่ที่นี่กดเข้าลิงก์มาช่วยปั๊มใจแค่ 1 คลิป ปักธงครองพื้นที่ให้มหาลัยตัวเองคนแรกได้เลย (ไม่ต้องเป็น GSA ก็ช่วยได้):\n${rallyShareUrl}`;
  }, [isTh, rallyShareUrl, selectedNode]);

  const handleCopyRallyLink = useCallback(
    async (customMessage?: string) => {
      const textToCopy = customMessage ?? rallyShareMessage;
      try {
        await navigator.clipboard.writeText(textToCopy);
      } catch {
        legacyCopyText(textToCopy);
      }
      if (copyTimerRef.current !== null)
        window.clearTimeout(copyTimerRef.current);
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
    },
    [isTh, rallyShareMessage],
  );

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
        ownerColorHex:
          selectedNode.blendedColorHex || selectedNode.owner?.colorHex || "#8C5A00",
        ownerPower: selectedNode.owner?.totalPower ?? 0,
        runnerUpAbbr: selectedNode.runnerUp?.abbrEn ?? null,
        gapToFlip: selectedNode.gapToFlip,
        gsaCount: selectedNode.gsaCount,
        supporterCount: selectedNode.supporterCount,
        claimedProvincesCount: liveSnapshot.claimedProvincesCount,
        locale,
      });
      if (!blob) {
        toast.error(
          isTh ? "สร้างรูปโปสเตอร์ไม่สำเร็จ" : "Unable to render poster",
        );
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
  }, [
    isExporting,
    isTh,
    liveSnapshot.claimedProvincesCount,
    locale,
    selectedNode,
  ]);

  // Dual-tone directional ink-bleed gradients for contested & overrun provinces (clean, zero dots)
  // Dual-tone directional ink-bleed gradients for ANY province where 2+ campuses meet (contested, overrun, or colliding waves)
  const contestedGradients = useMemo(() => {
    return liveSnapshot.provinces
      .filter(
        (p) =>
          (p.status === "contested" ||
            p.status === "overrun" ||
            p.status === "influence") &&
          p.owner &&
          p.runnerUp &&
          p.challengerShare >= 12,
      )
      .map((p) => {
        const targetPos = getProvinceCenterById(p.id);
        const fromPos = getProvinceCenterById(
          p.invaderFromId ?? p.runnerUp?.fromTerritoryId ?? p.owner?.fromTerritoryId,
        );
        let x1 = 0;
        let y1 = 0;
        let x2 = 1;
        let y2 = 1;
        if (targetPos && fromPos) {
          const dx = targetPos.x - fromPos.x;
          const dy = targetPos.y - fromPos.y;
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          x1 = 0.5 - ux * 0.5;
          y1 = 0.5 - uy * 0.5;
          x2 = 0.5 + ux * 0.5;
          y2 = 0.5 + uy * 0.5;
        }
        const invaderColor =
          p.status === "overrun" ? p.owner!.colorHex : p.runnerUp!.colorHex;
        const defenderColor =
          p.status === "overrun" ? p.runnerUp!.colorHex : p.owner!.colorHex;
        const invaderStop = Math.max(
          22,
          Math.min(
            78,
            p.status === "overrun" ? p.dominantShare : p.challengerShare,
          ),
        );
        return {
          id: p.id,
          gradId: `${svgUid}-bleed-${p.id}`,
          x1,
          y1,
          x2,
          y2,
          invaderColor,
          blendedColor: p.blendedColorHex,
          defenderColor,
          invaderStop,
        };
      });
  }, [liveSnapshot.provinces, svgUid]);

  const gradIdByProv = useMemo(() => {
    const m = new Map<string, string>();
    for (const g of contestedGradients) m.set(g.id, g.gradId);
    return m;
  }, [contestedGradients]);

  // Tap-to-reveal connection lines: ONLY shown for the currently selected province or global outpost
  const selectedConnectionArcs = useMemo(() => {
    if (!selectedNode) return [];

    // 1. Selected Global Outpost -> curved flight arc to Thailand (Bangkok)
    if (selectedNode.kind === "outpost") {
      const outpost = GLOBAL_OUTPOSTS.find((o) => o.id === selectedNode.id);
      if (!outpost) return [];
      const midX = (outpost.anchorX + bkkCenter.x) / 2;
      const midY = Math.min(outpost.anchorY, bkkCenter.y) - 36;
      return [
        {
          key: `outpost-${outpost.id}`,
          d: `M ${outpost.anchorX} ${outpost.anchorY} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${bkkCenter.x.toFixed(1)} ${bkkCenter.y.toFixed(1)}`,
          color: selectedNode.owner?.colorHex ?? "#8C5A00",
          from: { x: outpost.anchorX, y: outpost.anchorY },
          to: bkkCenter,
        },
      ];
    }

    // 2. Selected Province receiving wave/invasion -> show line from source stronghold to selected province
    const incomingSourceId =
      selectedNode.invaderFromId ?? selectedNode.influencedFromId;
    if (incomingSourceId && incomingSourceId !== selectedNode.id) {
      const from = getProvinceCenterById(incomingSourceId);
      const to = getProvinceCenterById(selectedNode.id);
      if (from && to) {
        const mx = (from.x + to.x) / 2;
        const my = (from.y + to.y) / 2 - 20;
        const color =
          selectedNode.status === "contested" && selectedNode.runnerUp
            ? selectedNode.runnerUp.colorHex
            : selectedNode.owner?.colorHex ?? "#FBBC04";
        return [
          {
            key: `in-${incomingSourceId}-${selectedNode.id}`,
            d: `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`,
            color,
            from,
            to,
          },
        ];
      }
    }

    // 3. Selected Stronghold province -> show clean outgoing reach lines to its closest conquered/contested provinces
    if (selectedNode.owner && selectedNode.status === "home") {
      const origin = getProvinceCenterById(selectedNode.id);
      if (!origin) return [];
      const myAbbr = selectedNode.owner.abbrEn;
      const myColor = selectedNode.owner.colorHex;
      return liveSnapshot.provinces
        .filter(
          (p) =>
            p.id !== selectedNode.id &&
            p.owner?.abbrEn === myAbbr &&
            (p.invaderFromId === selectedNode.id ||
              p.influencedFromId === selectedNode.id),
        )
        .sort(
          (a, b) =>
            (b.owner?.effectivePressure ?? 0) - (a.owner?.effectivePressure ?? 0),
        )
        .slice(0, 6)
        .map((target) => {
          const to = getProvinceCenterById(target.id);
          if (!to) return null;
          const mx = (origin.x + to.x) / 2;
          const my = (origin.y + to.y) / 2 - 14;
          return {
            key: `out-${selectedNode.id}-${target.id}`,
            d: `M ${origin.x.toFixed(1)} ${origin.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`,
            color: myColor,
            from: origin,
            to,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
    }

    return [];
  }, [bkkCenter, liveSnapshot.provinces, selectedNode]);

  const visibleContributors = useMemo(() => {
    if (!selectedNode) return [];
    return showAllContributors
      ? selectedNode.topContributors
      : selectedNode.topContributors.slice(0, 10);
  }, [selectedNode, showAllContributors]);

  const hiddenContributorsCount = selectedNode
    ? Math.max(0, selectedNode.topContributors.length - 10)
    : 0;

  return (
    <section
      aria-label={
        isTh
          ? "แผนที่ยึดครอง 77 จังหวัดและ 6 ฐานทัพต่างแดน"
          : "77-Province Thailand & 6 Global Outpost Live Territory Map"
      }
      className="flex min-w-0 flex-col gap-3 rounded-[26px] border border-outline-variant/55 bg-surface-container-lowest p-3.5 text-on-surface sm:p-5"
    >
      {/* Minimal 1-line Header ONLY when embedded */}
      {!compactHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="thai-safe inline-flex items-center gap-2 text-base font-bold tracking-tight text-on-surface sm:text-lg">
            <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              {isTh
                ? "แผนที่ยึดครอง 77 จังหวัด & 6 ฐานทัพต่างแดน"
                : "Live 77-Province & 6 Global Outpost Map"}
            </span>
          </h2>
          <span className="font-mono tabular-nums rounded-full bg-surface-container px-3 py-1 text-xs font-semibold text-on-surface-variant">
            {isTh
              ? `ปักธง ${liveSnapshot.claimedProvincesCount}/77 จว.`
              : `${liveSnapshot.claimedProvincesCount}/77 claimed`}
          </span>
        </div>
      ) : null}

      {/* Main Split: Left 7-col Clean Organic SVG Map | Right 5-col Inspector & Actions */}
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* Left: Calm, Uncluttered 77-Province Thailand Map + 6 Clean Global Outposts */}
        <div className="relative min-w-0 overflow-hidden rounded-[22px] border border-outline-variant/45 bg-surface-container-low p-2 sm:p-3 lg:col-span-7">
          <svg
            viewBox="0 0 600 585"
            className="mx-auto block h-auto w-full max-h-[560px] select-none"
            role="img"
            aria-label={
              isTh
                ? "แผนที่ประเทศไทย 77 จังหวัดและ 6 ฐานทัพต่างแดน"
                : "Interactive map of 77 Thai provinces and 6 global outposts"
            }
          >
            <defs>
              {/* Dual-tone directional ink-bleed gradients whenever 2+ campuses meet */}
              {contestedGradients.map((g) => (
                <linearGradient
                  key={g.gradId}
                  id={g.gradId}
                  x1={g.x1}
                  y1={g.y1}
                  x2={g.x2}
                  y2={g.y2}
                >
                  <stop offset="0%" stopColor={g.invaderColor} />
                  <stop
                    offset={`${g.invaderStop}%`}
                    stopColor={g.blendedColor}
                  />
                  <stop offset="100%" stopColor={g.defenderColor} />
                </linearGradient>
              ))}
            </defs>

            {/* 77 Thai Province Organic Soft-Pebble Tiles */}
            <g>
              {THAILAND_77_PROVINCES.map((prov) => {
                const node = nodeById.get(prov.id);
                const { x, y } = getHexCenter(prov.col, prov.row);
                const isSelected = selectedId === prov.id;
                const isMyHome = myTerritoryId === prov.id;

                const bleedGradId = gradIdByProv.get(prov.id);
                let fill = "var(--md-sys-color-surface-container-high)";
                let fillOpacity = 0.86;
                let stroke = "var(--md-sys-color-surface-container-low)";
                let strokeWidth = 1.65;
                let isDarkTile = false;

                if (
                  (node?.status === "contested" || node?.status === "overrun") &&
                  node.owner
                ) {
                  fill = bleedGradId
                    ? `url(#${bleedGradId})`
                    : node.blendedColorHex;
                  fillOpacity = 0.88;
                  stroke = "var(--md-sys-color-surface-container-low)";
                  strokeWidth = 1.65;
                  isDarkTile = true;
                } else if (node?.status === "home" && node.owner) {
                  fill = node.owner.colorHex;
                  fillOpacity = 0.87;
                  stroke = "var(--md-sys-color-surface-container-low)";
                  strokeWidth = 1.65;
                  isDarkTile = true;
                } else if (node?.status === "influence" && node.owner) {
                  fill = bleedGradId
                    ? `url(#${bleedGradId})`
                    : node.blendedColorHex || node.owner.colorHex;
                  const wavePressure = node.owner.effectivePressure ?? 20;
                  // Richer soft-pastel conquest paint so eaten provinces visibly belong to the dominant campus
                  fillOpacity = Math.min(
                    0.76,
                    Math.max(0.46, 0.42 + wavePressure / 240),
                  );
                  stroke = "var(--md-sys-color-surface-container-low)";
                  strokeWidth = 1.65;
                  isDarkTile = true;
                }

                if (isSelected) {
                  stroke = "#FBBC04";
                  strokeWidth = 2.8;
                } else if (isMyHome) {
                  stroke = "#FBBC04";
                  strokeWidth = 2.1;
                }

                // Any province reached/dominated by a campus shows that conquering campus's abbreviation!
                const showOwnerAbbr = Boolean(node?.owner);
                const tileText = showOwnerAbbr
                  ? node!.owner!.abbrEn.slice(0, 5)
                  : prov.shortTh;

                return (
                  <g
                    key={prov.id}
                    role="button"
                    tabIndex={0}
                    data-selected={isSelected ? "true" : undefined}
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
                    className="gsa-map-tile cursor-pointer outline-none"
                  >
                    <path
                      d={getRoundedHexPath(x, y)}
                      fill={fill}
                      fillOpacity={fillOpacity}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeLinejoin="round"
                    />
                    <text
                      x={x}
                      y={y + 3.4}
                      textAnchor="middle"
                      fontSize={showOwnerAbbr ? "7.4" : "8.2"}
                      fontWeight={showOwnerAbbr ? "700" : "600"}
                      fill={
                        isDarkTile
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

            {/* Tap-to-Reveal Connection Arcs (ONLY shown when a tile/outpost is clicked) */}
            {selectedConnectionArcs.length > 0 ? (
              <g pointerEvents="none">
                {selectedConnectionArcs.map((arc) => (
                  <g key={arc.key}>
                    <path
                      d={arc.d}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      opacity="0.82"
                      className="gsa-map-flow-arc"
                    />
                  </g>
                ))}
              </g>
            ) : null}

            {/* Pour Power Wave Effect: Expanding Shockwave OR Elastic Bounce-Back */}
            {waveFx ? (
              <g key={waveFx.key} pointerEvents="none">
                {waveFx.kind === "expand" ? (
                  <>
                    <circle
                      cx={waveFx.originX}
                      cy={waveFx.originY}
                      r="26"
                      fill={waveFx.color}
                      fillOpacity="0.28"
                      stroke="#FBBC04"
                      strokeWidth="3"
                      className="gsa-map-wave-expand"
                    />
                    <circle
                      cx={waveFx.originX}
                      cy={waveFx.originY}
                      r="16"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="2.2"
                      className="gsa-map-wave-expand"
                    />
                  </>
                ) : (
                  <g
                    className="gsa-map-wave-bounce"
                    style={
                      {
                        "--push-dx": `${waveFx.pushDx.toFixed(1)}px`,
                        "--push-dy": `${waveFx.pushDy.toFixed(1)}px`,
                      } as CSSProperties
                    }
                  >
                    <circle
                      cx={waveFx.originX}
                      cy={waveFx.originY}
                      r="20"
                      fill={waveFx.color}
                      fillOpacity="0.4"
                      stroke="#FBBC04"
                      strokeWidth="2.6"
                    />
                  </g>
                )}
              </g>
            ) : null}

            {/* 6 Clean Global Outpost Satellite Pills (Zero crisscrossing dashed lines) */}
            <g>
              {GLOBAL_OUTPOSTS.map((outpost) => {
                const node = nodeById.get(outpost.id);
                const isSelected = selectedId === outpost.id;
                const isMyHome = myTerritoryId === outpost.id;
                const isClaimed =
                  Boolean(node?.owner) &&
                  (node?.status === "home" || node?.status === "contested");
                const boxW = 92;
                const boxH = 38;
                const bx = outpost.anchorX - boxW / 2;
                const by = outpost.anchorY - boxH / 2;
                const accent =
                  node?.blendedColorHex || node?.owner?.colorHex || "#8C5A00";

                return (
                  <g
                    key={outpost.id}
                    role="button"
                    tabIndex={0}
                    data-selected={isSelected ? "true" : undefined}
                    aria-label={`${outpost.nameTh} (${outpost.nameEn})`}
                    onClick={() => setSelectedId(outpost.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(outpost.id);
                      }
                    }}
                    className="gsa-map-tile cursor-pointer outline-none"
                  >
                    <rect
                      x={bx}
                      y={by}
                      width={boxW}
                      height={boxH}
                      rx="14"
                      fill={
                        isClaimed
                          ? accent
                          : "var(--md-sys-color-surface-container-lowest)"
                      }
                      fillOpacity={isClaimed ? 0.87 : 0.96}
                      stroke={
                        isSelected
                          ? "#FBBC04"
                          : isMyHome
                            ? "var(--md-sys-color-primary)"
                            : isClaimed
                              ? "var(--md-sys-color-surface-container-low)"
                              : "var(--md-sys-color-outline-variant)"
                      }
                      strokeWidth={isSelected ? 2.4 : 1.2}
                    />
                    <text
                      x={outpost.anchorX}
                      y={outpost.anchorY - 3}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="700"
                      fill={
                        isClaimed
                          ? "#FFFFFF"
                          : "var(--md-sys-color-on-surface)"
                      }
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

          {/* Clean Compact Legend */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/40 px-2 pt-2 text-[11px] text-on-surface-variant">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#188038]/85" />
                <span className="thai-safe">
                  {isTh ? "เจ้าเมือง" : "Stronghold"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full opacity-85"
                  style={{
                    background:
                      "linear-gradient(135deg, #D9531E 0%, #7C3AED 100%)",
                  }}
                />
                <span className="thai-safe">
                  {isTh ? "ผสมสีชิงพื้นที่" : "Contested"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary/40" />
                <span className="thai-safe">
                  {isTh ? "คลื่นสีแผ่ถึง" : "Wave"}
                </span>
              </span>
            </div>
            <span className="thai-safe text-[11px] text-on-surface-variant">
              {isTh ? "แตะจังหวัดเพื่อดูรายละเอียด" : "Tap any province"}
            </span>
          </div>
        </div>

        {/* Right: Live Province Inspector + Pour Power + Invasion Alert */}
        {selectedNode ? (
          <div className="flex min-w-0 flex-col justify-between gap-3.5 rounded-[22px] border border-outline-variant/50 bg-surface-container p-4 sm:p-5 lg:col-span-5">
            <div className="flex min-w-0 flex-col gap-3.5">
              {/* Compact Personal Invasion Alert inside Inspector (doesn't push map down!) */}
              {myHomeThreat ? (
                <div
                  role="alert"
                  className={`flex flex-col gap-2 rounded-[18px] border p-3 text-xs ${
                    myHomeThreat.severity === "overrun"
                      ? "border-error/40 bg-error-container/75 text-on-error-container"
                      : "border-primary/40 bg-primary-container/75 text-on-primary-container"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="thai-safe font-bold leading-snug">
                        {myHomeThreat.severity === "overrun"
                          ? isTh
                            ? `${myHomeThreat.invaderTh} ยึดสีจังหวัด${myHomeThreat.provinceNameTh}ไปแล้ว ${myHomeThreat.invaderShare}%!`
                            : `${myHomeThreat.invaderAbbr} overtook ${myHomeThreat.provinceNameEn} (${myHomeThreat.invaderShare}%)!`
                          : isTh
                            ? `${myHomeThreat.invaderTh} กำลังกลืนสีจังหวัด${myHomeThreat.provinceNameTh} ${myHomeThreat.invaderShare}%`
                            : `${myHomeThreat.invaderAbbr} is bleeding into ${myHomeThreat.provinceNameEn} (${myHomeThreat.invaderShare}%)`}
                      </p>
                      <p className="thai-safe mt-0.5 text-[11px] opacity-90">
                        {isTh
                          ? `ต้องการอีก ~${myHomeThreat.gapToReclaim.toLocaleString()} แต้มเพื่อทวงคืน`
                          : `Need ~${myHomeThreat.gapToReclaim.toLocaleString()} pts to reclaim`}
                      </p>
                    </div>
                  </div>
                  {selectedId !== myHomeThreat.provinceId ? (
                    <button
                      type="button"
                      onClick={() => setSelectedId(myHomeThreat.provinceId)}
                      className="thai-safe self-start rounded-full bg-surface-container-lowest/90 px-3 py-1 text-[11px] font-bold text-on-surface"
                    >
                      {isTh ? "ไปดูจังหวัดฉัน" : "Inspect my province"}
                    </button>
                  ) : null}
                </div>
              ) : null}

              {/* Place Title + Status Badge */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-on-surface-variant">
                    {selectedNode.kind === "outpost" ? (
                      <Globe2
                        className="h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
                    ) : (
                      <MapPin
                        className="h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
                    )}
                    <span className="thai-safe truncate">
                      {isTh
                        ? THAILAND_REGION_LABELS[
                            selectedNode.region as ThailandRegion
                          ]?.th ?? selectedNode.region
                        : THAILAND_REGION_LABELS[
                            selectedNode.region as ThailandRegion
                          ]?.en ?? selectedNode.region}
                    </span>
                  </div>
                  <h3 className="thai-safe mt-0.5 truncate text-xl font-bold text-on-surface">
                    {isTh ? selectedNode.nameTh : selectedNode.nameEn}
                  </h3>
                </div>

                <span
                  className={`thai-safe shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    selectedNode.status === "overrun"
                      ? "bg-error-container text-on-error-container"
                      : selectedNode.status === "contested"
                        ? "bg-primary-container text-on-primary-container"
                        : selectedNode.status === "home"
                          ? "bg-secondary-container text-on-secondary-container"
                          : selectedNode.status === "influence"
                            ? "bg-primary-container/75 text-on-primary-container"
                            : "bg-surface-container-high text-on-surface-variant"
                  }`}
                >
                  {selectedNode.status === "overrun"
                    ? isTh
                      ? "ถูกยึดครอง"
                      : "Overrun"
                    : selectedNode.status === "contested"
                      ? isTh
                        ? "กำลังชิงสี"
                        : "Contested"
                      : selectedNode.status === "home"
                        ? isTh
                          ? "มีเจ้าเมือง"
                          : "Claimed"
                        : selectedNode.status === "influence"
                          ? isTh
                            ? "คลื่นสีแผ่ถึง"
                            : "Wave"
                          : isTh
                            ? "พื้นที่ว่าง"
                            : "Open"}
                </span>
              </div>

              {/* Compact Buzz-Tree-Style Pour Power Control (Signed-in Users) */}
              {!isPublicVisitor && myUniversity && myHomeNode ? (
                <div className="flex flex-col gap-2 rounded-[18px] border border-primary/25 bg-surface-container-lowest p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="thai-safe inline-flex items-center gap-1 text-[11px] font-bold text-primary">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {isTh
                          ? `เติมพลังจังหวัด${myHomeNode.nameTh}`
                          : `Pour into ${myHomeNode.nameEn}`}
                      </span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-on-surface-variant">
                      {isTh
                        ? `เติมแล้ว ${myPoured.toLocaleString()}`
                        : `Poured ${myPoured.toLocaleString()}`}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isPouring}
                    onClick={() => void handlePourPower()}
                    className={`m3e-morph-pill thai-safe inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold disabled:opacity-55 ${
                      pendingPower > 0
                        ? "buzz-btn-honey shadow-xs"
                        : "border border-outline-variant bg-surface-container text-on-surface hover:bg-surface-container-high"
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                    <span className="truncate">
                      {isPouring
                        ? isTh
                          ? "กำลังส่งคลื่นสี..."
                          : "Pouring wave..."
                        : pendingPower > 0
                          ? isTh
                            ? `เติมพลังขยายสี (+${pendingPower.toLocaleString()} แต้ม)`
                            : `Pour Power (+${pendingPower.toLocaleString()} pts)`
                          : nextExpansionTarget
                            ? isTh
                              ? `ลองดันคลื่นสี (ขาดอีก ${nextExpansionTarget.pointsNeeded.toLocaleString()} แต้มกิน${nextExpansionTarget.targetNameTh})`
                              : `Test Push (${nextExpansionTarget.pointsNeeded.toLocaleString()} pts to ${nextExpansionTarget.targetNameEn})`
                            : isTh
                              ? "ลองดันคลื่นสีจังหวัด"
                              : "Test Wave Push"}
                    </span>
                  </button>

                  {pourFeedback ? (
                    <div
                      className={`rounded-2xl p-2.5 text-[11px] leading-relaxed ${
                        pourFeedback.kind === "expanded"
                          ? "bg-secondary-container text-on-secondary-container"
                          : "bg-surface-container text-on-surface"
                      }`}
                    >
                      {pourFeedback.kind === "expanded" ? (
                        <p className="thai-safe font-bold">
                          {isTh
                            ? `สำเร็จ! เติม +${pourFeedback.added.toLocaleString()} แต้ม กินจังหวัด ${pourFeedback.gainedProvinces.join(", ")} แล้ว!`
                            : `Expanded! +${pourFeedback.added.toLocaleString()} pts captured ${pourFeedback.gainedProvinces.join(", ")}!`}
                        </p>
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          <p className="thai-safe font-semibold">
                            {pourFeedback.nextTarget
                              ? isTh
                                ? `คลื่นสีเด้งกลับ! อีกนิดเดียวขาดอีก ${pourFeedback.nextTarget.pointsNeeded.toLocaleString()} แต้มจะกินจังหวัด${pourFeedback.nextTarget.targetNameTh} ตามเพื่อนมาช่วยกันเลย!`
                                : `Wave bounced back! Need ${pourFeedback.nextTarget.pointsNeeded.toLocaleString()} more pts to capture ${pourFeedback.nextTarget.targetNameEn}!`
                              : isTh
                                ? "เติมพลังแล้ว! ไปป้อน Buzz เพิ่มเพื่อขยายคลื่นสีต่อ"
                                : "Poured! Earn more Buzz to expand further."}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const target = pourFeedback.nextTarget;
                                const origin =
                                  typeof window !== "undefined"
                                    ? window.location.origin
                                    : "https://gsa-buzz-thailand.vercel.app";
                                const url = `${origin}/map?province=${encodeURIComponent(
                                  target?.targetProvinceId ??
                                    myTerritoryId ??
                                    "TH-10",
                                )}${
                                  myCampusEntry?.abbrEn
                                    ? `&uni=${encodeURIComponent(myCampusEntry.abbrEn)}`
                                    : ""
                                }`;
                                const msg = target
                                  ? isTh
                                    ? `อีกนิดเดียว! ${myCampusEntry?.abbrTh ?? myUniversity} ขาดอีก ${target.pointsNeeded.toLocaleString()} แต้มจะขยายสีกินจังหวัด${target.targetNameTh} แล้ว! มาช่วยกันปั๊มใจคนละคลิป (ไม่ต้องเป็น GSA ก็ช่วยได้):\n${url}`
                                    : `So close! ${myCampusEntry?.abbrEn ?? myUniversity} needs ${target.pointsNeeded.toLocaleString()} more pts to capture ${target.targetNameEn}!\n${url}`
                                  : rallyShareMessage;
                                void handleCopyRallyLink(msg);
                              }}
                              className="thai-safe inline-flex cursor-pointer items-center gap-1 rounded-full bg-surface-container-lowest px-2.5 py-1 text-[11px] font-bold text-on-surface"
                            >
                              <Copy className="h-3 w-3" aria-hidden="true" />
                              <span>{isTh ? "ชวนเพื่อนช่วยกิน" : "Rally Friends"}</span>
                            </button>
                            <Link
                              href="/hub"
                              className="thai-safe inline-flex items-center gap-1 rounded-full bg-primary-container px-2.5 py-1 text-[11px] font-bold text-on-primary-container"
                            >
                              <Zap className="h-3 w-3" aria-hidden="true" />
                              <span>{isTh ? "ป้อน Buzz เพิ่ม" : "Earn Buzz"}</span>
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Ruling Campus + Tug-of-War 2-Color Bar */}
              {selectedNode.owner ? (
                <div
                  className="rounded-[18px] border bg-surface-container-lowest p-3.5"
                  style={{
                    borderColor: `${selectedNode.blendedColorHex || selectedNode.owner.colorHex}45`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="thai-safe text-[11px] font-medium text-on-surface-variant">
                      {selectedNode.status === "overrun"
                        ? isTh
                          ? "ผู้บุกที่กำลังกลืนสีจังหวัดนี้"
                          : "Invading campus leading"
                        : selectedNode.status === "influence"
                          ? isTh
                            ? "คลื่นสีจากต่างจังหวัด"
                            : "Neighboring color wave"
                          : isTh
                            ? "เจ้าเมืองปัจจุบัน"
                            : "Ruling campus"}
                    </span>
                    <span
                      className="font-mono rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                      style={{ backgroundColor: selectedNode.owner.colorHex }}
                    >
                      {selectedNode.owner.abbrEn}
                    </span>
                  </div>

                  <p className="thai-safe mt-1 text-sm font-bold text-on-surface sm:text-base">
                    {selectedNode.owner.university}
                  </p>

                  {/* Tug-of-War 2-Color Split Bar */}
                  {selectedNode.runnerUp ? (
                    <div className="mt-2.5 flex flex-col gap-1.5 rounded-2xl bg-surface-container-low p-2.5">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span
                          className="inline-flex items-center gap-1"
                          style={{ color: selectedNode.owner.colorHex }}
                        >
                          <span>{selectedNode.owner.abbrEn}</span>
                          <span className="font-mono tabular-nums">
                            {selectedNode.dominantShare}%
                          </span>
                        </span>
                        <span className="thai-safe text-[10px] font-semibold text-on-surface-variant">
                          {isTh
                            ? `ห่าง ${selectedNode.gapToFlip.toLocaleString()} แต้ม`
                            : `${selectedNode.gapToFlip.toLocaleString()} pts gap`}
                        </span>
                        <span
                          className="inline-flex items-center gap-1"
                          style={{ color: selectedNode.runnerUp.colorHex }}
                        >
                          <span className="font-mono tabular-nums">
                            {selectedNode.challengerShare}%
                          </span>
                          <span>{selectedNode.runnerUp.abbrEn}</span>
                        </span>
                      </div>
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${Math.max(8, selectedNode.dominantShare)}%`,
                            background: `linear-gradient(90deg, ${selectedNode.owner.colorHex} 0%, ${selectedNode.blendedColorHex} 100%)`,
                          }}
                        />
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${Math.max(8, 100 - selectedNode.dominantShare)}%`,
                            background: `linear-gradient(90deg, ${selectedNode.blendedColorHex} 0%, ${selectedNode.runnerUp.colorHex} 100%)`,
                          }}
                        />
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-outline-variant/40 pt-2.5">
                    <div>
                      <p className="font-mono tabular-nums text-base font-bold text-primary">
                        {selectedNode.owner.totalPower.toLocaleString()}
                      </p>
                      <p className="thai-safe text-[11px] text-on-surface-variant">
                        {isTh ? "พลังพื้นที่" : "Power"}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono tabular-nums text-base font-bold text-on-surface">
                        {selectedNode.owner.gsaCount}
                      </p>
                      <p className="thai-safe text-[11px] text-on-surface-variant">
                        {isTh ? "GSA" : "GSAs"}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono tabular-nums text-base font-bold text-secondary">
                        {selectedNode.owner.supporterCount}
                      </p>
                      <p className="thai-safe text-[11px] text-on-surface-variant">
                        {isTh ? "กองเชียร์" : "Fans"}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-[18px] border border-dashed border-outline-variant bg-surface-container-lowest p-3.5">
                  <p className="thai-safe text-sm font-bold text-on-surface">
                    {isTh
                      ? `${selectedNode.nameTh} ยังไม่มีสถาบันใดปักธง!`
                      : `${selectedNode.nameEn} is wide open!`}
                  </p>
                  <p className="thai-safe mt-1 text-xs leading-relaxed text-on-surface-variant">
                    {isTh
                      ? "ใครเรียนอยู่ในจังหวัดนี้ (ทั้ง GSA และกองเชียร์) ปั๊มใจช่วยคลิปแค่ 1 คลิป ปักธงเป็นเจ้าเมืองคนแรกได้ทันที!"
                      : "Any GSA or Campus Supporter from here can Buzz 1 clip to claim it first."}
                  </p>
                </div>
              )}

              {/* Contenders in this Province/Outpost */}
              {selectedNode.contenders.length > 1 ? (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs text-on-surface-variant">
                    <span className="thai-safe font-semibold text-on-surface">
                      {isTh ? "อันดับพลังในจังหวัดนี้" : "Forces here"}
                    </span>
                    <span className="thai-safe text-[11px]">
                      {isTh ? "เจ้าบ้าน +25%" : "+25% home"}
                    </span>
                  </div>
                  <ul className="flex flex-col gap-1.5" role="list">
                    {selectedNode.contenders.slice(0, 3).map((c, idx) => (
                      <li
                        key={`${c.abbrEn}-${c.isInvader ? "inv" : "home"}`}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-outline-variant/40 bg-surface-container-lowest px-3 py-2 text-xs"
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
                          {c.isInvader ? (
                            <span className="thai-safe shrink-0 rounded-full bg-error-container/65 px-1.5 py-0.5 text-[10px] font-semibold text-on-error-container">
                              {isTh
                                ? `บุก ${c.hopDistance ?? 1} จว.`
                                : `${c.hopDistance ?? 1}-hop`}
                            </span>
                          ) : null}
                        </div>
                        <span className="font-mono tabular-nums shrink-0 font-bold text-on-surface">
                          {(c.effectivePressure ?? c.totalPower).toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : selectedNode.status === "influence" ? (
                <div className="flex items-center gap-2 rounded-2xl bg-primary-container/60 px-3 py-2 text-xs text-on-primary-container">
                  <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="thai-safe font-medium">
                    {isTh
                      ? "ชาวพื้นที่นี้ได้โบนัสเจ้าบ้าน +25% ช่วยปั๊มใจเพื่อทวงคืนจังหวัดได้เลย!"
                      : "Local campuses get +25% home defense — Buzz to reclaim!"}
                  </span>
                </div>
              ) : null}

              {/* Top 10 Province Contributors + Expandable Full List */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="thai-safe inline-flex items-center gap-1.5 text-xs font-bold text-on-surface">
                    <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>
                      {isTh
                        ? `Top ${Math.min(10, Math.max(1, selectedNode.topContributors.length))} ผู้ช่วยจังหวัดนี้`
                        : `Top ${Math.min(10, Math.max(1, selectedNode.topContributors.length))} Province Heroes`}
                    </span>
                  </span>
                  {selectedNode.totalContributorsCount > 0 ? (
                    <span className="font-mono tabular-nums text-[11px] font-medium text-on-surface-variant">
                      {isTh
                        ? `${selectedNode.totalContributorsCount} คน`
                        : `${selectedNode.totalContributorsCount} total`}
                    </span>
                  ) : null}
                </div>

                {visibleContributors.length === 0 ? (
                  <p className="thai-safe rounded-2xl bg-surface-container-lowest px-3 py-2.5 text-xs text-on-surface-variant">
                    {isTh
                      ? "ยังไม่มีสมาชิกในจังหวัดนี้ — เป็นคนแรกที่ปักธงและขึ้นอันดับ #1 ได้เลย!"
                      : "No local contributors yet — be the first #1 hero here!"}
                  </p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <ul
                      className="flex max-h-56 flex-col gap-1.5 overflow-y-auto pr-0.5"
                      role="list"
                    >
                      {visibleContributors.map((person, idx) => (
                        <li
                          key={person.uid}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-outline-variant/40 bg-surface-container-lowest px-2.5 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`font-mono tabular-nums flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                                idx === 0
                                  ? "bg-primary text-on-primary"
                                  : idx < 3
                                    ? "bg-primary-container text-on-primary-container"
                                    : "bg-surface-container text-on-surface-variant"
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <UserAvatar
                              src={person.avatarUrl}
                              name={person.nickname}
                              size="xs"
                              frame={sanitizeAvatarFrameId(person.avatarFrame)}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1">
                                <span className="thai-safe truncate font-semibold text-on-surface">
                                  {person.nickname}
                                </span>
                                <span
                                  className={`thai-safe shrink-0 rounded-full px-1.5 text-[9.5px] font-bold ${
                                    person.isSupporter
                                      ? "bg-secondary-container text-on-secondary-container"
                                      : "bg-primary-container text-on-primary-container"
                                  }`}
                                >
                                  {person.isSupporter
                                    ? isTh
                                      ? "กองเชียร์"
                                      : "Fan"
                                    : "GSA"}
                                </span>
                              </div>
                              <p className="font-mono truncate text-[10.5px] text-on-surface-variant">
                                {person.abbrEn}
                              </p>
                            </div>
                          </div>

                          <span className="font-mono tabular-nums shrink-0 font-bold text-primary">
                            {(person.points + person.pouredPower).toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {hiddenContributorsCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowAllContributors((prev) => !prev)}
                        className="m3e-morph-pill thai-safe inline-flex min-h-9 w-full cursor-pointer items-center justify-center gap-1 rounded-full border border-outline-variant/60 bg-surface-container-lowest px-3 text-xs font-semibold text-on-surface hover:bg-surface-container-high"
                      >
                        {showAllContributors ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {isTh ? "ย่อเหลือ Top 10" : "Show Top 10"}
                            </span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {isTh
                                ? `ดูคนอื่นๆ อีก ${hiddenContributorsCount} คน`
                                : `View ${hiddenContributorsCount} more`}
                            </span>
                          </>
                        )}
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            {/* Hidden rally text for copy */}
            <pre id={copySourceId} className="sr-only" aria-hidden="true">
              {rallyShareMessage}
            </pre>

            {/* M3 Expressive Action Buttons (zero horizontal overflow) */}
            <div className="flex min-w-0 flex-col gap-2 pt-1">
              {isPublicVisitor && onPublicRallyJoin ? (
                <button
                  type="button"
                  onClick={() =>
                    onPublicRallyJoin(selectedNode.owner?.abbrEn ?? undefined)
                  }
                  className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-xs font-bold shadow-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Zap className="h-4 w-4 shrink-0 stroke-[2.2]" aria-hidden="true" />
                  <span className="truncate">
                    {selectedNode.owner
                      ? isTh
                        ? `ช่วยปั๊มใจให้ ${selectedNode.owner.abbrTh}`
                        : `Rally for ${selectedNode.owner.abbrEn}`
                      : isTh
                        ? `ปักธงครอง${selectedNode.nameTh}`
                        : `Claim ${selectedNode.nameEn}`}
                  </span>
                </button>
              ) : (
                <Link
                  href="/hub"
                  className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-xs font-bold shadow-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Zap className="h-4 w-4 shrink-0 stroke-[2.2]" aria-hidden="true" />
                  <span className="truncate">
                    {isTh
                      ? "ไปปั๊มใจช่วยคลิปเพื่อดันจังหวัดนี้"
                      : "Buzz clips to boost this territory"}
                  </span>
                </Link>
              )}

              <div className="grid min-w-0 grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyRallyLink()}
                  className="m3e-morph-pill thai-safe inline-flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-2.5 text-xs font-semibold text-on-surface hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {copiedFlag ? (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-secondary"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">
                    {copiedFlag
                      ? isTh
                        ? "คัดลอกแล้ว"
                        : "Copied"
                      : isTh
                        ? "แชร์ลิงก์"
                        : "Share link"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleDownloadPoster()}
                  className="m3e-morph-pill thai-safe inline-flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-2.5 text-xs font-semibold text-on-surface hover:bg-surface-container-high disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {isExporting
                      ? isTh
                        ? "กำลังสร้าง..."
                        : "Saving..."
                      : isTh
                        ? "เซฟ Story"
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
                  className="thai-safe inline-flex min-h-8 items-center justify-center gap-1 text-xs font-medium text-on-surface-variant hover:text-primary"
                >
                  <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {isTh
                      ? "เปิดหน้าแผนที่สาธารณะ"
                      : "Open public map link"}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
