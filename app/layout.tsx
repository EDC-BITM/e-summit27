import type { Metadata, Viewport } from "next";
import { Anton, Bricolage_Grotesque, Instrument_Serif, JetBrains_Mono, Sora } from "next/font/google";
import type { ReactNode } from "react";
import { TransitionProvider } from "@/components/TransitionProvider";
import { CURVED_WIPE_PREPAINT_SCRIPT } from "@/lib/curved-wipe";
import { SiteNavbar } from "@/components/layout/SiteNavbar";
import "./globals.css";

const sora = Sora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sora",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const anton = Anton({ weight: "400", subsets: ["latin"], variable: "--font-anton", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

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
      className={`${sora.variable} ${instrumentSerif.variable} ${anton.variable} ${bricolage.variable} ${jetbrains.variable}`}
    >
      <head>
        {/* Cover cross-router arrivals before the browser can paint the new body. */}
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
