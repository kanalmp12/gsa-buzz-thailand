"use client";

import { useEffect } from "react";
import { Toaster, toast } from "@yusufceng1z/ding-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useTheme } from "@/components/shell/ThemeContext";

export function DingToaster() {
  const { locale } = useLocale();
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    toast.configure({
      position: "top-center",
      theme: resolvedTheme,
      labels:
        locale === "th"
          ? {
              region: "การแจ้งเตือน",
              dismiss: "ปิดการแจ้งเตือน",
            }
          : {
              region: "Notifications",
              dismiss: "Dismiss notification",
            },
    });
  }, [locale, resolvedTheme]);

  // Promote Ding's viewport into the browser Top Layer whenever a toast is active
  // so floating toasts remain visible above <M3eDialog> (showModal) and <M3eBottomSheet>.
  useEffect(() => {
    const syncTopLayer = () => {
      const viewport = document.querySelector<HTMLElement>(".tst-viewport");
      if (!viewport || typeof viewport.showPopover !== "function") return;

      if (!viewport.hasAttribute("popover")) {
        viewport.setAttribute("popover", "manual");
      }

      const hasToasts = toast.getState().toasts.length > 0;
      try {
        if (hasToasts) {
          if (viewport.matches(":popover-open")) {
            viewport.hidePopover();
          }
          viewport.showPopover();
        } else if (viewport.matches(":popover-open")) {
          viewport.hidePopover();
        }
      } catch {
        // Fallback to standard fixed z-index stacking if browser blocks popover API.
      }
    };

    syncTopLayer();
    return toast.subscribe(syncTopLayer);
  }, []);

  return (
    <Toaster
      position="top-center"
      theme={resolvedTheme}
      labels={
        locale === "th"
          ? {
              region: "การแจ้งเตือน",
              dismiss: "ปิดการแจ้งเตือน",
            }
          : {
              region: "Notifications",
              dismiss: "Dismiss notification",
            }
      }
    />
  );
}
