import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next") ?? "/hub";
  const safeNext = next.startsWith("/") ? next : "/hub";

  if (!code) {
    return NextResponse.redirect(`${requestUrl.origin}/?error=auth_missing_code`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(`${requestUrl.origin}/?error=auth_exchange_failed`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: existing } = await supabase
      .from("users")
      .select("uid")
      .eq("uid", user.id)
      .maybeSingle();

    const avatarUrl =
      typeof user.user_metadata?.avatar_url === "string"
        ? user.user_metadata.avatar_url
        : typeof user.user_metadata?.picture === "string"
          ? user.user_metadata.picture
          : null;

    if (!existing) {
      await supabase.from("users").insert({
        uid: user.id,
        email: user.email ?? "",
        avatar_url: avatarUrl,
      });
    } else if (avatarUrl) {
      await supabase
        .from("users")
        .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
        .eq("uid", user.id);
    }
  }

  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";

  if (isLocalEnv) {
    return NextResponse.redirect(`${requestUrl.origin}${safeNext}`);
  }
  if (forwardedHost) {
    return NextResponse.redirect(`https://${forwardedHost}${safeNext}`);
  }
  return NextResponse.redirect(`${requestUrl.origin}${safeNext}`);
}
