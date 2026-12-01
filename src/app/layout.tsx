import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai, Plus_Jakarta_Sans } from "next/font/google";
import { SsgoiLayoutBoundary } from "@ssgoi/react";
import { LocaleProvider } from "@/components/i18n/LocaleContext";
import { BuzzSkulletProvider } from "@/components/shared/SkulletSkeletons";
import { DingToaster } from "@/components/shell/DingToaster";
import { SsgoiProvider } from "@/components/shell/SsgoiProvider";
import { ThemeProvider } from "@/components/shell/ThemeContext";
import { getServerLocale } from "@/lib/i18n-server";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-latin",
  display: "swap",
  weight: ["400", "500", "600"],
});

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  variable: "--font-thai",
  display: "swap",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "GSA Buzz — #TeamGoogle Thailand",
  description:
    "Closed peer-support video queue and Kudos exchange for Batch 2 Google Student Ambassadors in Thailand.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8FAFC" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1120" },
  ],
};

const COLOR_SCHEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem("color-scheme");var c=(s==="light"||s==="dark")?s:"light dark";var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content=c;var d=(s==="dark")||(s!=="light"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";document.documentElement.dataset.themePreference=(s==="light"||s==="dark")?s:"system";}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialLocale = await getServerLocale();

  return (
    <html
      lang={initialLocale}
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${notoSansThai.variable}`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script
          dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }}
        />
        <meta name="text-scale" content="scale" />
      </head>
      <body className="min-h-dvh bg-[var(--surface-canvas)] text-[var(--ink-primary)] antialiased selection:bg-[var(--accent-blue-soft)] selection:text-[var(--accent-blue-ink)]">
        <ThemeProvider>
          <LocaleProvider initialLocale={initialLocale}>
            <BuzzSkulletProvider>
              <div className="relative z-0 min-h-dvh overflow-x-clip">
                <SsgoiProvider>
                  <SsgoiLayoutBoundary>{children}</SsgoiLayoutBoundary>
                </SsgoiProvider>
              </div>
              <DingToaster />
            </BuzzSkulletProvider>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
