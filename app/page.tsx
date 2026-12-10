import { Cheats } from "@/components/layout/Cheats";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { Preloader } from "@/components/layout/Preloader";
import { SectionRail } from "@/components/layout/SectionRail";
import { SmoothScroll } from "@/components/layout/SmoothScroll";
import { About } from "@/components/sections/About";
import { CampusMapSection } from "@/components/sections/CampusMapSection";
import { Countdown } from "@/components/sections/Countdown";
import { Events } from "@/components/sections/Events";
import { Faq } from "@/components/sections/Faq";
import { Finale } from "@/components/sections/Finale";
import { Hero } from "@/components/sections/Hero";
import { HowToJoin } from "@/components/sections/HowToJoin";
import { Roles } from "@/components/sections/Roles";
import { Speakers } from "@/components/sections/Speakers";
import { Tape } from "@/components/ui/Tape";
import { tapeRoles } from "@/lib/content";

export default function HomePage() {
  return (
    <>
      <Preloader />
      <SmoothScroll />
      <Header />
      <SectionRail />
      <main>
        <Hero />
        <Tape items={tapeRoles} rotate={-2} className="mt-10" />
        <About />
        <CampusMapSection />
        <Events />
        <Speakers />
        <HowToJoin />
        <Countdown />
        <Roles />
        <Faq />
        <Finale />
      </main>
      <Footer />
      <Cheats />
    </>
  );
}
