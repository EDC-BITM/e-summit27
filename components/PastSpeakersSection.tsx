import React from "react";
import Image from "next/image";

interface PastSpeakerCardItem {
  id: string;
  name: string;
  designation: string;
  organization: string;
  expertise: string;
  description: string;
  image: string;
}

const SAMPLE_PAST_SPEAKERS: PastSpeakerCardItem[] = [
  {
    id: "sample-1",
    name: "Aarav Mehta (Sample)",
    designation: "Founder & Chief Executive Officer",
    organization: "Lumen Labs · Placeholder Co.",
    expertise: "Product & SaaS",
    description:
      "Shared lessons on taking developer-first software from campus prototypes to global enterprise adoption.",
    image: "/images/speakers/sample-1.svg",
  },
  {
    id: "sample-2",
    name: "Priya Sharma (Sample)",
    designation: "VP of Product Design",
    organization: "Orbit Systems · Placeholder Co.",
    expertise: "Design Systems",
    description:
      "Spoke on crafting high-trust financial interfaces and scaling multidisciplinary product design teams.",
    image: "/images/speakers/sample-2.svg",
  },
  {
    id: "sample-3",
    name: "Rohan Das (Sample)",
    designation: "Chief Technology Officer",
    organization: "Nimbus AI · Placeholder Co.",
    expertise: "AI Infrastructure",
    description:
      "Explored applied agentic architectures, inference economics, and building resilient ML platforms.",
    image: "/images/speakers/sample-3.svg",
  },
  {
    id: "sample-4",
    name: "Sara Khan (Sample)",
    designation: "General Partner",
    organization: "Northwind Ventures · Placeholder Co.",
    expertise: "Venture Capital",
    description:
      "Unpacked what early-stage investors evaluate in founder-market fit, conviction, and capital efficiency.",
    image: "/images/speakers/sample-4.svg",
  },
  {
    id: "sample-5",
    name: "Kabir Sen (Sample)",
    designation: "Co-Founder & COO",
    organization: "VoltGrid Energy · Placeholder Co.",
    expertise: "Climate & DeepTech",
    description:
      "Discussed hardware-software execution, manufacturing supply chains, and deep-tech unit economics.",
    image: "/images/speakers/sample-5.svg",
  },
  {
    id: "sample-6",
    name: "Ananya Verma (Sample)",
    designation: "Head of Growth",
    organization: "FinPulse · Placeholder Co.",
    expertise: "Fintech & Growth",
    description:
      "Broke down community-led distribution, retention loops, and zero-to-one category creation.",
    image: "/images/speakers/sample-6.svg",
  },
];

export function PastSpeakersSection() {
  return (
    <section
      aria-labelledby="past-speakers-heading"
      className="relative border-t border-white/10 bg-gradient-to-b from-transparent via-[#07020a]/75 to-[#07020a]/95 px-4 py-20 sm:px-6 sm:py-24 md:px-8 lg:py-28"
    >
      <div className="mx-auto w-full max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="past-speakers-heading"
            className="text-balance text-[clamp(2rem,4.4vw,3.25rem)] leading-tight font-bold tracking-[-0.02em] text-white"
          >
            Past Speakers
          </h2>
          <p className="mt-4 text-pretty text-[15px] leading-relaxed text-[#e8b8cb]/80 sm:text-base">
            Meet the visionaries who have shared their insights and inspired the E-Summit
            community.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 sm:mt-14 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
          {SAMPLE_PAST_SPEAKERS.map((speaker) => (
            <article
              key={speaker.id}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-pink-300/15 bg-[#0f040b] transition-all duration-300 hover:-translate-y-1.5 hover:border-[#ff4fa3]/55 hover:shadow-[0_20px_45px_rgba(255,79,163,0.14)]"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#090207]">
                <Image
                  src={speaker.image}
                  alt={`${speaker.name} placeholder portrait`}
                  width={400}
                  height={500}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0f040b] via-[#0f040b]/50 to-transparent"
                />
                <span className="absolute top-3.5 left-3.5 rounded-full border border-pink-300/25 bg-[#07020a]/80 px-3 py-1 text-[11px] font-medium tracking-[0.08em] text-[#f5b4d0] uppercase backdrop-blur-sm">
                  {speaker.expertise}
                </span>
                <span className="absolute top-3.5 right-3.5 rounded-full border border-white/15 bg-[#07020a]/80 px-2.5 py-1 text-[10px] font-medium tracking-[0.08em] text-white/65 uppercase backdrop-blur-sm">
                  Sample
                </span>
              </div>

              <div className="flex flex-1 flex-col p-6 pt-4">
                <h3 className="text-xl font-bold tracking-[-0.015em] text-white transition-colors duration-300 group-hover:text-[#ffd6eb]">
                  {speaker.name}
                </h3>
                <p className="mt-1.5 text-sm font-semibold text-[#ff6aa8]">
                  {speaker.designation}
                </p>
                <p className="mt-0.5 text-xs font-medium tracking-[0.04em] text-[#e8b8cb]/70 uppercase">
                  {speaker.organization}
                </p>
                <p className="mt-4 text-sm leading-relaxed text-white/70">
                  {speaker.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
