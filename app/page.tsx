"use client";

import { useEffect } from "react";
import About from "./components/sections/about/About";
import Events from "./components/sections/events/Events";
import Footer from "./components/sections/footer/Footer";
import Hero from "./components/sections/hero/Hero";
import PastSpeakers from "./components/sections/pastSpeakers/pastSpeakers";
import Venue from "./components/sections/venue/Venue";

declare global {
  interface Window {
    __esummitLoadPromise?: Promise<void>;
  }
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Unable to load ${src}`));
    document.body.appendChild(script);
  });
}

export default function HomePage() {
  useEffect(() => {
    if (!window.__esummitLoadPromise) {
      window.__esummitLoadPromise = (async () => {
        await loadScript("/secret-pathways-assets/three.min.js");
        await loadScript("/secret-pathways-assets/esummit.js");
      })();
      window.__esummitLoadPromise.catch((error) => {
        console.error("E-Summit initialization failed:", error);
      });
    }
  }, []);

  return (
    <main>
      <div className="page" id="top">
        <Hero />
        <About />
        <PastSpeakers />
        <Events />
        <Venue />
        <Footer />
      </div>
      <div className="rail" id="rail" />
    </main>
  );
}
