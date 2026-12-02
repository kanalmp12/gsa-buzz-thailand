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
import { Check } from "lucide-react";
import { M3eButton } from "@m3e/react/button";
import { M3eButtonGroup } from "@m3e/react/button-group";
import {
  LOCALE_COOKIE,
  messages,
  type AppMessages,
  type Locale,
} from "@/lib/i18n";
import styles from "./LocaleSwitcher.module.css";

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: AppMessages;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = next;
    try {
      window.localStorage.setItem(LOCALE_COOKIE, next);
    } catch {
      // Ignore storage errors in restricted environments.
    }
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax`;
  }, []);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      t: messages[locale],
    }),
    [locale, setLocale],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used inside LocaleProvider");
  }
  return ctx;
}

const languageOptions = [
  { id: "th", label: "ภาษาไทย", shortLabel: "TH" },
  { id: "en", label: "English", shortLabel: "EN" },
] as const;

export function LocaleSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale } = useLocale();

  return (
    <M3eButtonGroup
      variant="connected"
      size="small"
      aria-label={locale === "th" ? "เลือกภาษา" : "Language"}
      className={styles.group}
      data-compact={compact || undefined}
      onKeyDown={(event) => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
        event.preventDefault();
        const next = locale === "th" ? "en" : "th";
        setLocale(next);
        event.currentTarget.querySelector<HTMLElement>(`[lang="${next}"]`)?.focus();
      }}
    >
      {languageOptions.map(({ id, label, shortLabel }) => (
        <M3eButton
          key={id}
          className={styles.option}
          type="button"
          variant="tonal"
          size="small"
          toggle
          selected={locale === id}
          tabIndex={locale === id ? 0 : -1}
          lang={id}
          aria-label={label}
          onBeforeInput={(event) => {
            if (locale === id) event.preventDefault();
          }}
          onChange={() => setLocale(id)}
        >
          <Check slot="selected-icon" aria-hidden="true" />
          {compact ? shortLabel : label}
        </M3eButton>
      ))}
    </M3eButtonGroup>
  );
}
