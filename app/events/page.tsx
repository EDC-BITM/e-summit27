import type { Metadata } from "next";
import "@/app_styles/subpages.css";
import "@/app_styles/events.css";
import "@/app_styles/events-stage.css";
import { SiteFooter } from "@/components/SiteFooter";
import { EventsExperience } from "@/components/EventsExperience";

export const metadata: Metadata = {
  title: "Events — E-Summit '27",
};

export default function EventsPage() {
  return (
    <div className="subpage-root events-root">
      <EventsExperience />
      <SiteFooter />
    </div>
  );
}
