"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function isStandalone() {
  const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || navigatorWithStandalone.standalone === true;
}

function isIos() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function InstallPwaButton() {
  const { locale } = useLocale();
  const { showToast } = useAppShell();
  const isTh = locale === "th";
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (isStandalone()) {
      setInstalled(true);
      return;
    }

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPrompt);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (installed) return null;

  async function handleInstall() {
    const prompt = installPrompt;
    if (prompt) {
      setInstallPrompt(null);
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        showToast(
          choice.outcome === "accepted"
            ? (isTh ? "เพิ่ม GSA Buzz ลงในอุปกรณ์แล้ว" : "GSA Buzz was added to your device")
            : (isTh ? "ยกเลิกการติดตั้งแล้ว" : "Installation was canceled"),
          choice.outcome === "accepted" ? "success" : "info",
        );
      } catch {
        showToast(isTh ? "เปิดเมนูเบราว์เซอร์แล้วเลือกติดตั้งแอป" : "Open your browser menu and choose Install app", "info");
      }
      return;
    }

    showToast(
      isIos()
        ? (isTh
          ? "แตะแชร์ แล้วเลือก เพิ่มไปยังหน้าจอโฮม"
          : "Tap Share, then choose Add to Home Screen")
        : (isTh
          ? "เปิดเมนูเบราว์เซอร์ แล้วเลือก ติดตั้งแอป หรือ เพิ่มไปยังหน้าจอหลัก"
          : "Open your browser menu, then choose Install app or Add to Home screen"),
      "info",
    );
  }

  return (
    <button
      type="button"
      onClick={() => void handleInstall()}
      className="m3e-morph-tile flex min-h-[52px] w-full items-center gap-3 rounded-[18px] bg-secondary-container px-4 py-3 text-left text-sm font-bold text-on-secondary-container transition-colors hover:bg-secondary-container/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <Download className="h-[18px] w-[18px] shrink-0 stroke-[2]" aria-hidden="true" />
      <span>{isTh ? "ติดตั้งแอป GSA Buzz" : "Install GSA Buzz"}</span>
    </button>
  );
}
