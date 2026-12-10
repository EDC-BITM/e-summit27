"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import type { CategoryId } from "@/lib/campus/types";
import { useDiscovered } from "@/lib/campus/useDiscovered";
import { categories } from "@/lib/campus/venues";
import { commit } from "@/lib/wanted";
import { MapStage, type Banner } from "./MapStage";
import { useCampus } from "./useCampus";
import { VenuePanel } from "./VenuePanel";

/** Interactive 3D map of BIT Mesra: venue beacons, category filter and venue details. */
export function CampusMap() {
  const { geo, error, placedVenues, placedGates } = useCampus();
  const { ids: discovered, discover } = useDiscovered();
  const [filter, setFilter] = useState<CategoryId | null>(null);
  const [focus, setFocus] = useState<{ id: string; key: number } | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const activeVenue = placedVenues.find((v) => v.id === focus?.id) ?? null;

  const selectVenue = (id: string) => {
    const key = Date.now();
    setFocus({ id, key });
    const venue = placedVenues.find((v) => v.id === id);
    if (!venue?.at) return;
    const isNew = discover(id);
    const placed = placedVenues.filter((v) => v.at).map((v) => v.id);
    const complete = isNew && placed.every((p) => p === id || discovered.includes(p));
    commit("venue");
    if (new Set([...discovered, id]).size >= 3) commit("venues");
    setBanner({ id, isNew, complete, key });
  };

  return (
    <div className="mt-12">
      {/* filter */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter venues by category">
        <FilterChip on={filter === null} color="#fff6d6" onClick={() => setFilter(null)}>
          All venues
        </FilterChip>
        {categories.map((c) => (
          <FilterChip key={c.id} on={filter === c.id} color={c.color} onClick={() => setFilter(filter === c.id ? null : c.id)}>
            {c.label}
          </FilterChip>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="relative">
          <span className="label absolute -top-[13px] left-5 z-[60] border-2 border-ink bg-cream px-2 py-[3px] text-[10.5px] text-ink">
            Fig. 02 — BIT Mesra, Ranchi / 3D campus map
          </span>
          <div className="relative aspect-[4/5] overflow-hidden border-[3px] border-cream bg-[#0d0918] shadow-[12px_12px_0_0_var(--color-pink)] sm:aspect-[16/11] lg:aspect-auto lg:h-[680px]">
            {geo ? (
              <MapStage
                geo={geo}
                venues={placedVenues}
                gates={placedGates}
                focus={focus}
                filter={filter}
                discovered={discovered}
                banner={banner}
                onSelect={selectVenue}
              />
            ) : (
              <div className="label absolute inset-0 grid place-items-center text-[11px] text-cream/60">
                {error ? "Couldn't load the campus map." : "Loading campus…"}
              </div>
            )}
          </div>
        </div>

        <aside className="border-[3px] border-cream bg-ink-2 lg:h-[680px] lg:overflow-hidden">
          <div className="flex h-[52px] items-center justify-between border-b-[3px] border-cream bg-yellow px-5 text-ink">
            <span className="display text-[21px]">Venues</span>
            <span className="label text-[10px]">
              {discovered.filter((id) => placedVenues.some((v) => v.id === id && v.at)).length}/{placedVenues.filter((v) => v.at).length} discovered
            </span>
          </div>
          <div className="p-5 lg:h-[calc(100%-52px)] lg:overflow-y-auto" data-lenis-prevent>
            <VenuePanel
              venues={placedVenues}
              active={activeVenue}
              filter={filter}
              discovered={discovered}
              onSelect={selectVenue}
              onBack={() => setFocus(null)}
            />
          </div>
        </aside>
      </div>

      <p className="mt-6 font-mono text-[11px] text-cream/50">
        Buildings, roads and paths from OpenStreetMap; building heights and facades are generated. Click a building to zoom in. Drag to move, Shift + drag to turn, Ctrl / ⌘ + scroll or pinch to zoom.
      </p>
    </div>
  );
}

function FilterChip({ on, color, onClick, children }: { on: boolean; color: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "label flex items-center gap-2 border-2 px-2.5 py-[6px] text-[10.5px] transition-colors",
        on ? "border-ink text-ink shadow-[3px_3px_0_0_var(--color-pink)]" : "border-cream/30 text-cream/85 hover:border-cream",
      )}
      style={on ? { background: color } : undefined}
    >
      <span className="size-2.5 border border-ink" style={{ background: color }} />
      {children}
    </button>
  );
}
