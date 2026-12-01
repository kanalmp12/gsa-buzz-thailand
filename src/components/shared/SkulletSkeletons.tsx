"use client";

import type { ReactNode } from "react";
import { Skeleton, SkulletProvider } from "skullet/react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useTheme } from "@/components/shell/ThemeContext";

export function BuzzSkulletProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();

  return (
    <SkulletProvider
      mode={resolvedTheme}
      theme={{
        light: {
          base: "#EAEAE3",
          highlight: "#F6F6F2",
        },
        dark: {
          base: "#1E293B",
          highlight: "#334155",
        },
        radius: "8px",
        animation: "shimmer",
        speed: "slow",
        text: {
          top: "cap-height",
          bottom: "baseline",
        },
      }}
      reveal="smart"
    >
      {children}
    </SkulletProvider>
  );
}

/**
 * Skullet-measured 3-Card Buzz Queue skeleton — exact card geometry eliminates CLS.
 */
export function QueueCardsSkullet({
  loading = true,
  id = "buzz-queue-cards",
  children,
}: {
  loading?: boolean;
  id?: string;
  children?: ReactNode;
}) {
  const { locale } = useLocale();
  const label = locale === "th" ? "กำลังโหลดคิวคลิป" : "Loading Buzz queue";

  const sampleCards = (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 shrink-0 rounded-full bg-[#E2E8F0]" />
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium text-[#0F172A]">
                  อาร์ม · มทส.
                </p>
                <p className="text-xs text-[#475569]">GSATHB2134</p>
              </div>
            </div>
            <span className="rounded-full bg-[#F1F5F9] px-2 py-1 text-xs text-[#475569]">
              SUT
            </span>
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#1A1A18]">
                Mission #{idx + 1}
              </span>
              <span className="text-sm font-medium text-[#1A1A18]">
                2/5 Buzz
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#EAEAE3]" />
            <div className="flex gap-2">
              <span className="h-8 w-20 rounded-lg bg-[#EAEAE3]" />
              <span className="h-8 w-20 rounded-lg bg-[#EAEAE3]" />
            </div>
          </div>

          <p className="text-xs text-[#575752]">
            Watch for at least 25s and confirm with Kudos
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div className="h-12 rounded-full bg-[#EAEAE3]" />
            <div className="h-12 rounded-full bg-[#EAEAE3]" />
          </div>
        </div>
      ))}
    </div>
  );

  if (!children) {
    return (
      <Skeleton loading={true} id={id} label={label}>
        {sampleCards}
      </Skeleton>
    );
  }

  return (
    <Skeleton
      loading={loading}
      id={id}
      label={label}
      skeleton={sampleCards}
    >
      {children}
    </Skeleton>
  );
}

