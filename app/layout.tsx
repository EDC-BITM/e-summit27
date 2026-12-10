import type { Metadata, Viewport } from "next";
import { Anton, Bricolage_Grotesque, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { Reticle } from "@/components/layout/Reticle";
import "./globals.css";

const anton = Anton({ weight: "400", subsets: ["latin"], variable: "--font-anton", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: "E-Summit '27 | EDC BIT Mesra",
  description:
    "E-Summit '27 — BIT Mesra's flagship entrepreneurship festival, organised by the Entrepreneurship Development Cell. Three days of keynotes, competitions, investors and founders.",
  icons: { icon: "/images/edc-logo.webp" },
};

export const viewport: Viewport = {
  themeColor: "#0e0b14",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${anton.variable} ${bricolage.variable} ${jetbrains.variable}`}>
      <body suppressHydrationWarning>
        {children}
        <Reticle />
      </body>
    </html>
  );
}
