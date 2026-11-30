import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FeedbackClient } from "@/components/feedback/FeedbackClient";
import type { SystemFeedbackItem } from "@/types/buzz";

export const metadata: Metadata = {
  title: "Bug & Idea Bounty — GSA Buzz",
  description:
    "Report bugs or suggest features for GSA Buzz and earn special Admin Bonus Honey and University Buzz More points.",
};

export const dynamic = "force-dynamic";

export default async function FeedbackPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  let initialHistory: SystemFeedbackItem[] = [];
  try {
    const { data, error } = await supabase
      .from("system_feedback")
      .select("*")
      .eq("user_uid", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (!error && Array.isArray(data)) {
      initialHistory = data as SystemFeedbackItem[];
    }
  } catch {
    initialHistory = [];
  }

  return <FeedbackClient initialHistory={initialHistory} />;
}
