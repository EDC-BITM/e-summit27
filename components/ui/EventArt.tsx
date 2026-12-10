import type { EventCard } from "@/lib/content";

/** Neon line-art panel for an event card (stands in for photography). */
export function EventArt({ art, hue, id }: { art: EventCard["art"]; hue: EventCard["hue"]; id: string }) {
  const [bg, neon] = hue;
  const glow = `glow-${id}`;
  return (
    <svg viewBox="0 0 400 230" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true">
      <defs>
        <linearGradient id={`bg-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0e0b14" />
          <stop offset="1" stopColor={bg} />
        </linearGradient>
        <filter id={glow} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <pattern id={`grid-${id}`} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke={neon} strokeOpacity=".12" />
        </pattern>
      </defs>
      <rect width="400" height="230" fill={`url(#bg-${id})`} />
      <rect width="400" height="230" fill={`url(#grid-${id})`} />
      <g filter={`url(#${glow})`} fill="none" stroke={neon} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        {art === "chart" && (
          <>
            <path d="M60 180 L120 140 L170 160 L230 90 L280 110 L340 50" />
            <path d="M320 50 h20 v20" />
            <path d="M60 195 H350" strokeOpacity=".5" />
            {[90, 150, 210, 270, 330].map((x, i) => (
              <rect key={x} x={x - 9} y={200 - (i + 1) * 18} width="18" height={(i + 1) * 18 - 8} strokeWidth="2.5" strokeOpacity=".55" />
            ))}
          </>
        )}
        {art === "deck" && (
          <>
            <rect x="110" y="45" width="180" height="115" rx="4" />
            <path d="M200 160 V195 M165 195 H235" />
            <path d="M135 130 L170 100 L200 118 L250 72" />
            <circle cx="150" cy="70" r="10" />
          </>
        )}
        {art === "shark" && (
          <>
            <path d="M70 165 Q160 135 230 160 T360 160" />
            <path d="M170 150 L215 70 L245 150" />
            <path d="M60 190 Q150 165 230 188 T370 188" strokeOpacity=".5" />
          </>
        )}
        {art === "maze" && (
          <>
            <path d="M110 40 H290 V190 H110 V70 H260 V160 H140 V100 H230 V130 H170" />
            <circle cx="170" cy="130" r="6" fill={neon} />
          </>
        )}
        {art === "megaphone" && (
          <>
            <path d="M120 100 L250 55 V175 L120 130 Z" />
            <path d="M120 100 H95 V130 H120" />
            <path d="M140 136 L150 180 H175 L165 140" />
            <path d="M280 85 Q300 115 280 145 M300 70 Q330 115 300 160" strokeOpacity=".7" />
          </>
        )}
        {art === "pen" && (
          <>
            <path d="M200 40 L250 120 L200 190 L150 120 Z" />
            <path d="M200 40 V140" />
            <circle cx="200" cy="150" r="10" />
            <path d="M80 190 Q140 120 200 190 T320 190" strokeOpacity=".5" />
          </>
        )}
      </g>
      {/* city glow strip */}
      <rect y="205" width="400" height="25" fill={neon} fillOpacity=".08" />
    </svg>
  );
}
