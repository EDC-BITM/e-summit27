import type { Metadata } from "next";
import "@/app_styles/subpages.css";
import { SpeakersExperience } from "@/components/SpeakersExperience";

export const metadata: Metadata = {
  title: "Speakers — E-Summit '27",
  description:
    "Who's Taking the Stage? E-Summit '27 3D auditorium stage, speaker reveal countdown, and past speakers.",
};

export default function SpeakersPage() {
  return (
    <div
      className="subpage-root bg-[#07020a]"
      style={{ background: "#0D0D0D" }}
    >
      <SpeakersExperience />
    </div>
  );
}
