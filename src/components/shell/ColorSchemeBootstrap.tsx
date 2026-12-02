"use client";

import { useRef } from "react";
import { useServerInsertedHTML } from "next/navigation";

export function ColorSchemeBootstrap() {
  const inserted = useRef(false);

  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;

    return (
      <script
        dangerouslySetInnerHTML={{
          __html: `try {
            const stored = localStorage.getItem("color-scheme");
            const preference = stored === "light" || stored === "dark" ? stored : "system";
            const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
            const resolved = preference === "system" ? (systemDark ? "dark" : "light") : preference;
            const meta = document.querySelector('meta[name="color-scheme"]');
            if (meta) meta.content = preference === "system" ? "light dark" : preference;
            document.documentElement.dataset.theme = resolved;
            document.documentElement.dataset.themePreference = preference;
          } catch (_) {}`,
        }}
      />
    );
  });

  return null;
}
