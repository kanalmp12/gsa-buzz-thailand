import type { Metadata } from "next";
import { getBangkokWeekCountdown } from "@/lib/buzz";
import { ProfileLoader } from "@/components/profile/ProfileLoader";

export const metadata: Metadata = {
  title: "Profile — GSA Buzz",
};

export const dynamic = "force-dynamic";

export default function ProfilePage() {
  const weekCountdown = getBangkokWeekCountdown();

  return <ProfileLoader weekCountdown={weekCountdown} />;
}
