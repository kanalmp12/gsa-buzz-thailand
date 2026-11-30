"use client";

import dynamic from "next/dynamic";
import {
  AppShellSkullet,
  HubPageSkullet,
} from "@/components/shared/SkulletSkeletons";
import type { AppShellProps } from "@/components/shell/AppShellClient";

const DynamicAppShellClient = dynamic(
  () =>
    import("@/components/shell/AppShellClient").then(
      (mod) => mod.AppShellClient,
    ),
  {
    ssr: false,
    loading: () => (
      <AppShellSkullet>
        <HubPageSkullet />
      </AppShellSkullet>
    ),
  },
);

export function AppShellLoader(props: AppShellProps) {
  return <DynamicAppShellClient {...props} />;
}
