"use client";

import { memo } from "react";
import dynamic from "next/dynamic";
import type { DealCard } from "@/components/ui/card-deal";

const CardDeal = dynamic(() => import("@/components/ui/card-deal"), { ssr: false });

const OBJECTIVES = [
  {
    title: "Validation",
    line: "Ensure startups undergo technical due diligence and viability checks before engaging with investors.",
    image: "/images/objectives/validation.jpg",
  },
  {
    title: "Seed Funding",
    line: "Facilitate immediate Soft Commitments or Letters of Intent (LOIs) through a high-stakes pitch environment.",
    image: "/images/objectives/seed-funding.jpg",
  },
  {
    title: "Strategic Mentorship",
    line: "Connect finalists with industry experts to guide them through post-pitch due diligence.",
    image: "/images/objectives/mentorship.jpg",
  },
  {
    title: "Ecosystem Building",
    line: "Bridge the gap between student innovators and the professional investment community.",
    image: "/images/objectives/ecosystem.jpg",
  },
];

const OBJECTIVE_CARDS: DealCard[] = OBJECTIVES.map((item) => ({
  label: `${item.title}: ${item.line}`,
  content: (
    <div className="relative h-full w-full overflow-hidden rounded-[14px] border border-[rgba(255,150,190,0.28)] bg-[var(--deal-bg,#12040d)] text-[var(--deal-ink,#ffffff)] [container-type:size]">
      <img
        src={item.image}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, color-mix(in srgb, var(--deal-bg, #12040d) 92%, transparent) 0%, color-mix(in srgb, var(--deal-bg, #12040d) 55%, transparent) 22%, transparent 45%, color-mix(in srgb, var(--deal-bg, #12040d) 58%, transparent) 64%, color-mix(in srgb, var(--deal-bg, #12040d) 94%, transparent) 100%)",
        }}
      />
      <div className="relative z-10 flex h-full flex-col justify-between p-[8cqw]">
        <span className="text-[7.5cqw] leading-[1.15] font-bold tracking-[-0.02em] drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
          {item.title}
        </span>
        <span className="text-[5cqw] leading-[1.48] text-[var(--deal-mute,#f6dbe5)] drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]">
          {item.line}
        </span>
      </div>
    </div>
  ),
}));

export const InvestorObjectivesDeal = memo(function InvestorObjectivesDeal() {
  return (
    <CardDeal
      cards={OBJECTIVE_CARDS}
      columns={4}
      aspect={1.18}
      radius={14}
      length={2.6}
      tint="#e00948"
      tintInk="#ffffff"
      shade="#07020a"
      curl={95}
      headroom={0.24}
      footroom={0.14}
      spotlight={false}
      className="my-4"
    >
      <div className="pointer-events-none absolute inset-x-0 top-[10svh] text-center px-5">
        <span className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-[#ffd678]">
          Core Objectives
        </span>
        <h3 className="mt-2 text-[clamp(24px,3vw,34px)] font-bold tracking-[-0.02em] text-white">
          What Powers the Deal Pipeline
        </h3>
      </div>
    </CardDeal>
  );
});
