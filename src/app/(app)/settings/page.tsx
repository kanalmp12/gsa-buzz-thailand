import type { Metadata } from "next";
import { getBangkokWeekCountdown } from "@/lib/buzz";
import { ProfileLoader } from "@/components/profile/ProfileLoader";

export const metadata: Metadata = {
  title: "Settings — GSA Buzz",
};

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  const weekCountdown = getBangkokWeekCountdown();

  return <ProfileLoader weekCountdown={weekCountdown} view="settings" />;
}
