import type { Metadata } from "next";
import { HomeExperience } from "@/components/HomeExperience";

export const metadata: Metadata = {
  title: "E-Summit '27 | EDC BIT Mesra",
};

export default function HomePage() {
  return <HomeExperience />;
}
