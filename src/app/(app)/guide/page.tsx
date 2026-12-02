import type { Metadata } from "next";
import { GuideClient } from "@/components/guide/GuideClient";
import { getServerLocale } from "@/lib/i18n-server";

export const metadata: Metadata = {
  title: "15-Second Playbook & Policies — GSA Buzz",
  description:
    "Quick 3-step GSA Buzz playbook for Batch 2 ambassadors plus collapsible Terms, Privacy & Cookie policies.",
};

export default async function GuideAndPoliciesPage() {
  const locale = await getServerLocale();

  return <GuideClient locale={locale} />;
}
