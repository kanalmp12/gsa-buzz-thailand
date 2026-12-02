import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai, Plus_Jakarta_Sans } from "next/font/google";
import { SsgoiLayoutBoundary } from "@ssgoi/react";
import { LocaleProvider } from "@/components/i18n/LocaleContext";
import { BuzzSkulletProvider } from "@/components/shared/SkulletSkeletons";
import { DingToaster } from "@/components/shell/DingToaster";
import { ColorSchemeBootstrap } from "@/components/shell/ColorSchemeBootstrap";
import { SsgoiProvider } from "@/components/shell/SsgoiProvider";
import { ThemeProvider } from "@/components/shell/ThemeContext";
import { getServerLocale } from "@/lib/i18n-server";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-latin",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  variable: "--font-thai",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "GSA Buzz — #TeamGoogle Thailand",
  description:
    "Closed peer-support video queue and Kudos exchange for Batch 2 Google Student Ambassadors in Thailand.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FAF8F3",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialLocale = await getServerLocale();

  return (
    <html
      lang={initialLocale}
      className={`${plusJakarta.variable} ${notoSansThai.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <meta name="text-scale" content="scale" />
      </head>
      <body className="min-h-dvh bg-surface-container-low text-on-surface antialiased selection:bg-primary-container selection:text-on-primary-container">
        <ColorSchemeBootstrap />
        <LocaleProvider initialLocale={initialLocale}>
          <ThemeProvider>
            <BuzzSkulletProvider>
              <div className="relative z-0 min-h-dvh overflow-x-clip">
                <SsgoiProvider>
                  <SsgoiLayoutBoundary>{children}</SsgoiLayoutBoundary>
                </SsgoiProvider>
              </div>
              <DingToaster />
            </BuzzSkulletProvider>
          </ThemeProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
