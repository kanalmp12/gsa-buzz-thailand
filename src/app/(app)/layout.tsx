import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBangkokWeekId } from "@/lib/buzz";
import { sanitizeSocialLinks } from "@/lib/social";
import { AppShellLoader } from "@/components/shell/AppShellLoader";
import type { ClipItem, UserProfile } from "@/types/buzz";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const weekId = getBangkokWeekId();

  const avatarUrl =
    typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : typeof user.user_metadata?.picture === "string"
        ? user.user_metadata.picture
        : null;

  let { data: profile } = await supabase
    .from("users")
    .select("*")
    .eq("uid", user.id)
    .maybeSingle();

  if (!profile) {
    const { data: inserted } = await supabase
      .from("users")
      .insert({
        uid: user.id,
        email: user.email ?? "",
        avatar_url: avatarUrl,
      })
      .select("*")
      .single();
    profile = inserted;
  }

  const rawProfile = profile as Partial<UserProfile> | null;
  const safeProfile: UserProfile = {
    uid: rawProfile?.uid ?? user.id,
    email: rawProfile?.email ?? user.email ?? "",
    gsa_id: rawProfile?.gsa_id ?? null,
    nickname: rawProfile?.nickname ?? null,
    university: rawProfile?.university ?? null,
    social_handle: rawProfile?.social_handle ?? null,
    social_links: sanitizeSocialLinks(
      rawProfile?.social_links,
      rawProfile?.social_handle,
    ),
    avatar_url: rawProfile?.avatar_url ?? avatarUrl,
    total_supports_all_time: rawProfile?.total_supports_all_time ?? 0,
    created_at: rawProfile?.created_at ?? new Date().toISOString(),
    updated_at: rawProfile?.updated_at ?? new Date().toISOString(),
  };

  const [myClipsRes, weeklySupportRes, kudosCountRes] = await Promise.all([
    supabase
      .from("clips")
      .select("*")
      .eq("creator_uid", user.id)
      .eq("week_id", weekId)
      .order("mission_number", { ascending: true }),
    supabase
      .from("supports")
      .select("support_id", { count: "exact", head: true })
      .eq("supporter_uid", user.id)
      .eq("week_id", weekId),
    supabase
      .from("supports")
      .select("support_id", { count: "exact", head: true })
      .eq("creator_uid", user.id)
      .eq("week_id", weekId),
  ]);

  return (
    <AppShellLoader
      initialProfile={safeProfile}
      initialMyClips={(myClipsRes.data ?? []) as ClipItem[]}
      initialWeeklySupportCount={weeklySupportRes.count ?? 0}
      initialKudosCount={kudosCountRes.count ?? 0}
      weekId={weekId}
    >
      {children}
    </AppShellLoader>
  );
}
