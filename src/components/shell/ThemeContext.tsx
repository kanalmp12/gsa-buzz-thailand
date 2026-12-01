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
    // Ignore storage errors in restricted environments.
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
  resolved: ResolvedTheme,
) {
  if (typeof document === "undefined") return;
  const metaContent = preference === "system" ? "light dark" : preference;
  let meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "color-scheme";
    document.head.appendChild(meta);
  }
  meta.content = metaContent;

  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.themePreference = preference;

  // Keep browser chrome theme-color in sync for manual overrides
  const themeColorMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]:not([media])',
  );
  const nextColor = resolved === "dark" ? "#0B1120" : "#F8FAFC";
  if (themeColorMeta) {
    themeColorMeta.content = nextColor;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    readStoredPreference(),
  );
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() =>
    getSystemTheme(),
  );

  const resolvedTheme: ResolvedTheme =
    preference === "system" ? systemTheme : preference;

  // Apply to <meta name="color-scheme"> and document dataset on mount & change
  useEffect(() => {
    applyThemeToDocument(preference, resolvedTheme);
  }, [preference, resolvedTheme]);

  // Listen to OS color scheme changes (never retroactively delete user's stored preference)
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? "dark" : "light");
    };
    setSystemTheme(mql.matches ? "dark" : "light");
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  // Sync preference across browser tabs via storage event
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== COLOR_SCHEME_STORAGE_KEY) return;
      const next: ThemePreference =
        e.newValue === "light" || e.newValue === "dark" ? e.newValue : "system";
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
      // Theme still applies to current session even if storage is blocked.
    }
  }, []);

  // Modern Web Guidance 2-state toggle:
  // Target = opposite of currently rendered scheme.
  // If target matches system preference, remove stored value (return to system);
  // otherwise store literal target ("light" or "dark").
  const toggleQuickTheme = useCallback(() => {
    const currentSys = getSystemTheme();
    const currentRendered: ResolvedTheme =
      preference === "system" ? currentSys : preference;
    const target: ResolvedTheme = currentRendered === "dark" ? "light" : "dark";
    if (target === currentSys) {
      setPreference("system");
    } else {
      setPreference(target);
    }
  }, [preference, setPreference]);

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

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}

/**
 * Compact 2-state quick toggle for App Bar / Landing Header.
 * Switches between the opposite of the currently rendered theme and returns to System when matching OS.
 */
export function ThemeToggleCompact({ className = "" }: { className?: string }) {
  const { resolvedTheme, toggleQuickTheme } = useTheme();
  const { locale } = useLocale();
  const isTh = locale === "th";
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? resolvedTheme === "dark" : false;
  const label = isDark
    ? isTh
      ? "สลับเป็นโหมดสว่าง"
      : "Switch to light theme"
    : isTh
      ? "สลับเป็นโหมดมืด"
      : "Switch to dark theme";

  return (
    <button
      type="button"
      onClick={toggleQuickTheme}
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 stroke-[2] text-[#FBBF24]" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
      )}
    </button>
  );
}

/**
 * Full 3-state segmented control (System / Light / Dark) for Profile settings surface.
 */
export function ThemeModeSegmented() {
  const { preference, systemTheme, setPreference } = useTheme();
  const { locale } = useLocale();
  const isTh = locale === "th";
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentSystemLabel =
    mounted && systemTheme === "dark"
      ? isTh
        ? "มืด"
        : "Dark"
      : isTh
        ? "สว่าง"
        : "Light";

  const options: Array<{
    id: ThemePreference;
    icon: typeof Monitor;
    label: string;
    sub?: string;
  }> = [
    {
      id: "system",
      icon: Monitor,
      label: isTh ? "ตามระบบ" : "System",
      sub: mounted
        ? isTh
          ? `ตอนนี้: ${currentSystemLabel}`
          : `Now: ${currentSystemLabel}`
        : undefined,
    },
    {
      id: "light",
      icon: Sun,
      label: isTh ? "สว่าง" : "Light",
    },
    {
      id: "dark",
      icon: Moon,
      label: isTh ? "มืด" : "Dark",
    },
  ];

  return (
    <div
      role="radiogroup"
      aria-label={isTh ? "ธีมการแสดงผล" : "Appearance theme"}
      className="grid grid-cols-3 gap-2"
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = mounted ? preference === opt.id : opt.id === "system";
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setPreference(opt.id)}
            className={`thai-safe flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border px-3 py-2 text-xs font-semibold transition-colors ${
              active
                ? "border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue-ink)]"
                : "border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <Icon className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            <span>{opt.label}</span>
            {opt.sub ? (
              <span className="text-[10px] font-normal opacity-80">
                {opt.sub}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
