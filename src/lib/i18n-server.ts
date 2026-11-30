import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, normalizeLocale, type Locale } from "@/lib/i18n";

/**
 * Resolves initial UI locale on the server:
 * 1. Explicit user cookie (`gsa_buzz_locale`)
 * 2. Device/browser `Accept-Language` header (Thai primary fallback)
 */
export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const saved = cookieStore.get(LOCALE_COOKIE)?.value;
  if (saved === "th" || saved === "en") {
    return saved;
  }

  const headerStore = await headers();
  const acceptLang = headerStore.get("accept-language") ?? "";
  if (acceptLang.toLowerCase().startsWith("en") && !acceptLang.toLowerCase().includes("th")) {
    return "en";
  }

  return normalizeLocale(saved ?? "th");
}
