import { AfterPageReveal } from "@/components/AfterPageReveal";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { afterPageReveal } from "@/lib/curved-wipe";
import { buildHero } from "./swarm";
import Image from "next/image";
import { ArrowDown, ArrowDownRight, Trophy } from "lucide-react";
import { SandToCursorsCanvas } from "./SandToCursorsCanvas";
import { CASH_POOL, CASH_PRIZES, formatPrize, MULTIPLAYER_CURSORS } from "@/lib/buildathon/heroConfig";
import ParticleRays from "./ParticleRays";

function CursorLoader() {
  return (
    <div className="bd-loader" aria-hidden="true">
      <svg className="bd-dial" viewBox="-160 -160 320 320" fill="none">
        <circle r="120" stroke="#ff96bf" strokeOpacity=".3" />
        <circle r="110" stroke="#ff96bf" strokeWidth="6" strokeDasharray="1 8.6" />
        <circle className="bd-sweep" r="120" pathLength="1" strokeWidth="3" />
        {MULTIPLAYER_CURSORS.map(({ id, color }, index) => (
          <g key={id} transform={`rotate(${index * 15})`}>
            <path d="M0 -130 L-5 -144 L0 -141 L5 -144 Z" fill={color} />
          </g>
        ))}
      </svg>
      <Image
        className="bd-load-logo"
        src="/images/edc-logo.webp"
        width={256}
        height={252}
        alt=""
        unoptimized
        priority
      />
      <div className="bd-load-caption">
        <span>E-Summit ’27</span>
        Loading the flagship event
        <div className="bd-load-meter" />
      </div>
    </div>
  );
}

export function BuildathonHero() {
  const initialVisit = useRef(true);
  const layer = useRef<HTMLDivElement>(null);
  const [opening, setOpening] = useState(true);
  const finish = () => {
    initialVisit.current = false;
    setOpening(false);
  };

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.altKey && event.shiftKey && event.code === "KeyS" && !event.repeat) {
        event.preventDefault();
        if (opening) finish();
        else if (!window.scrollY) {
          setOpening(true);
        }
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [opening]);

  useEffect(() => {
    if (!opening) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches || (initialVisit.current && location.hash)) {
      const frame = requestAnimationFrame(finish);
      return () => cancelAnimationFrame(frame);
    }
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Tab") finish();
    };
    window.addEventListener("keydown", keydown);
    motion.addEventListener("change", finish);
    let cleanup: (() => void) | undefined;
    let timeout = 0;
    const cancelReveal = afterPageReveal(() => {
      if (!layer.current || (initialVisit.current && window.scrollY > 0)) {
        finish();
        return;
      }
      cleanup = buildHero(layer.current);
      window.addEventListener("scroll", finish, { once: true });
      window.addEventListener("resize", finish);
      timeout = window.setTimeout(finish, 9000);
    });
    return () => {
      cancelReveal();
      cleanup?.();
      window.removeEventListener("resize", finish);
      window.clearTimeout(timeout);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("scroll", finish);
      motion.removeEventListener("change", finish);
    };
  }, [opening]);

  return (
    <>
      {opening && (
        <div ref={layer} className="bd-opening" onAnimationEnd={(event) => {
          if (event.animationName === "bd-opening") finish();
        }}>
          <CursorLoader />
          <AfterPageReveal>
            <SandToCursorsCanvas />
          </AfterPageReveal>
          <canvas className="bd-tools" aria-hidden="true" />
          {MULTIPLAYER_CURSORS.map(({ id, entry, color, textColor, label }, index) => (
            <div
              key={id}
              aria-hidden="true"
              className="bd-cursor"
              style={{
                left: entry.x * 100 + "%",
                top: entry.y * 100 + "%",
                color,
                "--delay": (index % 5) * 45 + "ms",
              } as CSSProperties}
            >
              <svg viewBox="0 0 20 20" width="20" height="20">
                <path d="M2.5 2L16.5 9.2L10.1 11.4L7.7 17.5Z" fill="currentColor" stroke="white" />
              </svg>
              <span style={{ background: color, color: textColor }}>{label}</span>
            </div>
          ))}
        </div>
      )}
      <section className="bd-hero" data-opening={opening} aria-labelledby="bd-title">
        <Image
          src="/assets/images/events/buildathon.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="bd-photo"
        />
        <AfterPageReveal>
          <ParticleRays color="#ff397b" particleColor="#ffd678" intensity={0.65} particleCount={8000} />
        </AfterPageReveal>
        <div className="bd-intro">
          <p className="bd-kicker">
            The <em>flagship hackathon</em> of E-Summit ’27
          </p>
          <h1 id="bd-title">Buildathon<span>.</span></h1>
          <p className="bd-pitch">36 hours to turn an industry challenge into a working product and demo it live at BIT Mesra.</p>
          <div className="bd-cash">
            <p><Trophy aria-hidden="true" />{CASH_POOL} in cash prizes</p>
            <dl>
              {CASH_PRIZES.map(({ place, amount }) => (
                <div key={place}>
                  <dt>{place} place</dt>
                  <dd>{formatPrize(amount)}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="bd-actions">
            <a href="#register" className="bd-btn bd-primary">Team registration <ArrowDownRight size={18} /></a>
            <a href="#challenges" className="bd-btn">Problem statements</a>
          </div>
        </div>
        <div className="bd-shell bd-strip">
          <span>05–07 Mar 2027</span>
          <a href="#about">Event guide <ArrowDown size={16} /></a>
          <span>Teams of 2–4</span>
        </div>
      </section>
    </>
  );
}
