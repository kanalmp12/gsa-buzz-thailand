"use client";

import { useRef } from "react";
import Link from "next/link";
import { M3eBottomSheet } from "@m3e/react/bottom-sheet";
import type { M3eBottomSheetElement } from "@m3e/web/bottom-sheet";
import {
  BookOpen,
  Bug,
  CalendarDays,
  Check,
  ChevronRight,
  Flame,
  Gift,
  MapPin,
  Radar,
  Settings,
  TreePine,
  X,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import {
  M3eSegmentedSection,
  M3eShapeMedallion,
  getSegPos,
} from "@/components/profile/M3eExpressivePrimitives";
import { BrandLockup } from "@/components/shared/BrandLockup";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import { ThemeToggleCompact } from "@/components/shell/ThemeContext";
import { InstallPwaButton } from "@/components/shell/InstallPwaButton";

export interface MobileMenuSheetProps {
  open: boolean;
  onClose: () => void;
  isRouteActive: (href: string) => boolean;
  missionCenterAlertCount: number;
  helpedCount: number;
  compactUni: string;
}

export function MobileMenuSheet({
  open,
  onClose,
  isRouteActive,
  missionCenterAlertCount,
  helpedCount,
  compactUni,
}: MobileMenuSheetProps) {
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const sheetRef = useRef<M3eBottomSheetElement | null>(null);
  const {
    profile,
    isSupporter,
    equippedFrame,
    wallet,
    ticketSummary,
    habitState,
    pendingGifts,
    performCheckIn,
    openGachaModal,
    openGiftBoxModal,
  } = useAppShell();

  const handleClose = () => {
    sheetRef.current?.hide();
    onClose();
  };

  const handleOpenGacha = () => {
    handleClose();
    window.setTimeout(() => openGachaModal(), 60);
  };

  const handleOpenGiftVault = () => {
    handleClose();
    window.setTimeout(() => openGiftBoxModal(), 60);
  };

  const profileActive = isRouteActive("/profile");
  const mapActive = isRouteActive("/map");
  const treeActive = isRouteActive("/tree");
  const dexActive = isRouteActive("/dex");
  const missionActive = isRouteActive("/hub/tools");

  const moreItems = [
    {
      href: "/settings",
      label: isTh ? "การตั้งค่า" : "Settings",
      icon: Settings,
      active: isRouteActive("/settings"),
    },
    {
      href: "/guide",
      label: isTh ? "คัมภีร์ & นโยบาย" : "Playbook",
      icon: BookOpen,
      active: isRouteActive("/guide"),
    },
    {
      href: "/feedback",
      label: isTh ? "แจ้งบัค & ไอเดีย" : "Feedback",
      icon: Bug,
      active: isRouteActive("/feedback"),
    },
  ];

  return (
    <M3eBottomSheet
      id="mobile-menu-sheet"
      ref={sheetRef}
      open={open}
      modal
      handle
      hideable
      detents={["fit", "full"]}
      aria-labelledby="mobile-menu-title"
      className="mobile-menu-sheet"
      onClosed={onClose}
    >
      {/* Header */}
      <div
        slot="header"
        className="flex min-w-0 items-center justify-between gap-3"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandLockup alt={t.brand.name} className="h-6 max-w-[126px]" />
          <h2 id="mobile-menu-title" className="sr-only">
            {isTh ? "เมนูนำทาง" : "Navigation menu"}
          </h2>
        </div>

        <div
          className="flex shrink-0 items-center gap-1.5"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <ThemeToggleCompact className="handle-touch bg-surface-container-high [&_svg]:pointer-events-none" />
          <button
            type="button"
            onClick={handleClose}
            aria-label={isTh ? "ปิดเมนู" : "Close menu"}
            className="handle-touch m3e-morph-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant hover:bg-surface-container hover:text-on-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <X className="pointer-events-none h-4 w-4 stroke-[2.1]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex max-h-[min(82dvh,760px)] flex-col gap-3.5 overflow-y-auto pt-0 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]">
        {/* 1. Profile Hero Link (/profile) */}
        <Link
          href="/profile"
          onClick={handleClose}
          aria-current={profileActive ? "page" : undefined}
          className={`m3e-morph-tile flex items-center justify-between gap-3 rounded-[24px] p-3.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            profileActive
              ? "bg-[#FBBC04] text-[#2B1D00] shadow-xs"
              : "bg-surface-container-low text-on-surface hover:bg-surface-container-high dark:bg-surface-container"
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <UserAvatar
              src={profile.avatar_url}
              name={profile.nickname || t.nav.profile}
              size="md"
              frame={equippedFrame}
              seatNumber={profile.founding_seat_number}
            />
            <div className="min-w-0 flex-1">
              <p className="thai-safe truncate text-sm font-bold leading-snug">
                {profile.nickname || t.nav.newMember}
              </p>
              <p className="thai-safe truncate text-xs opacity-75">
                {compactUni || profile.gsa_id || t.nav.setupRequired}
              </p>
              <p className="tabular-nums mt-1 truncate text-[11px] font-semibold opacity-85">
                {isSupporter
                  ? isTh
                    ? `${helpedCount} คลิป · ${wallet.weekly_buzz_more.toLocaleString()} pts · กองเชียร์ (+5/คลิป)`
                    : `${helpedCount} helped · ${wallet.weekly_buzz_more.toLocaleString()} pts · Supporter`
                  : `${helpedCount} · ${wallet.weekly_buzz_more.toLocaleString()} pts · ${wallet.honey_spendable}H · W${wallet.current_campaign_week} ${ticketSummary.submittedCount}/3`}
              </p>
            </div>
          </div>
          <span
            aria-hidden="true"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
              profileActive
                ? "bg-[#2B1D00]/12 text-[#2B1D00]"
                : "bg-surface-container-highest/60 text-on-surface-variant"
            }`}
          >
            <ChevronRight className="h-4 w-4 stroke-[2.2]" />
          </span>
        </Link>

        {/* 2. Quick Habits Row + Conditional Pending Gifts */}
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={performCheckIn}
              className={`m3e-morph-pill thai-safe flex min-h-[44px] items-center justify-between gap-2 rounded-full px-3.5 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                habitState.checkedInToday
                  ? "bg-surface-container-low text-on-surface hover:bg-surface-container-high dark:bg-surface-container"
                  : "buzz-btn-honey shadow-xs"
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <Flame
                  className={`h-4 w-4 shrink-0 stroke-[2.1] ${
                    habitState.checkedInToday ? "text-error" : "text-[#2B1D00]"
                  }`}
                  aria-hidden="true"
                />
                <span className="tabular-nums truncate">
                  {habitState.checkedInToday
                    ? isTh
                      ? `${habitState.streakCount} วัน`
                      : `${habitState.streakCount}d`
                    : isTh
                      ? "เช็กอิน"
                      : "Check-in"}
                </span>
              </span>
              {habitState.checkedInToday ? (
                <Check
                  className="h-3.5 w-3.5 shrink-0 text-secondary stroke-[2.4]"
                  aria-hidden="true"
                />
              ) : (
                <span className="tabular-nums shrink-0 text-[11px] font-extrabold text-[#2B1D00]">
                  +{habitState.nextCheckInReward}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenGacha}
              className={`m3e-morph-pill thai-safe flex min-h-[44px] items-center justify-between gap-2 rounded-full px-3.5 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                habitState.freeGachaSpins > 0
                  ? "bg-primary-container text-on-primary-container hover:bg-[#FBBC04] hover:text-[#2B1D00]"
                  : "bg-surface-container-low text-on-surface hover:bg-surface-container-high dark:bg-surface-container"
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <HoneyIcon className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {isTh ? "หมุนกาชา" : "Spin Gacha"}
                </span>
              </span>
              {habitState.freeGachaSpins > 0 ? (
                <span className="tabular-nums shrink-0 whitespace-nowrap text-[11px] font-bold opacity-85">
                  {isTh
                    ? `ฟรี ${habitState.freeGachaSpins}`
                    : `${habitState.freeGachaSpins} free`}
                </span>
              ) : null}
            </button>
          </div>

          {pendingGifts.length > 0 ? (
            <button
              type="button"
              onClick={handleOpenGiftVault}
              className="m3e-morph-pill thai-safe flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[18px] bg-primary-container px-4 text-xs font-bold text-on-primary-container hover:bg-[#FBBC04] hover:text-[#2B1D00] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Gift className="h-4 w-4 shrink-0 stroke-[2.1]" aria-hidden="true" />
                <span className="truncate">
                  {isTh
                    ? `มีของขวัญรอรับ ${pendingGifts.length} ชิ้น · กดเปิด`
                    : `${pendingGifts.length} pending gift${pendingGifts.length > 1 ? "s" : ""} · Claim`}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 stroke-[2.2]" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {/* 3. Explore Section (2x2 Expressive Medallion Tiles) */}
        <section aria-label={isTh ? "สำรวจฟีเจอร์" : "Explore"} className="flex flex-col gap-2">
          <h3 className="thai-safe px-1 text-xs font-bold tracking-wide text-primary">
            {isTh ? "สำรวจฟีเจอร์" : "Explore"}
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/map"
              onClick={handleClose}
              aria-current={mapActive ? "page" : undefined}
              className={`m3e-morph-tile flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-[22px] p-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                mapActive
                  ? "bg-[#FBBC04] font-bold text-[#2B1D00] shadow-xs"
                  : "bg-surface-container-low font-semibold text-on-surface hover:bg-surface-container-high dark:bg-surface-container"
              }`}
            >
              <M3eShapeMedallion
                shape="sunny"
                hoverShape="8-leaf-clover"
                size={38}
                containerColor={
                  mapActive
                    ? "#FFFDF7"
                    : "var(--md-sys-color-primary-container)"
                }
                color={
                  mapActive
                    ? "#2B1D00"
                    : "var(--md-sys-color-on-primary-container)"
                }
              >
                <MapPin className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />
              </M3eShapeMedallion>
              <span className="thai-safe text-xs leading-tight">
                {isTh ? "แผนที่ 77 จว." : "77-Prov Map"}
              </span>
            </Link>

            <Link
              href="/tree"
              onClick={handleClose}
              aria-current={treeActive ? "page" : undefined}
              className={`m3e-morph-tile flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-[22px] p-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                treeActive
                  ? "bg-[#FBBC04] font-bold text-[#2B1D00] shadow-xs"
                  : "bg-surface-container-low font-semibold text-on-surface hover:bg-surface-container-high dark:bg-surface-container"
              }`}
            >
              <M3eShapeMedallion
                shape="4-leaf-clover"
                hoverShape="8-leaf-clover"
                size={38}
                containerColor={
                  treeActive
                    ? "#FFFDF7"
                    : "var(--md-sys-color-secondary-container)"
                }
                color={
                  treeActive
                    ? "#2B1D00"
                    : "var(--md-sys-color-on-secondary-container)"
                }
              >
                <TreePine className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />
              </M3eShapeMedallion>
              <span className="thai-safe text-xs leading-tight">Buzz Tree</span>
            </Link>

            <Link
              href="/dex"
              onClick={handleClose}
              aria-current={dexActive ? "page" : undefined}
              className={`m3e-morph-tile flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-[22px] p-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                dexActive
                  ? "bg-[#FBBC04] font-bold text-[#2B1D00] shadow-xs"
                  : "bg-surface-container-low font-semibold text-on-surface hover:bg-surface-container-high dark:bg-surface-container"
              }`}
            >
              <M3eShapeMedallion
                shape="7-sided-cookie"
                hoverShape="sunny"
                size={38}
                containerColor={
                  dexActive
                    ? "#FFFDF7"
                    : "var(--md-sys-color-primary-container)"
                }
                color={
                  dexActive
                    ? "#2B1D00"
                    : "var(--md-sys-color-on-primary-container)"
                }
              >
                <Radar className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />
              </M3eShapeMedallion>
              <span className="thai-safe text-xs leading-tight">Mystery Dex</span>
            </Link>

            <Link
              href="/hub/tools"
              onClick={handleClose}
              aria-current={missionActive ? "page" : undefined}
              className={`m3e-morph-tile relative flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-[22px] p-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                missionActive
                  ? "bg-[#FBBC04] font-bold text-[#2B1D00] shadow-xs"
                  : "bg-surface-container-low font-semibold text-on-surface hover:bg-surface-container-high dark:bg-surface-container"
              }`}
            >
              {missionCenterAlertCount > 0 ? (
                <span
                  aria-label={`${missionCenterAlertCount} notifications`}
                  className={`tabular-nums absolute right-2 top-2 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none ${
                    missionActive
                      ? "bg-[#2B1D00] text-[#FBBC04]"
                      : "bg-[#BA1A1A] text-white"
                  }`}
                >
                  {missionCenterAlertCount > 99 ? "99+" : missionCenterAlertCount}
                </span>
              ) : null}
              <M3eShapeMedallion
                shape="sunny"
                hoverShape="very-sunny"
                size={38}
                containerColor={missionActive ? "#FFFDF7" : "#FBBC04"}
                color="#2B1D00"
              >
                <CalendarDays className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />
              </M3eShapeMedallion>
              <span className="thai-safe text-xs leading-tight">
                {isTh ? "ศูนย์ภารกิจ" : "Mission Center"}
              </span>
            </Link>
          </div>
        </section>

        {/* 4. More Section (M3E Connected Segmented List) */}
        <M3eSegmentedSection label={isTh ? "เพิ่มเติม" : "More"}>
          {moreItems.map((item, idx) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={handleClose}
                data-seg-pos={getSegPos(idx, moreItems.length)}
                data-seg-interactive="true"
                aria-current={item.active ? "page" : undefined}
                className={`m3e-segmented-tile thai-safe flex min-h-[48px] items-center justify-between gap-3 px-4 py-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  item.active
                    ? "bg-[#FBBC04] font-bold text-[#2B1D00] shadow-xs"
                    : "bg-surface-container-low font-medium text-on-surface hover:bg-surface-container-high dark:bg-surface-container"
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 stroke-[1.9] ${
                      item.active ? "text-[#2B1D00]" : "text-on-surface-variant"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                <ChevronRight
                  className={`h-4 w-4 shrink-0 stroke-[2] ${
                    item.active ? "text-[#2B1D00]" : "text-on-surface-variant/75"
                  }`}
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </M3eSegmentedSection>

        <InstallPwaButton />
      </div>
    </M3eBottomSheet>
  );
}
