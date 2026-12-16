import type { Metadata } from "next";
import "@/app_styles/subpages.css";
import { SubpageBackground } from "@/components/SubpageBackground";
import { TypewriterMount } from "@/components/TypewriterMount";
import { ContactForm } from "@/components/ContactForm";

export const metadata: Metadata = {
  title: "Contact — E-Summit '27",
};

export default function ContactPage() {
  return (
    <div className="subpage-root">
      <SubpageBackground />
      <TypewriterMount>
        <ContactForm />
      </TypewriterMount>
    </div>
  );
}
