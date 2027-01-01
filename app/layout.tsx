import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { TransitionProvider } from "@/components/TransitionProvider";
import { CURVED_WIPE_PREPAINT_SCRIPT } from "@/lib/curved-wipe";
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
        {/* Cover cross-router arrivals before the browser can paint the new body. */}
        <link rel="preload" href="/fonts/ClashDisplay-Variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: CURVED_WIPE_PREPAINT_SCRIPT }} />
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
