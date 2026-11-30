"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GSA_ID_REGEX, isValidVideoUrl, normalizeGsaId } from "@/lib/buzz";
import { verifyOfficialGsaServer } from "@/lib/gsa-roster-server";
import { sanitizeSocialLinks } from "@/lib/social";
import type {
  ActionResult,
  ClipItem,
  SocialLinkItem,
  UserProfile,
} from "@/types/buzz";

export async function completeOnboardingAction(input: {
  gsa_id: string;
  nickname: string;
  university: string;
  social_links?: SocialLinkItem[];
  social_handle?: string;
}): Promise<ActionResult<UserProfile>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Please sign in with Google first." };
  }

  const gsaId = normalizeGsaId(input.gsa_id ?? "");
  const nickname = (input.nickname ?? "").trim();
  const university = (input.university ?? "").trim();
  const cleanLinks = sanitizeSocialLinks(input.social_links, input.social_handle);
  const primaryHandle = cleanLinks[0]?.handle ?? null;

  if (!GSA_ID_REGEX.test(gsaId)) {
    return {
      ok: false,
      error: "GSA ID must match GSATHB followed by 4 digits (e.g. GSATHB2134)",
    };
  }

  const officialGsa = await verifyOfficialGsaServer(gsaId);
  if (!officialGsa) {
    return {
      ok: false,
      error:
        "GSA ID not found in the official GSA Thailand Batch 2 roster (googlestudentambassador.info)",
    };
  }
  if (nickname.length < 1 || nickname.length > 40) {
    return {
      ok: false,
      error: "Nickname must be between 1 and 40 characters",
    };
  }
  if (university.length < 2 || university.length > 120) {
    return {
      ok: false,
      error: "Select or enter your university",
    };
  }

  const avatarUrl =
    typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : typeof user.user_metadata?.picture === "string"
        ? user.user_metadata.picture
        : null;

  const { data, error } = await supabase
    .from("users")
    .upsert(
      {
        uid: user.id,
        email: user.email ?? "",
        gsa_id: gsaId,
        nickname,
        university,
        social_handle: primaryHandle,
        social_links: cleanLinks,
        avatar_url: avatarUrl,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "uid" },
    )
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: `GSA ID ${gsaId} is already registered to another account`,
      };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/hub");
  revalidatePath("/community");
  revalidatePath("/inbox");
  revalidatePath("/profile");

  const profile = data as UserProfile;
  return {
    ok: true,
    data: {
      ...profile,
      social_links: sanitizeSocialLinks(profile.social_links, profile.social_handle),
    },
  };
}

export async function updateProfileAction(input: {
  nickname: string;
  university: string;
  social_links?: SocialLinkItem[];
  social_handle?: string;
}): Promise<ActionResult<UserProfile>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required" };
  }

  const nickname = (input.nickname ?? "").trim();
  const university = (input.university ?? "").trim();
  const cleanLinks = sanitizeSocialLinks(input.social_links, input.social_handle);
  const primaryHandle = cleanLinks[0]?.handle ?? null;

  if (nickname.length < 1 || nickname.length > 40) {
    return { ok: false, error: "Nickname must be between 1 and 40 characters" };
  }
  if (university.length < 2 || university.length > 120) {
    return { ok: false, error: "Select or enter your university" };
  }

  const { data, error } = await supabase
    .from("users")
    .update({
      nickname,
      university,
      social_handle: primaryHandle,
      social_links: cleanLinks,
      updated_at: new Date().toISOString(),
    })
    .eq("uid", user.id)
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/hub");
  revalidatePath("/community");
  revalidatePath("/inbox");
  revalidatePath("/profile");

  const profile = data as UserProfile;
  return {
    ok: true,
    data: {
      ...profile,
      social_links: sanitizeSocialLinks(profile.social_links, profile.social_handle),
    },
  };
}

export async function submitMissionClipAction(input: {
  video_urls: string[];
  mission_number: 1 | 2 | 3;
}): Promise<ActionResult<ClipItem>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required" };
  }

  const cleanUrls = (input.video_urls ?? [])
    .map((u) => u.trim())
    .filter((u) => u.length > 0);

  if (cleanUrls.length === 0) {
    return { ok: false, error: "Please provide at least one video URL" };
  }
  if (cleanUrls.length > 4) {
    return { ok: false, error: "Maximum 4 platform links per mission" };
  }
  if (cleanUrls.some((u) => !isValidVideoUrl(u))) {
    return {
      ok: false,
      error: "Please enter valid video URLs starting with https://",
    };
  }

  const { data, error } = await supabase.rpc("submit_clip_multi", {
    p_video_urls: cleanUrls,
    p_mission_number: input.mission_number,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/hub");
  revalidatePath("/profile");

  return { ok: true, data: data as ClipItem };
}

export async function confirmBuzzAction(input: {
  clip_id: string;
  kudos_message: string;
}): Promise<
  ActionResult<{
    clip_id: string;
    buzz_count: number;
    weekly_support_count: number;
    unlocked_tickets: number;
  }>
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required" };
  }

  const message = (input.kudos_message ?? "").trim();
  if (message.length < 5 || message.length > 280) {
    return {
      ok: false,
      error: "Kudos note must be between 5 and 280 characters",
    };
  }

  const { data, error } = await supabase.rpc("confirm_buzz", {
    p_clip_id: input.clip_id,
    p_kudos_message: message,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/hub");
  revalidatePath("/community");
  revalidatePath("/inbox");

  return {
    ok: true,
    data: data as {
      clip_id: string;
      buzz_count: number;
      weekly_support_count: number;
      unlocked_tickets: number;
    },
  };
}

export async function fetchBuzzQueueAction(input?: {
  exclude_ids?: string[];
}): Promise<ActionResult<ClipItem[]>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required" };
  }

  const { data, error } = await supabase.rpc("get_buzz_queue", {
    p_exclude_ids: input?.exclude_ids ?? [],
    p_soft_cap: 5,
    p_limit: 3,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, data: (data ?? []) as ClipItem[] };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
