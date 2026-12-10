"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { events, site, type EventCard } from "@/lib/content";
import { commit } from "@/lib/wanted";
import { Chip } from "@/components/ui/Chip";
import { EventArt } from "@/components/ui/EventArt";
import { ArrowRight } from "@/components/ui/Icons";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Tilt } from "@/components/ui/Tilt";

const kindTone = {
  Flagship: "green",
  Competition: "yellow",
  Workshop: "pink",
} as const;

export function Events() {
  return (
    <section id="events" className="relative scroll-mt-24 bg-cream px-4 py-28 text-ink md:px-[30px]">
      <div className="mx-auto max-w-[1380px]">
        <SectionHeading
          index={events.index}
          chipTone="ink"
          top={events.titleTop}
          bottom={events.titleBottom}
          topClass="text-ink"
          bottomClass="text-pink"
          blurb={events.blurb}
          blurbClass="text-ink"
          aside={
            <div className="mt-5 flex flex-wrap gap-2">
              {(Object.keys(kindTone) as (keyof typeof kindTone)[]).map((k) => (
                <Chip key={k} tone={kindTone[k]} className="text-[10px]">
                  {k}
                </Chip>
              ))}
            </div>
          }
        />

        <div className="mt-16 grid gap-x-7 gap-y-9 md:grid-cols-2 xl:grid-cols-3">
          {events.cards.map((card, i) => (
            <Reveal key={card.n} delay={(i % 3) * 0.12}>
              <Tilt className="h-full">
                <Card card={card} />
              </Tilt>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Card({ card }: { card: EventCard }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <article
      className="group relative flex h-full flex-col border-[3px] border-ink bg-ink text-cream shadow-[8px_8px_0_0_var(--color-ink)] transition-shadow duration-200 hover:shadow-[12px_12px_0_0_var(--color-pink)]"
      onMouseLeave={() => setFlipped(false)}
    >
      <div className="relative aspect-[400/230] overflow-hidden border-b-[3px] border-ink">
        <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-105">
          <EventArt art={card.art} hue={card.hue} id={card.n} />
        </div>
        <Chip tone={kindTone[card.kind]} className="absolute top-3 left-3 !border-ink text-[10px]">
          {card.kind}
        </Chip>
        <Chip tone="ink" className="absolute top-3 right-3 !border-cream/0 text-[10px]">
          Event {card.n}
        </Chip>
        <button
          type="button"
          onClick={() => {
            setFlipped((f) => !f);
            commit("intel");
          }}
          className="label absolute right-3 bottom-3 border-2 border-ink bg-cream px-2 py-[3px] text-[10px] text-ink opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
          aria-expanded={flipped}
        >
          {flipped ? "Close intel" : "Event intel"}
        </button>

        {/* intel overlay */}
        <div
          className={cn(
            "absolute inset-0 flex flex-col justify-between bg-yellow p-4 text-ink transition-[clip-path] duration-300 ease-out",
            flipped ? "[clip-path:inset(0_0_0_0)]" : "[clip-path:inset(0_0_100%_0)]",
          )}
        >
          <div className="label flex justify-between text-[10px]">
            <span>Event intel</span>
            <span>Event {card.n}</span>
          </div>
          <dl className="grid grid-cols-[86px_1fr] gap-y-2">
            {card.meta.map((m) => (
              <div key={m.k} className="contents">
                <dt className="label text-[10px] text-ink/60">{m.k}</dt>
                <dd className="display text-[18px] leading-tight">{m.v}</dd>
              </div>
            ))}
          </dl>
          <a href={site.registerUrl} target="_blank" rel="noopener noreferrer" className="label text-[10.5px] underline underline-offset-4">
            Register for this ↗
          </a>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="display text-[34px] leading-none">{card.name}</h3>
        <p className="mt-3 text-[14.5px] leading-[1.45] text-cream/70">{card.body}</p>
      </div>

      <div className="flex items-stretch border-t-2 border-cream/80">
        <div className="flex flex-1 items-center gap-3 px-5 py-3">
          <span className="label text-[10px] text-cream/60">{card.footK}</span>
          <span className="display text-[20px] leading-none text-yellow">{card.footV}</span>
        </div>
        <a
          href={site.registerUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Register for ${card.name}`}
          className="m-2 grid w-[50px] place-items-center border-2 border-ink bg-yellow text-ink transition-colors hover:bg-pink"
        >
          <ArrowRight />
        </a>
      </div>
    </article>
  );
}
