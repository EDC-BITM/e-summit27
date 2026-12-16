import type { Metadata } from "next";
import "@/app_styles/subpages.css";
import "@/app_styles/sponsors.css";
import { SubpageBackground } from "@/components/SubpageBackground";
import { SiteFooter } from "@/components/SiteFooter";
import { SponsorsContent } from "@/components/SponsorsContent";

export const metadata: Metadata = {
  title: "Sponsors — E-Summit '27",
};

export default function SponsorsPage() {
  return (
    <div className="subpage-root">
      <SubpageBackground />
      <SponsorsContent />
      <SiteFooter />
    </div>
  );
}
