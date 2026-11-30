"use client";

import dynamic from "next/dynamic";
import { HubPageSkullet } from "@/components/shared/SkulletSkeletons";
import type { BuzzHubClientProps } from "./BuzzHubClient";

const BuzzHubClientDynamic = dynamic<BuzzHubClientProps>(
  () => import("./BuzzHubClient").then((mod) => mod.BuzzHubClient),
  {
    ssr: false,
    loading: () => <HubPageSkullet />,
  },
);

export function BuzzHubLoader(props: BuzzHubClientProps) {
  return <BuzzHubClientDynamic {...props} />;
}
