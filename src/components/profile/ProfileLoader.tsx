"use client";

import dynamic from "next/dynamic";
import type { ProfileClientProps } from "@/components/profile/ProfileClient";
import { ProfilePageSkullet } from "@/components/shared/SkulletSkeletons";

const DynamicProfileClient = dynamic(
  () =>
    import("@/components/profile/ProfileClient").then(
      (mod) => mod.ProfileClient,
    ),
  {
    ssr: false,
    loading: () => <ProfilePageSkullet />,
  },
);

export function ProfileLoader(props: ProfileClientProps) {
  return <DynamicProfileClient {...props} />;
}
