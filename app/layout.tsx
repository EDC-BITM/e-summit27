import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./components/sections/hero/hero.css";
import "./components/sections/about/about.css";
import "./components/sections/pastSpeakers/pastSpeakers.css";
import "./components/sections/events/events.css";
import "./components/sections/venue/venue.css";
import "./components/sections/footer/footer.css";

export const metadata: Metadata = {
  title: "E-Summit 2026 | EDC BIT Mesra",
  description:
    "The official website of E-Summit 2026, organized by the Entrepreneurship Development Cell (EDC) of BIT Mesra. Join us for innovation, networking, and entrepreneurial opportunities.",
  icons: {
    icon: "/secret-pathways-assets/generated/edc-globe-logo.webp",
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/secret-pathways-assets/fonts.css" />
      </head>
      <body
        suppressHydrationWarning
        data-layout-hero="b"
        data-layout-story="b"
        data-layout-gallery="b"
        data-layout-curriculum="b"
        data-layout-closing="b"
        data-layout-footer="b"
      >
        {children}
      </body>
    </html>
  );
}
