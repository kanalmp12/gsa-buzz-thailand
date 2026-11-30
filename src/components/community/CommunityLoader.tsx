"use client";

import dynamic from "next/dynamic";
import { CommunityPageSkullet } from "@/components/shared/SkulletSkeletons";
import type { CommunityClientProps } from "./CommunityClient";

const CommunityClientDynamic = dynamic<CommunityClientProps>(
  () => import("./CommunityClient").then((mod) => mod.CommunityClient),
  {
    ssr: false,
    loading: () => <CommunityPageSkullet />,
  },
);

export function CommunityLoader(props: CommunityClientProps) {
  return <CommunityClientDynamic {...props} />;
}
