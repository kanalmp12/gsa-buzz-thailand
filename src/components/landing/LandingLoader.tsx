"use client";

import dynamic from "next/dynamic";
import type { LandingClientProps } from "@/components/landing/LandingClient";
import { LandingPageSkullet } from "@/components/shared/SkulletSkeletons";

const DynamicLandingClient = dynamic(
  () =>
    import("@/components/landing/LandingClient").then(
      (mod) => mod.LandingClient,
    ),
  {
    ssr: false,
    loading: () => <LandingPageSkullet />,
  },
);

export function LandingLoader(props: LandingClientProps) {
  return <DynamicLandingClient {...props} />;
}
