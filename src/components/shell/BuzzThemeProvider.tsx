"use client";

import type { ReactNode } from "react";
import { M3eTheme } from "@m3e/react/theme";

export function BuzzThemeProvider({ children }: { children: ReactNode }) {
  return (
    <M3eTheme
      color="#1A73E8"
      scheme="light"
      contrast="standard"
      variant="tonal-spot"
      motion="expressive"
      density={0}
    >
      {children}
    </M3eTheme>
  );
}
