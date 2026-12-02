"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const COLOR_SCHEME_STORAGE_KEY = "color-scheme";

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  systemTheme: ResolvedTheme;
  setPreference: (next: ThemePreference) => void;
  toggleQuickTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = window.localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    // A blocked storage API should not prevent changing the current theme.
  }
  return "system";
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyThemeToDocument(
  preference: ThemePreference,
  resolvedTheme: ResolvedTheme,
) {
  if (typeof document === "undefined") return;

  const colorSchemeMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (colorSchemeMeta) {
    colorSchemeMeta.content = preference === "system" ? "light dark" : preference;
  }

  document.documentElement.dataset.theme = resolvedTheme;
  document.documentElement.dataset.themePreference = preference;

  const themeColorMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]:not([media])',
  );
  if (themeColorMeta) {
    themeColorMeta.content = resolvedTheme === "dark" ? "#14120C" : "#FAF8F3";
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(
    readStoredPreference,
  );
  // Keep the server and hydration render stable. The early root script handles
  // first paint; this state synchronizes M3 components after hydration.
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>("light");
  const resolvedTheme = preference === "system" ? systemTheme : preference;

  useEffect(() => {
    setSystemTheme(getSystemTheme());
  }, []);

  useEffect(() => {
    applyThemeToDocument(preference, resolvedTheme);
  }, [preference, resolvedTheme]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? "dark" : "light");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== COLOR_SCHEME_STORAGE_KEY) return;
      const next: ThemePreference =
        event.newValue === "dark" || event.newValue === "light"
          ? event.newValue
          : "system";
      setPreferenceState(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try {
      if (next === "system") {
        window.localStorage.removeItem(COLOR_SCHEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, next);
      }
    } catch {
      // The selection still applies to this tab if storage is unavailable.
    }
  }, []);

  const toggleQuickTheme = useCallback(() => {
    const currentSystem = getSystemTheme();
    const target = resolvedTheme === "dark" ? "light" : "dark";
    setPreference(target === currentSystem ? "system" : target);
  }, [resolvedTheme, setPreference]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolvedTheme,
      systemTheme,
      setPreference,
      toggleQuickTheme,
    }),
    [preference, resolvedTheme, systemTheme, setPreference, toggleQuickTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}

export function ThemeToggleCompact({ className = "" }: { className?: string }) {
  const { resolvedTheme, toggleQuickTheme } = useTheme();
  const { locale } = useLocale();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";
  const label =
    locale === "th"
      ? isDark
        ? "สลับเป็นโหมดสว่าง"
        : "สลับเป็นโหมดมืด"
      : isDark
        ? "Switch to light theme"
        : "Switch to dark theme";

  return (
    <button
      type="button"
      onClick={toggleQuickTheme}
      aria-label={label}
      title={label}
      className={`m3e-morph-pill inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:bg-primary-container hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-on-primary-container" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}

export function ThemeModeSegmented() {
  const { preference, systemTheme, setPreference } = useTheme();
  const { locale } = useLocale();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const options: Array<{
    id: ThemePreference;
    icon: typeof Monitor;
    label: string;
    detail?: string;
  }> = [
    {
      id: "system",
      icon: Monitor,
      label: locale === "th" ? "ตามระบบ" : "System",
      detail: mounted
        ? locale === "th"
          ? `ตอนนี้: ${systemTheme === "dark" ? "มืด" : "สว่าง"}`
          : `Now: ${systemTheme}`
        : undefined,
    },
    { id: "light", icon: Sun, label: locale === "th" ? "สว่าง" : "Light" },
    { id: "dark", icon: Moon, label: locale === "th" ? "มืด" : "Dark" },
  ];

  return (
    <div
      role="group"
      aria-label={locale === "th" ? "ธีมการแสดงผล" : "Appearance theme"}
      className="grid grid-cols-3 gap-1.5 rounded-[20px] bg-surface-container p-1.5"
    >
      {options.map(({ id, icon: Icon, label, detail }) => {
        const active = mounted ? preference === id : id === "system";
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => setPreference(id)}
            className={`m3e-morph-pill thai-safe flex min-h-14 flex-col items-center justify-center gap-1 px-2 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              active
                ? "rounded-[22px] bg-primary text-on-primary shadow-sm"
                : "rounded-[14px] bg-transparent text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0 stroke-[2]" aria-hidden="true" />
            <span>{label}</span>
            {detail ? (
              <span className="text-[10px] font-normal opacity-85">{detail}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
