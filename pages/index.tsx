import Head from "next/head";
import { useEffect } from "react";
import { Masthead } from "@/components/summit/Masthead";
import { Hero } from "@/components/summit/Hero";
import { Concert } from "@/components/summit/Concert";
import { Lineup } from "@/components/summit/Lineup";
import { EventMap } from "@/components/summit/EventMap";
import { Speakers } from "@/components/summit/Speakers";
import { Venue } from "@/components/summit/Venue";
import { Invitation } from "@/components/summit/Invitation";
import { Registration } from "@/components/summit/Registration";
import { Footer } from "@/components/summit/Footer";

// The scroll and WebGL controllers share document state. Load them in order
// after hydration and only once per document, including in React Strict Mode.
const controllers = [
  "chapters",
  "surface",
  "optics",
  "field",
  "campus-map",
  "main",
  "reflection",
  "auditorium",
  "stories",
  "scroll",
  "lens",
  "dissolve",
];

export default function HomePage() {
  useEffect(() => {
    if (document.querySelector("script[data-summit]")) return;
    if (location.hash === "#schedule") {
      location.replace("#dates");
    }
    for (const name of controllers) {
      const script = document.createElement("script");
      script.dataset.summit = name;
      script.src = "/summit/" + name + ".js";
      script.async = false;
      document.body.appendChild(script);
    }
  }, []);

  return (
    <>
      <Head>
        <title>E-Summit &apos;27 | EDC BIT Mesra</title>
        <meta
          name="description"
          content="Join EDC at BIT Mesra, Ranchi, 5–7 March 2027 for The Economy of Ideas. Explore events, speakers and registration."
        />
        <meta name="theme-color" content="#070609" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
      </Head>
      <Masthead />
      <main>
        <Hero />
        <div className="chapters">
          <Concert />
          <Lineup />
          <EventMap />
          <Speakers />
          <Venue />
          <Invitation />
          <Registration />
          <div className="earth-turn" aria-hidden="true" />
        </div>
      </main>
      <Footer />
    </>
  );
}
