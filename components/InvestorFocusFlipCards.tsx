'use client';

import { memo, useEffect, useRef } from 'react';

interface FocusCardItem {
  kicker: string;
  title: string;
  image: string;
  alt: string;
}

const FOCUS_CARDS: FocusCardItem[] = [
  {
    kicker: 'Category',
    title: 'Networking & Strategic',
    image: '/images/overview/networking.jpg',
    alt: 'Stained-glass illustration of founder-investor networking'
  },
  {
    kicker: 'Team Size',
    title: '1–4 Members',
    image: '/images/overview/team.jpg',
    alt: 'Stained-glass illustration of a four-founder startup team'
  },
  {
    kicker: 'Venue',
    title: 'Seminar Hall 1',
    image: '/images/overview/venue.jpg',
    alt: 'Stained-glass illustration of Seminar Hall 1 at BIT Mesra'
  },
  {
    kicker: 'Rewards & Pool',
    title: '300 Points & LOIs',
    image: '/images/overview/rewards.jpg',
    alt: 'Stained-glass illustration of summit rewards and LOIs'
  }
];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

export const InvestorFocusFlipCards = memo(function InvestorFocusFlipCards() {
  const sectionRef = useRef<HTMLElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLElement | null>>([]);
  const innerRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const sec = sectionRef.current;
    const pane = paneRef.current;
    const grid = gridRef.current;
    if (!sec || !pane || !grid) return;

    const cards = cardRefs.current.filter((el): el is HTMLElement => el !== null);
    const inners = innerRefs.current.filter((el): el is HTMLDivElement => el !== null);
    const n = cards.length;
    if (!n) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      sec.style.height = 'auto';
      cards.forEach(c => {
        c.style.transform = '';
        c.style.zIndex = '';
        c.style.willChange = 'auto';
      });
      inners.forEach(inner => {
        inner.style.transform = 'rotateY(180deg)';
        inner.style.willChange = 'auto';
      });
      grid.setAttribute('data-arranged', 'true');
      return;
    }

    let stackOffsets = cards.map(() => ({ dx: 0, dy: 0 }));
    let currentP = -1;
    let raf = 0;
    let measureRaf = 0;
    let last = performance.now();
    let running = false;
    let arrangedFlag = false;

    const measure = () => {
      const cx = grid.clientWidth / 2;
      const cy = grid.clientHeight / 2;
      stackOffsets = cards.map(el => ({
        dx: cx - (el.offsetLeft + el.offsetWidth / 2),
        dy: cy - (el.offsetTop + el.offsetHeight / 2)
      }));
    };

    const tick = (now: number) => {
      if (document.hidden) {
        running = false;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const vh = pane.clientHeight || window.innerHeight;
      const rect = sec.getBoundingClientRect();
      const onScreen = rect.bottom > -240 && rect.top < vh + 240;
      const travel = Math.max(1, sec.offsetHeight - vh);
      const target = clamp(-rect.top / travel);

      currentP =
        !onScreen || currentP < 0
          ? target
          : currentP + (target - currentP) * (1 - Math.exp(-dt * 14));

      const isSettled = currentP >= 0.84;
      if (isSettled !== arrangedFlag) {
        arrangedFlag = isSettled;
        grid.setAttribute('data-arranged', isSettled ? 'true' : 'false');
      }

      // Phase 1 (P 0..0.24): stacked deck rises from the bottom of the screen into the center
      const riseT = clamp(currentP / 0.24);
      const riseEase = 1 - (1 - riseT) ** 2.4;
      const bottomOffset = (1 - riseEase) * (vh * 0.66);

      cards.forEach((el, i) => {
        const inner = inners[i];
        if (isSettled) {
          el.style.transform = '';
          el.style.zIndex = '';
          el.style.willChange = 'auto';
          if (inner) {
            inner.style.transform = 'rotateY(180deg)';
            inner.style.willChange = 'auto';
          }
          return;
        }

        el.style.willChange = onScreen ? 'transform' : 'auto';
        if (inner) inner.style.willChange = onScreen ? 'transform' : 'auto';

        // Phase 2 (P 0.24..0.80): peel & fan from the stack into final 4-column grid cells
        const start = 0.24 + i * 0.045;
        const t = clamp((currentP - start) / 0.38);
        const e = 1 - (1 - t) ** 2.4;
        const rest = 1 - e;

        const { dx, dy } = stackOffsets[i] ?? { dx: 0, dy: 0 };
        const fanX = (i - (n - 1) / 2) * 7;
        const fanY = (i - (n - 1) / 2) * -3;
        const fanRot = (i - (n - 1) / 2) * 4.2;

        const tx = (dx + fanX) * rest;
        const ty = (dy + fanY) * rest + bottomOffset * (1 + i * 0.04);
        const rot = fanRot * rest;
        const scale = 1 - 0.035 * rest * (i / Math.max(1, n - 1));

        el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0px) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        el.style.zIndex = String(n - i);

        // Smoothly flip from E-Summit Investor Pass card-back (0deg) to stained-glass front (180deg) while fanning out
        const flipT = smooth(clamp((currentP - (0.28 + i * 0.048)) / 0.34));
        if (inner) {
          inner.style.transform = `rotateY(${(flipT * 180).toFixed(2)}deg)`;
        }
      });

      if (onScreen && Math.abs(target - currentP) > 1e-4) {
        raf = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const wake = () => {
      if (running || document.hidden) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    measure();
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(measureRaf);
      measureRaf = requestAnimationFrame(() => {
        measure();
        wake();
      });
    });
    ro.observe(grid);
    ro.observe(pane);

    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake, { passive: true });
    document.addEventListener('visibilitychange', wake);
    wake();

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(measureRaf);
      ro.disconnect();
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="investor-overview-sticky"
      style={{ height: '250svh' }}
      aria-labelledby="objectives-heading"
    >
      <div ref={paneRef} className="investor-overview-pane">
        <div className="investor-overview-stage">
          <div className="investor-overview-head">
            <h2 id="objectives-heading" className="section-heading">
              Event Overview &amp; Objectives
            </h2>
            <p className="section-sub">
              A strategic networking forum connecting founders with investors and industry stakeholders.
            </p>
          </div>

          <div
            ref={gridRef}
            className="investor-focus-cards"
            data-arranged="false"
          >
            {FOCUS_CARDS.map((card, i) => (
              <article
                key={card.kicker}
                ref={el => {
                  cardRefs.current[i] = el;
                }}
                className="investor-focus-card"
                tabIndex={0}
              >
                <div
                  ref={el => {
                    innerRefs.current[i] = el;
                  }}
                  className="investor-focus-card__inner"
                >
                  {/* Back face (EMV chip card shown initially rising from bottom as a stacked deck) */}
                  <div className="investor-focus-card__face investor-focus-card__back" aria-hidden="true">
                    <div className="esummit-cardback">
                      <img
                        src="/images/investor-card-back.jpg"
                        alt=""
                        className="esummit-cardback__bg"
                      />
                      <div className="esummit-cardback__vignette" />
                      <div className="esummit-cardback__chip">
                        <svg viewBox="0 0 48 38" fill="none" className="esummit-cardback__chip-svg">
                          <rect
                            x="1"
                            y="1"
                            width="46"
                            height="36"
                            rx="5.5"
                            stroke="rgba(36, 26, 24, 0.72)"
                            strokeWidth="1.2"
                          />
                          <path
                            d="M1 13.5H15M33 13.5H47M1 24.5H15M33 24.5H47M15.5 1V37M32.5 1V37M15.5 19C15.5 15.5 18 13.5 21 13.5H27C30 13.5 32.5 15.5 32.5 19C32.5 22.5 30 24.5 27 24.5H21C18 24.5 15.5 22.5 15.5 19Z"
                            stroke="rgba(42, 32, 28, 0.78)"
                            strokeWidth="1.15"
                          />
                        </svg>
                      </div>
                      <img
                        src="/assets/images/esummit-logo-new.png"
                        alt="E-Summit '27"
                        className="esummit-cardback__logo"
                      />
                      <span className="esummit-cardback__number">0527 0603 0703 2027</span>
                      <div className="esummit-cardback__meta">
                        <span className="esummit-cardback__valid">
                          VALID
                          <br />
                          THRU
                        </span>
                        <span className="esummit-cardback__date">03/27</span>
                      </div>
                    </div>
                  </div>

                  {/* Front face (revealed as the stack fans out into the 4-column grid) */}
                  <div className="investor-focus-card__face investor-focus-card__front">
                    <img src={card.image} alt={card.alt} className="investor-focus-card__img" />
                    <div className="investor-focus-card__scrim" aria-hidden="true" />
                    <div className="investor-focus-card__content">
                      <span className="investor-focus-card__kicker">{card.kicker}</span>
                      <h3 className="investor-focus-card__title">{card.title}</h3>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});
