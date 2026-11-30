"use client";

import type { ReactNode } from "react";
import { usePathname, useSelectedLayoutSegments } from "next/navigation";
import { Ssgoi, type SsgoiConfig, type SsgoiFramework } from "@ssgoi/react";
import { drill, fade, slide } from "@ssgoi/react/view-transitions";

const APP_SHELL_TABS = ["/hub", "/community", "/inbox", "/profile"] as const;
const INTERCEPTION_PREFIX = /^(?:\(\.\.\.\)|\(\.\.\)|\(\.\))+/;

const ssgoiConfig: SsgoiConfig = {
  layouts: [{ paths: APP_SHELL_TABS }],
  transitions: [
    {
      ordered: APP_SHELL_TABS,
      transition: slide(),
      preserveScroll: { from: false, to: false },
    },
    {
      from: "/",
      to: ["/privacy", "/terms"],
      bidirectional: true,
      transition: drill(),
    },
    {
      on: "/**",
      transition: fade(),
      priority: -1,
    },
  ],
};

const nextjsFramework: SsgoiFramework = {
  useRoute: () => {
    const pathname = usePathname();
    const segments = useSelectedLayoutSegments();
    if (pathname == null) return null;

    const cleanSegments = segments
      .filter((seg) => !(seg.startsWith("(") && seg.endsWith(")")))
      .map((seg) => seg.replace(INTERCEPTION_PREFIX, ""))
      .filter(Boolean);

    const renderedPath =
      cleanSegments.length > 0 ? `/${cleanSegments.join("/")}` : "/";

    return { pathname, renderedPath };
  },
};

export function SsgoiProvider({ children }: { children: ReactNode }) {
  return (
    <Ssgoi config={ssgoiConfig} framework={nextjsFramework}>
      {children}
    </Ssgoi>
  );
}