export function LandingPageSkullet() {
  return (
    <Skeleton loading={true} id="landing-page-skullet" label="Loading GSA Buzz">
      <div className="flex min-h-dvh w-full flex-col bg-[#F5F5F5]">
        <header className="hidden lg:mx-auto lg:flex lg:w-full lg:max-w-[1160px] lg:items-center lg:justify-between lg:px-10 lg:pb-2 lg:pt-6">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-[#EAEAE3]" />
            <span className="text-lg font-bold">GSA Buzz</span>
          </div>
          <div className="h-9 w-40 rounded-xl bg-[#EAEAE3]" />
        </header>

        <main className="flex w-full flex-1 flex-col md:items-center md:justify-center lg:mx-auto lg:grid lg:max-w-[1160px] lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-10 lg:py-4">
          <div className="hidden lg:col-span-6 lg:flex lg:flex-col lg:gap-5 xl:col-span-7">
            <div className="h-4 w-56 rounded bg-[#EAEAE3]" />
            <div className="h-12 w-full max-w-md rounded-xl bg-[#EAEAE3]" />
            <div className="h-16 w-full max-w-lg rounded-xl bg-[#EAEAE3]" />
            <div className="h-44 w-full rounded-2xl bg-white p-5" />
          </div>

          <div className="flex flex-1 flex-col md:flex-none lg:col-span-6 lg:items-end xl:col-span-5">
            <div className="flex min-h-dvh w-full flex-col bg-[#F5F5F5] md:mx-auto md:my-6 md:min-h-0 md:w-[440px] md:max-w-[440px] md:overflow-hidden md:rounded-[28px] md:bg-white md:shadow-[0_12px_40px_rgba(22,24,35,0.08)] lg:mx-0 lg:my-0 lg:w-full">
              <div className="flex items-center justify-between px-6 pb-2 pt-5 lg:hidden">
                <div className="h-9 w-9 rounded-full bg-[#EAEAE3]" />
                <div className="h-9 w-20 rounded-lg bg-[#EAEAE3]" />
              </div>

              <div className="px-7 pb-6 pt-6 lg:px-8 lg:pt-8">
                <div className="text-[32px] font-bold leading-[1.12]">Sign up</div>
                <div className="text-[32px] font-bold leading-[1.12]">for GSA Buzz</div>
              </div>

              <div className="flex flex-col gap-3 px-7 lg:px-8">
                <div className="h-[52px] w-full rounded-[12px] bg-[#EAEAE3]" />
                <div className="h-[52px] w-full rounded-[12px] bg-[#EAEAE3]" />
                <div className="h-[52px] w-full rounded-[12px] bg-[#EAEAE3] lg:hidden" />
              </div>

              <div className="mt-auto flex flex-col pt-8">
                <div className="px-8 pb-5 text-center">
                  <p className="text-xs">By continuing, you agree to Terms and Privacy</p>
                </div>
                <div className="h-[54px] w-full bg-[#E6E6E8]" />
              </div>
            </div>
          </div>
        </main>
      </div>
    </Skeleton>
  );
}

export function AppShellSkullet({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full flex-col bg-[#F7F7F5] md:flex-row">
      <aside className="hidden md:flex md:h-dvh md:w-[248px] md:shrink-0 md:flex-col md:border-r md:border-[rgba(26,26,24,0.08)] md:bg-white md:p-4">
        <Skeleton loading={true} id="app-shell-sidebar" label="Loading navigation">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 px-2 pt-2">
              <div className="h-7 w-7 rounded-lg bg-[#EAEAE3]" />
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium">GSA Buzz</span>
                <span className="text-xs">Batch 2 Thailand</span>
              </div>
            </div>
            <div className="h-12 w-full rounded-xl bg-[#EAEAE3]" />
            <div className="flex flex-col gap-2 pt-2">
              <div className="h-9 w-full rounded-lg bg-[#EAEAE3]" />
              <div className="h-9 w-full rounded-lg bg-[#EAEAE3]" />
              <div className="h-9 w-full rounded-lg bg-[#EAEAE3]" />
              <div className="h-9 w-full rounded-lg bg-[#EAEAE3]" />
            </div>
          </div>
        </Skeleton>
      </aside>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-8">
        {children}
      </main>
    </div>
  );
}

export function HubPageSkullet() {
  return (
    <Skeleton loading={true} id="hub-page-skullet" label="Loading Buzz Hub">
      <div className="flex flex-col gap-6 pb-8">
        <div className="flex flex-col gap-4 rounded-2xl border border-[rgba(26,26,24,0.08)] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium">Week 49 · Ends in 3d 14h</span>
            <div className="h-12 w-44 rounded-full bg-[#EAEAE3]" />
          </div>
          <div className="h-2 w-full rounded-full bg-[#EAEAE3]" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="h-12 rounded-xl bg-[#EAEAE3]" />
            <div className="h-12 rounded-xl bg-[#EAEAE3]" />
            <div className="h-12 rounded-xl bg-[#EAEAE3]" />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">Feed the Algorithm</h1>
            <p className="text-sm">Least-supported clips are served first</p>
          </div>
          <div className="h-11 w-32 rounded-full bg-[#EAEAE3]" />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="flex flex-col gap-4 rounded-2xl border border-[rgba(26,26,24,0.08)] bg-white p-5"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[#EAEAE3]" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">Ambassador Name</p>
                  <p className="text-xs">GSATHB2134</p>
                </div>
              </div>
              <div className="h-20 rounded-xl bg-[#EAEAE3]" />
              <div className="grid grid-cols-2 gap-3">
                <div className="h-12 rounded-full bg-[#EAEAE3]" />
                <div className="h-12 rounded-full bg-[#EAEAE3]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Skeleton>
  );
}

export function CommunityPageSkullet() {
  return (
    <Skeleton loading={true} id="community-page-skullet" label="Loading Community">
      <div className="flex flex-col gap-5 pb-8">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">Community</h1>
            <p className="text-sm">Weekly Top Supporters and Ambassador Directory</p>
          </div>
          <div className="h-8 w-36 rounded-xl bg-[#EAEAE3]" />
        </div>
        <div className="h-12 w-full rounded-xl bg-[#EAEAE3]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="h-40 rounded-2xl bg-[#EAEAE3]" />
          <div className="h-40 rounded-2xl bg-[#EAEAE3]" />
          <div className="h-40 rounded-2xl bg-[#EAEAE3]" />
        </div>
        <div className="h-56 rounded-2xl bg-[#EAEAE3]" />
      </div>
    </Skeleton>
  );
}

export function InboxPageSkullet() {
  return (
    <Skeleton loading={true} id="inbox-page-skullet" label="Loading Kudos Inbox">
      <div className="flex flex-col gap-5 pb-8">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">Kudos Inbox</h1>
            <p className="text-sm">Notes from ambassadors who supported your clips</p>
          </div>
          <div className="h-8 w-28 rounded-xl bg-[#EAEAE3]" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-16 rounded-full bg-[#EAEAE3]" />
          <div className="h-9 w-24 rounded-full bg-[#EAEAE3]" />
          <div className="h-9 w-24 rounded-full bg-[#EAEAE3]" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="flex flex-col gap-3 rounded-2xl border border-[rgba(26,26,24,0.08)] bg-white p-5"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[#EAEAE3]" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">Supporter Name</p>
                  <p className="text-xs">GSATHB2134 · Mission #1</p>
                </div>
              </div>
              <p className="text-sm">Great video pacing and clear tips</p>
            </div>
          ))}
        </div>
      </div>
    </Skeleton>
  );
}

export function ProfilePageSkullet() {
  return (
    <Skeleton loading={true} id="profile-page-skullet" label="Loading Profile">
      <div className="flex flex-col gap-6 pb-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Ambassador Profile</h1>
          <p className="text-sm">Manage your GSA Thailand identity and links</p>
        </div>
        <div className="flex flex-col gap-5 rounded-2xl border border-[rgba(26,26,24,0.08)] bg-white p-6">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-full bg-[#EAEAE3]" />
            <div className="space-y-1.5">
              <p className="text-lg font-medium">Ambassador Name</p>
              <p className="text-xs">GSATHB2134 · University</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="h-16 rounded-xl bg-[#EAEAE3]" />
            <div className="h-16 rounded-xl bg-[#EAEAE3]" />
            <div className="h-16 rounded-xl bg-[#EAEAE3]" />
          </div>
        </div>
        <div className="h-72 rounded-2xl border border-[rgba(26,26,24,0.08)] bg-white p-6" />
      </div>
    </Skeleton>
  );
}
