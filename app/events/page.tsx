import type { Metadata } from "next";
import "@/app_styles/subpages.css";
import "@/app_styles/events.css";
import "@/app_styles/events-stage.css";
import { SiteFooter } from "@/components/SiteFooter";
import { EventsExperience } from "@/components/EventsExperience";
import { inter } from "@/components/events/fonts";

export const metadata: Metadata = {
  title: "Events — E-Summit '27",
};

export default function EventsPage() {
  return (
    <div className={`subpage-root events-root ${inter.variable}`}>
      <EventsExperience />
      <SiteFooter />
    </div>
  );
}
