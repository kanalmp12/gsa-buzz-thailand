import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai, Plus_Jakarta_Sans } from "next/font/google";
import { SsgoiLayoutBoundary } from "@ssgoi/react";
import { LocaleProvider } from "@/components/i18n/LocaleContext";
import { BuzzSkulletProvider } from "@/components/shared/SkulletSkeletons";
import { DingToaster } from "@/components/shell/DingToaster";
import { SsgoiProvider } from "@/components/shell/SsgoiProvider";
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
  themeColor: "#F7F7F5",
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
    >
      <head>
        <meta name="text-scale" content="scale" />
      </head>
      <body className="min-h-dvh bg-[#F7F7F5] text-[#1A1A18] antialiased selection:bg-[#D2E3FC] selection:text-[#174EA6]">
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
      </body>
    </html>
  );
}
