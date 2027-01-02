import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { TransitionProvider } from "@/components/TransitionProvider";
import Script from "next/script";
import { SiteNavbar } from "@/components/layout/SiteNavbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "E-Summit '27 | EDC BIT Mesra",
  description:
    "E-Summit '27 — BIT Mesra's flagship entrepreneurship festival, organised by the Entrepreneurship Development Cell. Three days of keynotes, competitions, investors and founders.",
};

export const viewport: Viewport = {
  themeColor: "#07020a",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <link rel="preload" href="/fonts/ClashDisplay-Variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <Script src="/summit/entry.js" strategy="beforeInteractive" />
      </head>
      <body suppressHydrationWarning>
        <TransitionProvider>
          <SiteNavbar />
          {children}
        </TransitionProvider>
      </body>
    </html>
  );
}
