"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useSelectedLayoutSegments } from "next/navigation";
import { Ssgoi, type SsgoiConfig, type SsgoiFramework } from "@ssgoi/react";
import { slide } from "@ssgoi/react/view-transitions";

const APP_SHELL_TABS = [
  "/hub",
  "/community",
  "/inbox",
  "/profile",
  "/guide",
  "/feedback",
] as const;
const APP_SHELL_ROUTES = [
  ...APP_SHELL_TABS,
  "/tree",
  "/dex",
  "/settings",
  "/hub/tools",
] as const;
const INTERCEPTION_PREFIX = /^(?:\(\.\.\.\)|\(\.\.\)|\(\.\))+/;
const pageTransition = slide();

const ssgoiConfig: SsgoiConfig = {
  layouts: [{ paths: APP_SHELL_ROUTES }],
  transitions: [
    {
      ordered: APP_SHELL_TABS,
      transition: pageTransition,
      preserveScroll: { from: false, to: false },
    },
    {
      from: "/hub",
      to: "/hub/tools",
      bidirectional: true,
      transition: pageTransition,
      preserveScroll: { from: false, to: false },
    },
    {
      on: "/**",
      transition: pageTransition,
      priority: -1,
    },
  ],
};

const reducedMotionConfig: SsgoiConfig = {
  layouts: ssgoiConfig.layouts,
  transitions: [],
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
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => setPrefersReducedMotion(mediaQuery.matches);

    syncPreference();
    mediaQuery.addEventListener("change", syncPreference);
    return () => mediaQuery.removeEventListener("change", syncPreference);
  }, []);

  return (
    <Ssgoi
      config={prefersReducedMotion ? reducedMotionConfig : ssgoiConfig}
      framework={nextjsFramework}
    >
      {children}
    </Ssgoi>
  );
}
