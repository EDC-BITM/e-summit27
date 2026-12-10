"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { CampusGeo, CategoryId } from "@/lib/campus/types";
import { isRanchiNight, istClock, liveEvents, nightCheat, useMinute } from "@/lib/campus/live";
import { categoryById } from "@/lib/campus/venues";
import { commit } from "@/lib/wanted";
import type { BuildingInfo, CampusScene } from "./scene/CampusScene";
import { buildingKindLabel, buildingLabel } from "./scene/labels";
import type { PlacedGate, PlacedVenue } from "./useCampus";

export type Banner = { id: string; isNew: boolean; complete: boolean; key: number };

/**
 * The 3D campus and its game-style HUD: radar, area name, venue pins,
 * building info card, day/night switch, proximity prompt and "venue
 * discovered" banners. During the fest it marks the venues where something
 * is running now, and after dark in Ranchi it opens in night mode. three.js
 * is loaded only once the map scrolls near the viewport.
 */
export function MapStage({
  geo,
  venues,
  gates,
  focus,
  filter,
  discovered,
  banner,
  onSelect,
}: {
  geo: CampusGeo;
  venues: PlacedVenue[];
  gates: PlacedGate[];
  focus: { id: string; key: number } | null;
  filter: CategoryId | null;
  discovered: string[];
  banner: Banner | null;
  onSelect: (id: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<CampusScene | null>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const tooltipRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const radarRef = useRef<HTMLCanvasElement>(null);
  const onSelectRef = useRef(onSelect);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [near, setNear] = useState<string | null>(null);
  const [topDown, setTopDown] = useState(false);
  const [hiddenBanner, setHiddenBanner] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  const minute = useMinute();
  const [night, setNight] = useState(() => nightCheat.on || (minute !== null && isRanchiNight(minute)));
  const nightRef = useRef(night);
  // the clicked building, remembered with the venue focus it was picked under
  const [building, setBuilding] = useState<{ info: BuildingInfo; focusKey: number | undefined } | null>(null);
  const focusKey = useRef<number | undefined>(undefined);

  useEffect(() => {
    onSelectRef.current = onSelect;
    focusKey.current = focus?.key;
    nightRef.current = night;
  });

  // the NIGHTSHIFT cheat
  useEffect(
    () =>
      nightCheat.subscribe(() => {
        sceneRef.current?.setNight(true);
        setNight(true);
        commit("night");
      }),
    [],
  );

  // Build the scene once the map is close to the viewport.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    let cancelled = false;
    const start = () => {
      setStatus("loading");
      import("./scene/CampusScene")
        .then(({ CampusScene }) => {
          if (cancelled) return;
          sceneRef.current = new CampusScene({
            container: el,
            geo,
            venues,
            gates,
            ui: { labels: labels.current, tooltip: tooltipRef.current!, area: areaRef.current!, hint: hintRef.current!, radar: radarRef.current! },
            reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
            onSelect: (id) => onSelectRef.current(id),
            onNear: setNear,
            onBuilding: (info) => setBuilding(info ? { info, focusKey: focusKey.current } : null),
          });
          if (nightRef.current) sceneRef.current.setNight(true);
          setStatus("ready");
        })
        .catch(() => !cancelled && setStatus("error"));
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        start();
      },
      { rootMargin: "400px 0px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [geo, venues, gates]);

  useEffect(() => {
    sceneRef.current?.setFilter(filter);
  }, [filter, status]);

  const live = useMemo(() => liveEvents(venues.filter((v) => v.at), minute), [venues, minute]);
  const liveIds = [...new Set(live.map((l) => l.venue.id))];
  const liveKey = liveIds.join(",");
  useEffect(() => {
    sceneRef.current?.setLive(liveKey ? liveKey.split(",") : []);
  }, [liveKey, status]);

  useEffect(() => {
    if (focus) sceneRef.current?.setActive(focus.id);
  }, [focus, status]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setHiddenBanner(banner.key), banner.complete ? 3600 : 2600);
    return () => clearTimeout(t);
  }, [banner]);

  const placed = venues.filter((v) => v.at);
  const found = placed.filter((v) => discovered.includes(v.id)).length;
  const nearVenue = near ? venues.find((v) => v.id === near) : null;
  const bannerVenue = banner && banner.key !== hiddenBanner ? venues.find((v) => v.id === banner.id) : null;
  const color = (v: PlacedVenue) => categoryById[v.categories[0]].color;
  const card = building && building.focusKey === focus?.key ? building.info : null;

  return (
    <div
      ref={wrapRef}
      tabIndex={0}
      aria-label="3D map of the BIT Mesra campus. Click a building to zoom in. Drag to pan, Shift + drag to rotate, Ctrl + scroll to zoom. With the map focused: W A S D to move, Q and E to rotate, Enter to open a nearby venue."
      className="absolute inset-0 touch-none overflow-hidden bg-[#0d0918] select-none focus:outline-none focus-visible:ring-4 focus-visible:ring-yellow/70 focus-visible:ring-inset"
      data-lenis-prevent-touch
      onPointerDownCapture={() => setTouched(true)}
      onKeyDownCapture={() => setTouched(true)}
    >
      {/* labels (positioned by the scene every frame) */}
      <div className="pointer-events-none absolute inset-0 z-10">
        {placed.map((v) => {
          const on = focus?.id === v.id;
          const done = discovered.includes(v.id);
          const isLive = liveIds.includes(v.id);
          return (
            <button
              key={v.id}
              ref={(el) => {
                if (el) labels.current.set(v.id, el);
                else labels.current.delete(v.id);
              }}
              type="button"
              onClick={() => onSelect(v.id)}
              aria-label={`${v.name}: ${v.events.length} events`}
              aria-pressed={on}
              style={{ visibility: "hidden" }}
              className="group pointer-events-auto absolute top-0 left-0 data-[dim=true]:opacity-30"
            >
              <span
                className={cn(
                  "relative flex -translate-x-1/2 -translate-y-full items-center border-2 border-ink p-[3px] text-ink shadow-[3px_3px_0_0_var(--color-ink)] transition-[gap,padding] duration-200",
                  "gap-0 group-hover:gap-1.5 group-hover:pr-2 group-data-[near=true]:gap-1.5 group-data-[near=true]:pr-2",
                  on && "outline-2 outline-offset-2 outline-cream",
                )}
                style={{ background: color(v) }}
              >
                {isLive && (
                  <span className="label absolute -top-[17px] left-1/2 flex -translate-x-1/2 items-center gap-1 border-2 border-ink bg-red px-1 text-[8.5px] leading-[12px] text-cream">
                    <span className="size-[5px] animate-rec rounded-full bg-cream" />
                    Live
                  </span>
                )}
                <span className="display grid size-[20px] place-items-center bg-ink text-[13px] leading-none text-cream">
                  {done ? "✓" : v.index + 1}
                </span>
                <span className="display max-w-0 overflow-hidden text-[14px] leading-none whitespace-nowrap transition-[max-width] duration-200 group-hover:max-w-[240px] group-focus-visible:max-w-[240px] group-data-[near=true]:max-w-[240px]">
                  {v.name}
                </span>
              </span>
            </button>
          );
        })}
        {gates.map((g) => (
          <span
            key={g.id}
            ref={(el) => {
              if (el) labels.current.set(g.id, el);
              else labels.current.delete(g.id);
            }}
            style={{ visibility: "hidden" }}
            className="group absolute top-0 left-0"
          >
            <span
              className={cn(
                "label flex -translate-x-1/2 -translate-y-1/2 items-center border-2 border-ink px-1.5 py-[2px] text-[9px] whitespace-nowrap shadow-[2px_2px_0_0_var(--color-ink)]",
                g.name === "Main gate" ? "bg-cream text-ink" : "bg-ink text-cream/80",
              )}
            >
              ◆ <span className="hidden group-data-[near=true]:inline">&nbsp;{g.name}</span>
              <span className="group-data-[near=true]:hidden">&nbsp;{g.name === "Main gate" ? g.name : "Gate"}</span>
            </span>
          </span>
        ))}
      </div>

      {/* hover tooltip */}
      <div
        ref={tooltipRef}
        data-show="false"
        className="label pointer-events-none absolute top-0 left-0 z-30 border-2 border-ink bg-cream px-2 py-1 text-[10px] text-ink opacity-0 shadow-[3px_3px_0_0_var(--color-pink)] transition-opacity data-[show=true]:opacity-100"
      />

      {/* controls */}
      <div className="absolute top-3 right-3 z-40 flex flex-col gap-1.5 sm:gap-2">
        <HudButton label="Zoom in" onClick={() => sceneRef.current?.zoom(0.65)}>+</HudButton>
        <HudButton label="Zoom out" onClick={() => sceneRef.current?.zoom(1.5)}>−</HudButton>
        <HudButton label="Rotate left" onClick={() => sceneRef.current?.rotate(Math.PI / 4)}>⟲</HudButton>
        <HudButton label="Rotate right" onClick={() => sceneRef.current?.rotate(-Math.PI / 4)}>⟳</HudButton>
        <HudButton
          label={topDown ? "Switch to 3D view" : "Switch to top-down map"}
          onClick={() => setTopDown(sceneRef.current?.toggleTopDown() ?? false)}
          small
        >
          {topDown ? "3D" : "2D"}
        </HudButton>
        <HudButton
          label={night ? "Switch to daytime" : "Switch to night"}
          onClick={() => {
            sceneRef.current?.setNight(!night);
            setNight(!night);
            if (!night) commit("night");
          }}
        >
          {night ? "☀" : "☾"}
        </HudButton>
        <HudButton label="Reset view" onClick={() => sceneRef.current?.reset()}>⤢</HudButton>
      </div>

      <p
        className={cn(
          "label pointer-events-none absolute top-3 left-3 z-40 hidden max-w-[260px] border-2 border-cream/30 bg-ink/80 px-2 py-1.5 text-[9.5px] leading-[1.6] text-cream/75 transition-opacity duration-500 md:block",
          (touched || card || live.length > 0) && "opacity-0",
        )}
      >
        Click a building to zoom in
        <br />
        Drag · move &nbsp;|&nbsp; Shift + drag · tilt &amp; turn
        <br />
        Ctrl + scroll · zoom &nbsp;|&nbsp; WASD · Q/E · Enter
      </p>

      {/* happening now (during the fest) */}
      {live.length > 0 && minute !== null && (
        <div
          className={cn(
            "absolute top-3 left-1/2 z-40 w-max max-w-[min(340px,calc(100%-120px))] -translate-x-1/2 shadow-[4px_4px_0_0_var(--color-pink)]",
            card && "max-sm:hidden",
          )}
          aria-live="polite"
        >
          <p className="label flex items-center gap-1.5 border-2 border-ink bg-red px-2 py-[3px] text-[10px] text-cream">
            <span className="size-[7px] animate-rec rounded-full bg-cream" />
            Live now · {istClock(minute * 60_000)} IST
          </p>
          {live.slice(0, 3).map((l) => (
            <button
              key={`${l.venue.id}-${l.name}`}
              type="button"
              onClick={() => onSelect(l.venue.id)}
              className="flex w-full items-baseline justify-between gap-3 border-2 border-t-0 border-ink bg-ink/90 px-2 py-1.5 text-left hover:bg-ink"
            >
              <span className="display truncate text-[15px] leading-none text-yellow">{l.name}</span>
              <span className="label shrink-0 text-[9px] text-cream/70">
                {l.venue.short} · till {istClock(l.ends)}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* building info card */}
      <AnimatePresence>
        {card && (
          <motion.div
            key={card.index}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.25 }}
            className="absolute top-3 left-3 z-40 w-[min(260px,calc(100%-80px))] border-2 border-ink bg-cream text-ink shadow-[4px_4px_0_0_var(--color-pink)]"
            aria-live="polite"
          >
            <div className="flex items-start justify-between gap-2 border-b-2 border-ink bg-yellow px-3 py-2">
              <div className="min-w-0">
                <p className="label text-[9.5px]">{buildingKindLabel(card)}</p>
                <p className="display mt-0.5 text-[20px] leading-[1]">{buildingLabel(card)}</p>
              </div>
              <button
                type="button"
                aria-label="Close building info"
                onClick={() => sceneRef.current?.clearBuilding()}
                className="display grid size-7 shrink-0 place-items-center border-2 border-ink bg-cream text-[14px] leading-none hover:bg-ink hover:text-cream"
              >
                ✕
              </button>
            </div>
            <dl className="grid grid-cols-3 divide-x-2 divide-ink/15 px-1 py-2 text-center">
              <Stat label="Floors" value={`${card.floors}`} />
              <Stat label="Height" value={`${Math.round(card.height)} m`} />
              <Stat label="Area" value={`${Math.round(card.area / 10) * 10} m²`} />
            </dl>
            <p className="border-t-2 border-ink/15 px-3 py-1.5 font-mono text-[9.5px] text-ink/60">
              Footprint from OpenStreetMap · floors and height estimated
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* radar + discovery meter */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-40 w-[112px] sm:w-[156px]">
        <canvas ref={radarRef} className="block aspect-square w-full rounded-full shadow-[0_0_0_3px_var(--color-ink),5px_5px_0_3px_var(--color-pink)]" aria-hidden="true" />
        <div className="mt-3 flex gap-1">
          <span className="relative h-[7px] flex-[3] border border-ink bg-[#1d4429]">
            <span className="absolute inset-y-0 left-0 bg-green transition-[width] duration-500" style={{ width: `${placed.length ? (found / placed.length) * 100 : 0}%` }} />
          </span>
          <span className="relative h-[7px] flex-1 border border-ink bg-[#1b3550]">
            <span className="absolute inset-0 bg-cyan" style={{ width: found === placed.length && placed.length ? "100%" : "0%" }} />
          </span>
        </div>
        <p className="label mt-1 text-[9px] text-cream/80">
          Discovered {found}/{placed.length}
        </p>
      </div>

      {/* area name, bottom right */}
      <div className="pointer-events-none absolute right-3 bottom-8 z-40 max-w-[55%] text-right">
        <span
          ref={areaRef}
          className="display block truncate text-[22px] text-cream italic [-webkit-text-stroke:1px_var(--color-ink)] [text-shadow:2px_2px_0_var(--color-ink)] sm:text-[30px]"
        >
          BIT Mesra campus
        </span>
        <span className="label block text-[9.5px] text-yellow [text-shadow:1px_1px_0_var(--color-ink)]">Mesra · Ranchi</span>
      </div>

      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
        className="absolute right-2 bottom-2 z-40 bg-ink/80 px-1.5 py-[1px] font-mono text-[10px] text-cream/70 hover:text-yellow"
      >
        © OpenStreetMap contributors
      </a>

      {/* proximity prompt */}
      <AnimatePresence>
        {nearVenue && nearVenue.id !== focus?.id && (
          <motion.button
            key={nearVenue.id}
            type="button"
            onClick={() => onSelect(nearVenue.id)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 border-2 border-ink bg-ink/90 py-1.5 pr-3 pl-1.5 text-left shadow-[4px_4px_0_0_var(--color-yellow)] max-sm:bottom-[150px]"
          >
            <span className="label grid h-6 min-w-6 place-items-center bg-yellow px-1 text-[10px] text-ink">⏎</span>
            <span className="label text-[10.5px] text-cream">
              Open <span style={{ color: color(nearVenue) }}>{nearVenue.name}</span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* venue banner */}
      <AnimatePresence>
        {bannerVenue && banner && (
          <motion.div
            key={banner.key}
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="pointer-events-none absolute inset-x-0 top-[16%] z-50 px-6 text-center"
            aria-live="polite"
          >
            {banner.isNew && (
              <span className="label inline-block bg-green px-2 py-[3px] text-[10.5px] text-ink">
                {banner.complete ? "100% — every venue discovered" : "New venue discovered"}
              </span>
            )}
            <p
              className="display mt-2 text-[40px] leading-[0.9] [-webkit-text-stroke:2px_var(--color-ink)] [text-shadow:4px_4px_0_var(--color-ink)] sm:text-[68px]"
              style={{ color: color(bannerVenue) }}
            >
              {bannerVenue.name}
            </p>
            <p className="label mt-2 text-[11px] text-cream [text-shadow:1px_1px_0_var(--color-ink)]">
              {bannerVenue.events.length} {bannerVenue.events.length === 1 ? "event" : "events"} · {categoryById[bannerVenue.categories[0]].label}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        ref={hintRef}
        data-show="false"
        className="label pointer-events-none absolute inset-x-0 top-1/2 z-50 mx-auto w-fit -translate-y-1/2 border-2 border-ink bg-yellow px-3 py-2 text-[11px] text-ink opacity-0 transition-opacity duration-200 data-[show=true]:opacity-100"
      >
        Hold Ctrl / ⌘ and scroll to zoom
      </div>

      {status !== "ready" && (
        <div className="label absolute inset-0 z-50 grid place-items-center bg-[#0d0918] text-[11px] text-cream/60">
          {status === "error" ? "Couldn't start the 3D map on this device." : "Loading campus…"}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-1">
      <dt className="label text-[9px] text-ink/60">{label}</dt>
      <dd className="display text-[18px] leading-[1.1]">{value}</dd>
    </div>
  );
}

function HudButton({ children, label, onClick, small }: { children: React.ReactNode; label: string; onClick: () => void; small?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "display grid size-8 place-items-center border-2 sm:size-10 border-ink bg-yellow leading-none text-ink shadow-[3px_3px_0_0_var(--color-pink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
        small ? "text-[14px] sm:text-[16px]" : "text-[18px] sm:text-[22px]",
      )}
    >
      {children}
    </button>
  );
}
