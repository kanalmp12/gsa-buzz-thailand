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
  Swords,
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
 * Generates an organic, soft-cornered hexagon pebble path using quadratic curves
 * so every province feels fluid and tactile rather than stiff and polygonal.
 */
function getRoundedHexPath(
  cx: number,
  cy: number,
  radius = HEX_R - 1.15,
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
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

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
      .filter((n) => n.status === "home" || n.status === "contested" || n.status === "overrun")
      .sort((a, b) => b.totalPower - a.totalPower)[0];
    return strongest?.id ?? "TH-10";
  }, [initialSelectedId, liveSnapshot, myTerritoryId, nodeById]);

  const [selectedId, setSelectedId] = useState<string>(defaultSelectedId);
  const [regionFilter, setRegionFilter] = useState<RegionFilter>("all");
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
    if (myHomeNode.status === "overrun" && myHomeNode.owner && myHomeNode.owner.abbrEn !== myAbbr) {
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

    // If user has 0 pending power, let them test-push to see the elastic bounce-back + exact target CTA!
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
            (isTh ? "เติมพลังจังหวัดไม่สำเร็จ" : "Unable to pour territory power"),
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
    if (selectedNode.status === "overrun" && selectedNode.owner && selectedNode.homeOwner) {
      if (!isTh) {
        return `🚨 ALERT! ${selectedNode.owner.abbrEn} just overtook ${placeName} (${selectedNode.dominantShare}%) from ${selectedNode.homeOwner.abbrEn}! Join as a Campus Supporter (no GSA ID needed) to Buzz & reclaim our province:\n${rallyShareUrl}`;
      }
      return `🚨 ด่วนมาก! ${selectedNode.owner.abbrTh} (${selectedNode.owner.abbrEn}) กำลังกลืนสีจังหวัด${placeName} ไปแล้ว ${selectedNode.dominantShare}%! ชาว ${selectedNode.homeOwner.abbrTh} และคนจังหวัดนี้เข้ามากดช่วยปั๊มใจทวงคืนจังหวัดด่วน (ไม่ต้องเป็น GSA ก็ช่วยได้):\n${rallyShareUrl}`;
    }
    if (selectedNode.status === "contested" && selectedNode.owner && selectedNode.runnerUp) {
      if (!isTh) {
        return `⚔️ Turf War in ${placeName}! ${selectedNode.owner.abbrEn} (${selectedNode.dominantShare}%) vs ${selectedNode.runnerUp.abbrEn} (${selectedNode.challengerShare}%) — only ${selectedNode.gapToFlip} pts apart! Join as a Campus Supporter (no GSA ID needed):\n${rallyShareUrl}`;
      }
      return `⚔️ เดือดจัด! จังหวัด${placeName} กำลังผสมสีชิงพื้นที่ ${selectedNode.owner.abbrTh} (${selectedNode.dominantShare}%) vs ${selectedNode.runnerUp.abbrTh} (${selectedNode.challengerShare}%) ห่างแค่ ${selectedNode.gapToFlip.toLocaleString()} แต้ม! เข้ามาเป็นกองเชียร์ช่วยปั๊มใจให้มหาลัยเราได้เลย (ไม่ต้องเป็น GSA):\n${rallyShareUrl}`;
    }
    if (selectedNode.owner) {
      if (!isTh) {
        return `${selectedNode.owner.abbrEn} currently leads ${placeName} on the GSA Buzz 77-Province Live Map (${selectedNode.owner.totalPower.toLocaleString()} pts)! Anyone can join as a Campus Supporter (no GSA ID needed) and Buzz clips to push your university:\n${rallyShareUrl}`;
      }
      return `ตอนนี้ ${selectedNode.owner.abbrTh} (${selectedNode.owner.abbrEn}) กำลังครอง${
        selectedNode.kind === "outpost" ? "ฐานทัพ" : "จังหวัด"
      }${placeName} อยู่ (${selectedNode.owner.totalPower.toLocaleString()} แต้ม)! ใครอยู่สถาบันนี้หรืออยากช่วยขยายสีจังหวัด เข้ามาเป็นกองเชียร์ช่วยปั๊มใจได้ทันที (ไม่ต้องเป็น GSA ก็เล่นได้):\n${rallyShareUrl}`;
    }
    if (!isTh) {
      return `${placeName} is still unclaimed on the GSA Buzz 77-Province Live Map! Join as a Campus Supporter (no GSA ID needed) and Buzz 1 clip to claim it first:\n${rallyShareUrl}`;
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
        ownerColorHex: selectedNode.blendedColorHex || selectedNode.owner?.colorHex || "#8C5A00",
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
        liveSnapshot.outposts.find((o) => o.status === "home") ??
        liveSnapshot.outposts[0];
      if (activeOut) setSelectedId(activeOut.id);
    } else if (nextRegion !== "all") {
      const firstInRegion =
        liveSnapshot.provinces.find(
          (p) =>
            p.region === nextRegion &&
            (p.status === "overrun" ||
              p.status === "contested" ||
              p.status === "home"),
        ) ?? liveSnapshot.provinces.find((p) => p.region === nextRegion);
      if (firstInRegion) setSelectedId(firstInRegion.id);
    }
  }

  function handleTabKeyDown(
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) {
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

  // Stronghold aura blooms for top 8 strongest provinces (gives warm organic watercolor depth)
  const strongholdAuras = useMemo(() => {
    return liveSnapshot.provinces
      .filter(
        (p) =>
          p.owner &&
          (p.status === "home" ||
            p.status === "contested" ||
            p.status === "overrun") &&
          p.totalPower > 0,
      )
      .sort((a, b) => b.totalPower - a.totalPower)
      .slice(0, 10)
      .map((p) => {
        const center = getProvinceCenterById(p.id);
        if (!center || !p.owner) return null;
        const radius = Math.min(82, Math.max(36, 30 + Math.sqrt(p.totalPower) * 2.1));
        return {
          id: p.id,
          x: center.x,
          y: center.y,
          r: radius,
          color: p.blendedColorHex || p.owner.colorHex,
          isHot: p.status === "contested" || p.status === "overrun",
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [liveSnapshot.provinces]);

  // Dual-tone directional ink-bleed gradients for contested & overrun provinces
  const contestedGradients = useMemo(() => {
    return liveSnapshot.provinces
      .filter(
        (p) =>
          (p.status === "contested" || p.status === "overrun") &&
          p.owner &&
          p.runnerUp,
      )
      .map((p) => {
        const targetPos = getProvinceCenterById(p.id);
        const fromPos = getProvinceCenterById(p.invaderFromId);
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
          p.status === "overrun"
            ? p.owner!.colorHex
            : p.runnerUp!.colorHex;
        const defenderColor =
          p.status === "overrun"
            ? p.runnerUp!.colorHex
            : p.owner!.colorHex;
        const invaderStop = Math.max(
          22,
          Math.min(78, p.status === "overrun" ? p.dominantShare : p.challengerShare),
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

  // Invasion arc from invading source province -> currently selected province
  const selectedInvasionArc = useMemo(() => {
    if (!selectedNode || selectedNode.kind !== "province") return null;
    const sourceId = selectedNode.invaderFromId ?? selectedNode.influencedFromId;
    if (!sourceId || sourceId === selectedNode.id) return null;
    const from = getProvinceCenterById(sourceId);
    const to = getProvinceCenterById(selectedNode.id);
    if (!from || !to) return null;
    const mx = (from.x + to.x) / 2;
    const my = (from.y + to.y) / 2 - 22;
    const arcColor =
      selectedNode.status === "contested" && selectedNode.runnerUp
        ? selectedNode.runnerUp.colorHex
        : selectedNode.owner?.colorHex ?? "#FBBC04";
    return {
      d: `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`,
      from,
      to,
      color: arcColor,
    };
  }, [selectedNode]);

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
      className="flex flex-col gap-4 rounded-[28px] border border-outline-variant/60 bg-surface-container-lowest p-4 text-on-surface sm:p-6"
    >
      {/* Psychological Urgency Banner when user's own home province is under attack! */}
      {myHomeThreat ? (
        <div
          role="alert"
          className={`flex flex-col gap-3 rounded-[22px] border p-4 sm:flex-row sm:items-center sm:justify-between ${
            myHomeThreat.severity === "overrun"
              ? "border-error/45 bg-error-container/75 text-on-error-container"
              : "border-primary/45 bg-primary-container/80 text-on-primary-container"
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-xs"
              style={{ backgroundColor: myHomeThreat.invaderColor }}
            >
              <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="thai-safe text-sm font-bold leading-snug">
                {myHomeThreat.severity === "overrun"
                  ? isTh
                    ? `ด่วน! ${myHomeThreat.invaderTh} (${myHomeThreat.invaderAbbr}) ยึดสีจังหวัด${myHomeThreat.provinceNameTh}ของคุณไปแล้ว ${myHomeThreat.invaderShare}%!`
                    : `ALERT! ${myHomeThreat.invaderAbbr} overtook your province ${myHomeThreat.provinceNameEn} (${myHomeThreat.invaderShare}%)!`
                  : isTh
                    ? `ระวัง! ${myHomeThreat.invaderTh} (${myHomeThreat.invaderAbbr}) กำลังกลืนสีจังหวัด${myHomeThreat.provinceNameTh}ของคุณไปแล้ว ${myHomeThreat.invaderShare}%`
                    : `Watch out! ${myHomeThreat.invaderAbbr} is bleeding into ${myHomeThreat.provinceNameEn} (${myHomeThreat.invaderShare}%)`}
              </p>
              <p className="thai-safe mt-0.5 text-xs opacity-90">
                {isTh
                  ? `ป้อน Buzz หรือเติมพลังอีกประมาณ ${myHomeThreat.gapToReclaim.toLocaleString()} แต้ม เพื่อทวงคืนและดันสีจังหวัดของคุณกลับคืน!`
                  : `Need ~${myHomeThreat.gapToReclaim.toLocaleString()} more pts to push them back and protect your province!`}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedId(myHomeThreat.provinceId)}
              className="m3e-morph-pill thai-safe inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-surface-container-lowest/90 px-3.5 text-xs font-bold text-on-surface shadow-xs hover:bg-surface-container-lowest"
            >
              <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{isTh ? "ดูจังหวัดฉัน" : "Inspect"}</span>
            </button>
            <Link
              href="/hub"
              className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-xs font-bold shadow-xs"
            >
              <Zap className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
              <span>{isTh ? "ป้อน Buzz ทวงคืน" : "Buzz to Reclaim"}</span>
            </Link>
          </div>
        </div>
      ) : null}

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
                ? `ปักธง ${liveSnapshot.claimedProvincesCount}/77 จว. · ชิงพื้นที่ ${liveSnapshot.contestedProvincesCount + liveSnapshot.overrunProvincesCount} · แผ่สี ${liveSnapshot.influencedProvincesCount}`
                : `${liveSnapshot.claimedProvincesCount}/77 claimed · ${liveSnapshot.contestedProvincesCount + liveSnapshot.overrunProvincesCount} contested · ${liveSnapshot.influencedProvincesCount} wave`}
            </span>
          </div>
          {!compactHeader ? (
            <h2 className="thai-safe mt-2.5 text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
              {isTh
                ? "แผนที่ศักดิ์ศรีมหาลัยไทย & คลื่นขยายสีจังหวัด"
                : "Thailand Campus Territory & Color-Wave Map"}
            </h2>
          ) : null}
          <p className="thai-safe mt-1 text-xs leading-relaxed text-on-surface-variant sm:text-[13px]">
            {isTh
              ? "แต้มยิ่งเยอะ คลื่นสียิ่งแผ่กินข้ามหลายจังหวัด! ถ้า 2 มหาลัยชนกัน สีจะผสมตามสัดส่วนแต้มจริง — มหาลัยไหนแต้มมากกว่า สีจะเข้มและกลืนจังหวัดไปเรื่อยๆ"
              : "Stronger campuses radiate multi-hop color waves across provinces. Contested tiles blend colors proportionally by power — stronger side dominates!"}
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

      {/* Live Turf-War Hotspots Ticker */}
      {liveSnapshot.hotspots.length > 0 ? (
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <span className="thai-safe inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-container-high px-2.5 py-1 text-[11px] font-bold text-on-surface">
            <Swords className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{isTh ? "ศึกเดือดตอนนี้" : "Live battles"}</span>
          </span>
          {liveSnapshot.hotspots.slice(0, 6).map((spot) => {
            const isSel = selectedId === spot.territoryId;
            return (
              <button
                key={spot.territoryId}
                type="button"
                onClick={() => {
                  setRegionFilter("all");
                  setSelectedId(spot.territoryId);
                }}
                className={`m3e-morph-pill thai-safe inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                  isSel
                    ? "border-primary bg-primary-container text-on-primary-container"
                    : "border-outline-variant/65 bg-surface-container-low text-on-surface hover:bg-surface-container"
                }`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: spot.invaderColorHex }}
                />
                <span>{isTh ? spot.nameTh : spot.nameEn}</span>
                <span className="font-mono text-[10px] opacity-80">
                  {spot.invaderAbbr} {spot.invaderSharePct}%
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Buzz-Tree-Style "Pour Territory Power" Interactive Bar (Signed-in Users) */}
      {!isPublicVisitor && myUniversity && myHomeNode ? (
        <div className="flex flex-col gap-3 rounded-[22px] border border-primary/30 bg-surface-container p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="thai-safe inline-flex items-center gap-1 rounded-full bg-primary-container px-2.5 py-0.5 text-[11px] font-bold text-on-primary-container">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {isTh
                      ? `เติมพลังขยายจังหวัด${myHomeNode.nameTh}`
                      : `Pour Power into ${myHomeNode.nameEn}`}
                  </span>
                </span>
                <span className="font-mono tabular-nums text-xs text-on-surface-variant">
                  {isTh
                    ? `เติมไปแล้ว ${myPoured.toLocaleString()} แต้ม`
                    : `${myPoured.toLocaleString()} pts poured`}
                </span>
              </div>
              <p className="thai-safe mt-1 text-xs text-on-surface-variant">
                {nextExpansionTarget
                  ? isTh
                    ? `เป้าหมายถัดไป: จังหวัด${nextExpansionTarget.targetNameTh}${
                        nextExpansionTarget.currentOwnerAbbr
                          ? ` (ครองโดย ${nextExpansionTarget.currentOwnerAbbr})`
                          : ""
                      } · ขาดอีกประมาณ ${nextExpansionTarget.pointsNeeded.toLocaleString()} แต้ม`
                    : `Next target: ${nextExpansionTarget.targetNameEn} (~${nextExpansionTarget.pointsNeeded.toLocaleString()} pts needed)`
                  : isTh
                    ? "เติมแต้มที่สะสมจากการปั๊มใจ เพื่อขยายคลื่นสีของมหาลัยให้กินจังหวัดรอบข้าง!"
                    : "Pour your earned Buzz points to radiate your campus color wave into neighboring provinces!"}
              </p>
            </div>

            <button
              type="button"
              disabled={isPouring}
              onClick={() => void handlePourPower()}
              className={`m3e-morph-pill thai-safe inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-xs font-bold shadow-xs disabled:opacity-55 sm:text-sm ${
                pendingPower > 0
                  ? "buzz-btn-honey"
                  : "border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-high"
              }`}
            >
              <Flame className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
              <span>
                {isPouring
                  ? isTh
                    ? "กำลังส่งคลื่นสี..."
                    : "Pouring wave..."
                  : pendingPower > 0
                    ? isTh
                      ? `เติมพลังขยายจังหวัด (+${pendingPower.toLocaleString()} แต้ม)`
                      : `Pour Power (+${pendingPower.toLocaleString()} pts)`
                    : isTh
                      ? "ลองดันคลื่นสี (ดูระยะที่ขาด)"
                      : "Test Wave Push"}
              </span>
            </button>
          </div>

          {/* Pour Result Feedback: Celebratory Expansion OR Elastic Bounce-Back Rally CTA */}
          {pourFeedback ? (
            <div
              className={`flex flex-col gap-2.5 rounded-[18px] p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between ${
                pourFeedback.kind === "expanded"
                  ? "bg-secondary-container text-on-secondary-container"
                  : "border border-primary/35 bg-surface-container-lowest text-on-surface"
              }`}
            >
              <div className="min-w-0">
                {pourFeedback.kind === "expanded" ? (
                  <p className="thai-safe font-bold">
                    {isTh
                      ? `สำเร็จ! เติมพลัง +${pourFeedback.added.toLocaleString()} แต้ม ดันสีขยายกินจังหวัด ${pourFeedback.gainedProvinces.join(", ")} แล้ว!`
                      : `Expanded! +${pourFeedback.added.toLocaleString()} pts captured ${pourFeedback.gainedProvinces.join(", ")}!`}
                  </p>
                ) : (
                  <>
                    <p className="thai-safe font-bold text-on-surface">
                      {pourFeedback.kind === "bounce"
                        ? isTh
                          ? `เติมพลัง +${pourFeedback.added.toLocaleString()} แต้มแล้ว แต่คลื่นสียังเด้งกลับ!`
                          : `Poured +${pourFeedback.added.toLocaleString()} pts — wave bounced back!`
                        : isTh
                          ? "พลังพร้อมเติมหมดแล้ว คลื่นสีดันไม่ทะลุและเด้งกลับ!"
                          : "No pending power left — wave bounced back!"}
                    </p>
                    {pourFeedback.nextTarget ? (
                      <p className="thai-safe mt-0.5 text-on-surface-variant">
                        {isTh
                          ? `อีกนิดเดียว! ขาดอีก ${pourFeedback.nextTarget.pointsNeeded.toLocaleString()} แต้มจะกินจังหวัด${pourFeedback.nextTarget.targetNameTh} แล้ว ตามเพื่อนมาช่วยปั๊มใจกันต่อเลย!`
                          : `So close! Only ${pourFeedback.nextTarget.pointsNeeded.toLocaleString()} more pts to capture ${pourFeedback.nextTarget.targetNameEn} — rally friends now!`}
                      </p>
                    ) : null}
                  </>
                )}
              </div>

              {pourFeedback.kind !== "expanded" ? (
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = pourFeedback.nextTarget;
                      const origin =
                        typeof window !== "undefined"
                          ? window.location.origin
                          : "https://gsa-buzz-thailand.vercel.app";
                      const url = `${origin}/map?province=${encodeURIComponent(
                        target?.targetProvinceId ?? myTerritoryId ?? "TH-10",
                      )}${
                        myCampusEntry?.abbrEn
                          ? `&uni=${encodeURIComponent(myCampusEntry.abbrEn)}`
                          : ""
                      }`;
                      const msg = target
                        ? isTh
                          ? `อีกนิดเดียว! ${myCampusEntry?.abbrTh ?? myUniversity} ขาดอีก ${target.pointsNeeded.toLocaleString()} แต้มจะขยายสีกินจังหวัด${target.targetNameTh} แล้ว! มาช่วยกันปั๊มใจคนละคลิป (ไม่ต้องเป็น GSA ก็ช่วยได้):\n${url}`
                          : `So close! ${myCampusEntry?.abbrEn ?? myUniversity} needs just ${target.pointsNeeded.toLocaleString()} more pts to capture ${target.targetNameEn}! Join as Campus Supporter:\n${url}`
                        : rallyShareMessage;
                      void handleCopyRallyLink(msg);
                    }}
                    className="m3e-morph-pill thai-safe inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container px-3.5 text-xs font-bold text-on-surface hover:bg-surface-container-high"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isTh ? "ชวนเพื่อนมาช่วยกินจังหวัดนี้" : "Rally Friends"}</span>
                  </button>
                  <Link
                    href="/hub"
                    className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold"
                  >
                    <Zap className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                    <span>{isTh ? "ไปป้อน Buzz เพิ่ม" : "Earn More Buzz"}</span>
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Main Split: Left 7-col Organic SVG Map | Right 5-col Province/Outpost Inspector */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* Left: Organic Rounded Hex-Pebble 77-Province Thailand Map + 6 Orbiting Global Outposts */}
        <div className="relative overflow-hidden rounded-[24px] border border-outline-variant/50 bg-surface-container-low p-2.5 sm:p-4 lg:col-span-7">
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
              {/* Soft organic blur for stronghold watercolor auras */}
              <filter
                id={`${svgUid}-aura-blur`}
                x="-40%"
                y="-40%"
                width="180%"
                height="180%"
              >
                <feGaussianBlur stdDeviation="16" />
              </filter>

              {/* Soft ambient backdrop glow */}
              <radialGradient id={`${svgUid}-ambient`} cx="50%" cy="46%" r="55%">
                <stop offset="0%" stopColor="#FBBC04" stopOpacity="0.09" />
                <stop offset="65%" stopColor="#8C5A00" stopOpacity="0.02" />
                <stop offset="100%" stopColor="#8C5A00" stopOpacity="0" />
              </radialGradient>

              {/* Dual-tone directional ink-bleed gradients for contested / overrun provinces */}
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

            {/* Warm organic watercolor atmosphere (replaces stiff architectural grid hairlines) */}
            <rect
              x="0"
              y="0"
              width="600"
              height="585"
              rx="20"
              fill={`url(#${svgUid}-ambient)`}
            />

            {/* Soft Stronghold Watercolor Aura Blooms */}
            <g filter={`url(#${svgUid}-aura-blur)`} pointerEvents="none">
              {strongholdAuras.map((aura) => (
                <circle
                  key={`aura-${aura.id}`}
                  cx={aura.x}
                  cy={aura.y}
                  r={aura.r}
                  fill={aura.color}
                  opacity={aura.isHot ? 0.32 : 0.22}
                  className={aura.isHot ? "gsa-map-stronghold-aura" : undefined}
                />
              ))}
            </g>

            {/* International Curved Flight Arcs connecting 6 Global Outposts to Thailand */}
            <g fill="none">
              {GLOBAL_OUTPOSTS.map((outpost) => {
                const node = nodeById.get(outpost.id);
                const isActive = node?.status === "home";
                const isSelected = selectedId === outpost.id;
                const midX = (outpost.anchorX + bkkCenter.x) / 2;
                const midY = Math.min(outpost.anchorY, bkkCenter.y) - 38;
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
                    strokeWidth={isSelected ? 2.2 : isActive ? 1.5 : 1}
                    strokeLinecap="round"
                    strokeDasharray="4 5"
                    opacity={
                      regionFilter === "all" || regionFilter === "overseas"
                        ? isSelected || isActive
                          ? 0.85
                          : 0.34
                        : 0.1
                    }
                  />
                );
              })}
            </g>

            {/* 77 Thai Province Organic Rounded Hex-Pebble Tiles */}
            <g>
              {THAILAND_77_PROVINCES.map((prov) => {
                const node = nodeById.get(prov.id);
                const { x, y } = getHexCenter(prov.col, prov.row);
                const isSelected = selectedId === prov.id;
                const isMyHome = myTerritoryId === prov.id;
                const dimmed =
                  regionFilter !== "all" && regionFilter !== prov.region;

                const bleedGradId = gradIdByProv.get(prov.id);
                let fill = "var(--md-sys-color-surface-container-high)";
                let fillOpacity = 0.92;
                let stroke = "var(--md-sys-color-surface-container-low)";
                let strokeWidth = 1.6;
                let strokeDasharray: string | undefined;
                let isDarkTile = false;

                if (
                  (node?.status === "contested" || node?.status === "overrun") &&
                  node.owner
                ) {
                  fill = bleedGradId
                    ? `url(#${bleedGradId})`
                    : node.blendedColorHex;
                  fillOpacity = 0.96;
                  stroke =
                    node.status === "overrun"
                      ? "#FFFFFF"
                      : "var(--md-sys-color-surface-container-lowest)";
                  strokeWidth = node.status === "overrun" ? 2.1 : 1.75;
                  isDarkTile = true;
                } else if (node?.status === "home" && node.owner) {
                  fill = node.owner.colorHex;
                  fillOpacity = 0.95;
                  stroke = "var(--md-sys-color-surface-container-lowest)";
                  strokeWidth = 1.6;
                  isDarkTile = true;
                } else if (node?.status === "influence" && node.owner) {
                  fill = node.blendedColorHex || node.owner.colorHex;
                  // Stronger multi-hop waves paint richer translucent tints
                  const wavePressure = node.owner.effectivePressure ?? 20;
                  fillOpacity = Math.min(0.68, Math.max(0.28, 0.24 + wavePressure / 240));
                  stroke = node.owner.colorHex;
                  strokeWidth = 1.3;
                  strokeDasharray = "3.5 2.5";
                  isDarkTile = fillOpacity >= 0.56;
                }

                if (isSelected) {
                  stroke = "#FBBC04";
                  strokeWidth = 3;
                } else if (isMyHome) {
                  stroke = "#FBBC04";
                  strokeWidth = 2.3;
                }

                const showOwnerAbbr =
                  node?.owner &&
                  (node.status === "home" ||
                    node.status === "contested" ||
                    node.status === "overrun");
                const tileText = showOwnerAbbr
                  ? node.owner!.abbrEn.slice(0, 5)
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
                    opacity={dimmed ? 0.2 : 1}
                  >
                    <path
                      d={getRoundedHexPath(x, y)}
                      fill={fill}
                      fillOpacity={fillOpacity}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={isSelected ? undefined : strokeDasharray}
                      strokeLinejoin="round"
                    />

                    {/* Contested / Overrun Spark Indicator */}
                    {node?.status === "contested" || node?.status === "overrun" ? (
                      <circle
                        cx={x + 9.5}
                        cy={y - 9.5}
                        r="3.2"
                        fill={node.status === "overrun" ? "#FBBC04" : "#FFFFFF"}
                        stroke={node.owner?.colorHex ?? "#14120C"}
                        strokeWidth="1.1"
                        pointerEvents="none"
                      />
                    ) : null}

                    {/* Home Campus Dot Marker */}
                    {isMyHome ? (
                      <circle
                        cx={x}
                        cy={y - 10.5}
                        r="2.6"
                        fill={isDarkTile ? "#FFFFFF" : "#FBBC04"}
                        pointerEvents="none"
                      />
                    ) : null}

                    <text
                      x={x}
                      y={y + 3.4}
                      textAnchor="middle"
                      fontSize={showOwnerAbbr ? "7.6" : "8.2"}
                      fontWeight={showOwnerAbbr ? "800" : "600"}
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

            {/* Curved Animated Invasion Flow Arc for Selected Contested / Overrun / Wave Province */}
            {selectedInvasionArc ? (
              <g pointerEvents="none">
                <path
                  d={selectedInvasionArc.d}
                  fill="none"
                  stroke={selectedInvasionArc.color}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  className="gsa-map-flow-arc"
                />
                <circle
                  cx={selectedInvasionArc.from.x}
                  cy={selectedInvasionArc.from.y}
                  r="4.5"
                  fill={selectedInvasionArc.color}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <circle
                  cx={selectedInvasionArc.to.x}
                  cy={selectedInvasionArc.to.y}
                  r="5.2"
                  fill="#FBBC04"
                  stroke="#FFFFFF"
                  strokeWidth="1.6"
                />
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
                      fillOpacity="0.34"
                      stroke="#FBBC04"
                      strokeWidth="3.5"
                      className="gsa-map-wave-expand"
                    />
                    <circle
                      cx={waveFx.originX}
                      cy={waveFx.originY}
                      r="16"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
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
                      fillOpacity="0.48"
                      stroke="#FBBC04"
                      strokeWidth="3"
                    />
                  </g>
                )}
              </g>
            ) : null}

            {/* 6 Global Outpost Satellite Badges */}
            <g>
              {GLOBAL_OUTPOSTS.map((outpost) => {
                const node = nodeById.get(outpost.id);
                const isSelected = selectedId === outpost.id;
                const isMyHome = myTerritoryId === outpost.id;
                const isClaimed =
                  Boolean(node?.owner) &&
                  (node?.status === "home" || node?.status === "contested");
                const dimmed =
                  regionFilter !== "all" && regionFilter !== "overseas";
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
                    opacity={dimmed ? 0.22 : 1}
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
                      strokeWidth={isSelected ? 2.6 : 1.4}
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

          {/* Compact Legend Bar */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/45 px-2 pt-2.5 text-[11px] text-on-surface-variant">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#188038]" />
                <span className="thai-safe">
                  {isTh ? "เจ้าเมืองครองสี" : "Stronghold"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{
                    background:
                      "linear-gradient(135deg, #D9531E 0%, #7C3AED 100%)",
                  }}
                />
                <span className="thai-safe">
                  {isTh ? "กำลังผสมสีชิงเมือง" : "Contested blend"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-dashed border-primary bg-primary-container/75" />
                <span className="thai-safe">
                  {isTh ? "คลื่นสีแผ่ถึง" : "Color wave"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-outline-variant bg-surface-container-high" />
                <span className="thai-safe">
                  {isTh ? "พื้นที่ว่าง" : "Unclaimed"}
                </span>
              </span>
            </div>
            <span className="thai-safe text-[11px] font-medium text-on-surface">
              {isTh
                ? "แตะจังหวัดเพื่อดูศึกและรายชื่อ Top 10"
                : "Tap any tile to inspect"}
            </span>
          </div>
        </div>

        {/* Right: Live Province / Outpost Inspector Panel */}
        {selectedNode ? (
          <div className="flex flex-col justify-between gap-4 rounded-[24px] border border-outline-variant/55 bg-surface-container p-5 lg:col-span-5">
            <div className="flex flex-col gap-4">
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
                      ? "ถูกยึดครอง!"
                      : "Overrun!"
                    : selectedNode.status === "contested"
                      ? isTh
                        ? "กำลังผสมสีชิงพื้นที่"
                        : "Contested"
                      : selectedNode.status === "home"
                        ? isTh
                          ? "มีเจ้าเมืองแล้ว"
                          : "Claimed"
                        : selectedNode.status === "influence"
                          ? isTh
                            ? "คลื่นสีแผ่ถึง"
                            : "Wave influence"
                          : isTh
                            ? "พื้นที่ว่าง"
                            : "Unclaimed"}
                </span>
              </div>

              {/* Ruling Campus + Tug-of-War 2-Color Bar */}
              {selectedNode.owner ? (
                <div
                  className="rounded-[20px] border-2 bg-surface-container-lowest p-4"
                  style={{
                    borderColor: `${selectedNode.blendedColorHex || selectedNode.owner.colorHex}55`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="thai-safe text-[11px] font-medium text-on-surface-variant">
                      {selectedNode.status === "overrun"
                        ? isTh
                          ? "ผู้บุกที่กำลังกลืนสีจังหวัดนี้"
                          : "Invading campus currently leading"
                        : selectedNode.status === "influence"
                          ? isTh
                            ? "กำลังถูกแผ่คลื่นสีจากต่างจังหวัด"
                            : "Painted by neighboring color wave"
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

                  {/* Tug-of-War 2-Color Split Bar when contested/overrun or multiple contenders */}
                  {selectedNode.runnerUp ? (
                    <div className="mt-3 flex flex-col gap-1.5 rounded-2xl bg-surface-container-low p-3">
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
                      <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-container-high">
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
                      <p className="thai-safe text-[11px] text-on-surface-variant">
                        {isTh
                          ? `สีจังหวัดผสมแบบ OKLab ตามอัตราส่วนแต้ม · ช่วยอีก ${Math.max(1, Math.ceil(selectedNode.gapToFlip / 5))} คลิป (กองเชียร์) หรือ ${Math.max(1, Math.ceil(selectedNode.gapToFlip / 10))} คลิป (GSA) เพื่อพลิกสี!`
                          : `Live OKLab color blend · ~${Math.max(1, Math.ceil(selectedNode.gapToFlip / 5))} Supporter Buzzes or ${Math.max(1, Math.ceil(selectedNode.gapToFlip / 10))} GSA Buzzes to flip!`}
                      </p>
                    </div>
                  ) : null}

                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-outline-variant/45 pt-3">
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
                <div className="rounded-[20px] border border-dashed border-outline-variant bg-surface-container-lowest p-4">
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
                      {isTh ? "อันดับพลังในจังหวัดนี้" : "Forces in this province"}
                    </span>
                    <span className="thai-safe tabular-nums text-[11px] text-on-surface-variant">
                      {isTh ? "เจ้าบ้าน +25% ป้องกัน" : "+25% home defense"}
                    </span>
                  </div>
                  <ul className="flex flex-col gap-1.5" role="list">
                    {selectedNode.contenders.slice(0, 4).map((c, idx) => (
                      <li
                        key={`${c.abbrEn}-${c.isInvader ? "inv" : "home"}`}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-outline-variant/45 bg-surface-container-lowest px-3.5 py-2 text-xs"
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
                            <span className="thai-safe shrink-0 rounded-full bg-error-container/70 px-1.5 py-0.5 text-[10px] font-semibold text-on-error-container">
                              {isTh
                                ? `บุกข้าม ${c.hopDistance ?? 1} จว.`
                                : `${c.hopDistance ?? 1}-hop wave`}
                            </span>
                          ) : (
                            <span className="thai-safe shrink-0 rounded-full bg-secondary-container/70 px-1.5 py-0.5 text-[10px] font-semibold text-on-secondary-container">
                              {isTh ? "เจ้าบ้าน" : "Home"}
                            </span>
                          )}
                        </div>
                        <span className="font-mono tabular-nums shrink-0 font-bold text-on-surface">
                          {(c.effectivePressure ?? c.totalPower).toLocaleString()}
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
                      ? "ชาวพื้นที่นี้แค่เข้ามากดช่วยคลิปและเติมพลัง ก็ทวงคืนจังหวัดจากคลื่นสีต่างถิ่นได้ทันที (+25% พลังเจ้าบ้าน)!"
                      : "Local campuses get a +25% home defense bonus — Buzz & pour power to reclaim this province!"}
                  </span>
                </div>
              ) : null}

              {/* Top 10 Province Contributors + Expandable Full List */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="thai-safe inline-flex items-center gap-1.5 text-xs font-bold text-on-surface">
                    <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>
                      {isTh
                        ? `Top ${Math.min(10, Math.max(1, selectedNode.topContributors.length))} ผู้ช่วยจังหวัดนี้เยอะที่สุด`
                        : `Top ${Math.min(10, Math.max(1, selectedNode.topContributors.length))} Province Heroes`}
                    </span>
                  </span>
                  {selectedNode.totalContributorsCount > 0 ? (
                    <span className="font-mono tabular-nums text-[11px] font-medium text-on-surface-variant">
                      {isTh
                        ? `ทั้งหมด ${selectedNode.totalContributorsCount} คน`
                        : `${selectedNode.totalContributorsCount} total`}
                    </span>
                  ) : null}
                </div>

                {visibleContributors.length === 0 ? (
                  <p className="thai-safe rounded-2xl bg-surface-container-lowest px-3.5 py-3 text-xs text-on-surface-variant">
                    {isTh
                      ? "ยังไม่มีสมาชิกในจังหวัดนี้ — เป็นคนแรกที่ปักธงและขึ้นอันดับ #1 ของจังหวัดได้เลย!"
                      : "No local contributors yet — be the first #1 hero for this province!"}
                  </p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <ul
                      className="flex max-h-64 flex-col gap-1.5 overflow-y-auto pr-0.5"
                      role="list"
                    >
                      {visibleContributors.map((person, idx) => (
                        <li
                          key={person.uid}
                          className="flex items-center justify-between gap-2.5 rounded-2xl border border-outline-variant/45 bg-surface-container-lowest px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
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
                              <div className="flex items-center gap-1.5">
                                <span className="thai-safe truncate font-semibold text-on-surface">
                                  {person.nickname}
                                </span>
                                <span
                                  className={`thai-safe shrink-0 rounded-full px-1.5 py-0.2 text-[9.5px] font-bold ${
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
                                {person.pouredPower > 0
                                  ? isTh
                                    ? ` · เติมพลัง ${person.pouredPower.toLocaleString()}`
                                    : ` · Poured ${person.pouredPower.toLocaleString()}`
                                  : ""}
                              </p>
                            </div>
                          </div>

                          <span className="font-mono tabular-nums shrink-0 font-bold text-primary">
                            {(person.points + person.pouredPower).toLocaleString()}{" "}
                            <span className="text-[10px] font-semibold opacity-80">
                              pts
                            </span>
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
                            <span>{isTh ? "ย่อรายชื่อเหลือ Top 10" : "Show Top 10 only"}</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {isTh
                                ? `ดูคนอื่นๆ อีก ${hiddenContributorsCount} คน`
                                : `View ${hiddenContributorsCount} more contributors`}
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
                    <Check
                      className="h-3.5 w-3.5 text-secondary"
                      aria-hidden="true"
                    />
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
