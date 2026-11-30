"use client";

import dynamic from "next/dynamic";
import { InboxPageSkullet } from "@/components/shared/SkulletSkeletons";
import type { InboxClientProps } from "./InboxClient";

const InboxClientDynamic = dynamic<InboxClientProps>(
  () => import("./InboxClient").then((mod) => mod.InboxClient),
  {
    ssr: false,
    loading: () => <InboxPageSkullet />,
  },
);

export function InboxLoader(props: InboxClientProps) {
  return <InboxClientDynamic {...props} />;
}
