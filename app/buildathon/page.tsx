import type { Metadata } from "next";
import "@/app_styles/buildathon.css";
import { BuildathonPage } from "@/components/buildathon/BuildathonPage";

export const metadata: Metadata = {
  title: "BUILDATHON — 36-Hour Flagship Hackathon | E-Summit '27 BIT Mesra",
  description:
    "BUILDATHON is the flagship 36-hour product and engineering hackathon of E-Summit '27 at BIT Mesra. 36 hours, real problems, real impact.",
};

export default function BuildathonRoutePage() {
  return <BuildathonPage />;
}
