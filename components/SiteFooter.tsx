import React from "react";
import { TransitionLink } from "@/components/TransitionProvider";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <span>E-Summit &apos;27 — Showcase Skeleton</span>
        <div className="site-footer__links">
          <TransitionLink href="/">Home</TransitionLink>
          <TransitionLink href="/speakers">Speakers</TransitionLink>
          <TransitionLink href="/events">Events</TransitionLink>
          <TransitionLink href="/sponsors">Sponsors</TransitionLink>
          <TransitionLink href="/venue">Venue</TransitionLink>
          <TransitionLink href="/contact">Contact</TransitionLink>
        </div>
      </div>
    </footer>
  );
}
