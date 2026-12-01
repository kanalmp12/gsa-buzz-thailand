"use client";

import type { ReactNode } from "react";
import { M3eTheme } from "@m3e/react/theme";
import { useTheme } from "@/components/shell/ThemeContext";

export function BuzzThemeProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();

  return (
    <M3eTheme
      color="#1A73E8"
      scheme={resolvedTheme}
      contrast="standard"
      variant="tonal-spot"
      motion="expressive"
      density={0}
    >
      {children}
    </M3eTheme>
  );
}
