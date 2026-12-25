import { Orbitron, Saira_Condensed } from "next/font/google";

export const sairaCondensed = Saira_Condensed({
  subsets: ["latin"],
  weight: "800",
  variable: "--font-saira-condensed",
  display: "swap",
});

export const orbitron = Orbitron({
  subsets: ["latin"],
  weight: ["700", "900"],
  variable: "--font-orbitron",
  display: "swap",
});
