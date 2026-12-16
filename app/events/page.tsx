import type { Metadata } from "next";
import "@/app_styles/subpages.css";
import "@/app_styles/events.css";
import { SubpageBackground } from "@/components/SubpageBackground";
import { SiteFooter } from "@/components/SiteFooter";
import { EventsExperience } from "@/components/EventsExperience";

export const metadata: Metadata = {
  title: "Events — E-Summit '27",
};

export default function EventsPage() {
  return (
    <div className="subpage-root events-root">
      <SubpageBackground />
      <EventsExperience />
      <SiteFooter />
    </div>
  );
}
