/** Deterministic pixel stars (seeded, so server and client render the same). */
function makeStars(count: number, seed: number) {
  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  return Array.from({ length: count }, () => ({
    x: rand() * 100,
    y: rand() * 100,
    size: rand() > 0.85 ? 3 : 2,
    delay: rand() * 3,
  }));
}

export function StarField({ count = 60, seed = 1, className }: { count?: number; seed?: number; className?: string }) {
  const stars = makeStars(count, seed);
  return (
    <div className={className} aria-hidden="true">
      {stars.map((st, i) => (
        <span
          key={i}
          className="absolute animate-twinkle bg-cream"
          style={{
            left: `${st.x}%`,
            top: `${st.y}%`,
            width: st.size,
            height: st.size,
            animationDelay: `${st.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
