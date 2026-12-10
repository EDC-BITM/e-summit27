"use client";

import { cn } from "@/lib/cn";
import type { CategoryId } from "@/lib/campus/types";
import { categoryById } from "@/lib/campus/venues";
import type { PlacedVenue } from "./useCampus";

export function VenuePanel({
  venues,
  active,
  filter,
  onSelect,
  discovered,
  onBack,
}: {
  venues: PlacedVenue[];
  active: PlacedVenue | null;
  filter: CategoryId | null;
  onSelect: (id: string) => void;
  discovered: string[];
  onBack: () => void;
}) {
  if (!active) {
    const list = venues.filter(
      (v) => !filter || v.categories.includes(filter) || v.events.some((e) => e.category === filter),
    );
    return (
      <div>
        <p className="label text-[10.5px] text-cream/60">{list.length} venues · tap one to fly there</p>
        <ul className="mt-3 space-y-2">
          {list.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => onSelect(v.id)}
                className="flex w-full items-center gap-3 border-2 border-cream/25 bg-ink px-3 py-2.5 text-left transition-colors hover:border-yellow"
              >
                <span
                  className="display grid size-[26px] shrink-0 place-items-center border-2 border-ink text-[14px] text-ink"
                  style={{ background: categoryById[v.categories[0]].color }}
                >
                  {discovered.includes(v.id) ? "✓" : v.index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="display block text-[19px] leading-tight text-cream">{v.name}</span>
                  <span className="label block truncate text-[9.5px] text-cream/55">
                    {v.events.map((e) => e.name).join(" · ")}
                  </span>
                </span>
                {!v.at && <span className="label shrink-0 bg-cream/10 px-1.5 py-[2px] text-[9px] text-cream/70">Pin soon</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div>
      <button type="button" onClick={onBack} className="label text-[10.5px] text-pink hover:underline">
        ← All venues
      </button>
      <div className="mt-3 flex items-start gap-3">
        <span
          className="display grid size-[38px] shrink-0 place-items-center border-2 border-ink text-[22px] text-ink"
          style={{ background: categoryById[active.categories[0]].color }}
        >
          {active.index + 1}
        </span>
        <div>
          <h3 className="display text-[32px] leading-[0.95] text-cream">{active.name}</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {active.categories.map((c) => (
              <span key={c} className="label px-1.5 py-[2px] text-[9.5px] text-ink" style={{ background: categoryById[c].color }}>
                {categoryById[c].label}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-4 text-[14.5px] leading-[1.45] text-cream/80">{active.blurb}</p>

      <h4 className="label mt-5 text-[10.5px] text-cream/60">Happening here</h4>
      <ul className="mt-2 divide-y-2 divide-cream/10 border-2 border-cream/25">
        {active.events.map((e) => (
          <li key={e.name} className={cn("flex items-center gap-3 px-3 py-2.5", filter && e.category !== filter && "opacity-45")}>
            <span className="size-2.5 shrink-0" style={{ background: categoryById[e.category].color }} />
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-semibold text-cream">{e.name}</span>
              <span className="label block text-[9.5px] text-cream/55">{e.when}</span>
            </span>
          </li>
        ))}
      </ul>

      {!active.at && (
        <p className="label mt-5 border-2 border-dashed border-cream/30 px-3 py-2 text-[10px] text-cream/70">
          Exact location being confirmed — pin coming soon
        </p>
      )}
    </div>
  );
}
