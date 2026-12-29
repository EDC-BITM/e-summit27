"use client";

import { useEffect } from "react";
import { CursorLayers } from "@/components/summit/CursorLayers";
import "@/app_styles/site-cursor.css";

/** The homepage cursor on every other route, driven by the same script. */
export function SiteCursor() {
  useEffect(() => {
    // The script binds to the document, so it loads once per full page load.
    if (document.querySelector('script[data-summit="lens"]')) return;
    const script = document.createElement("script");
    script.dataset.summit = "lens";
    script.src = "/summit/lens.js";
    document.body.appendChild(script);
  }, []);

  return <CursorLayers />;
}
