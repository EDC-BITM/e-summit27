'use client';

import { memo, useEffect, useId, useRef } from 'react';
import dynamic from 'next/dynamic';

const InvestorQuoteCoin = dynamic(
  () => import('@/components/InvestorQuoteCoin'),
  { ssr: false }
);

interface QuoteSegment {
  text: string;
  accent?: boolean;
}

const QUOTE_SEGMENTS: QuoteSegment[] = [
  { text: 'Businesses should not be built on a model or channel, but rather ' },
  { text: 'out of a problem or passion.', accent: true },
];

const QUOTE_ARIA_LABEL = QUOTE_SEGMENTS.map((s) => s.text).join('');

function buildNotchPath(w: number, h: number): string {
  const width = Math.max(240, Math.round(w));
  const height = Math.max(180, Math.round(h));
  const r = Math.min(22, Math.round(width * 0.04));
  const nh = Math.min(38, Math.max(28, Math.round(height * 0.11)));
  const x1 = Math.round(width * 0.56);
  const x2 = Math.min(width - r - 18, x1 + nh);
  const slopeLead = 12;
  const slopeLeg = 8;

  return [
    `M ${r},0`,
    `L ${width - r},0 Q ${width},0 ${width},${r}`,
    `L ${width},${height - nh - r} Q ${width},${height - nh} ${width - r},${height - nh}`,
    `L ${x2 + slopeLead},${height - nh} Q ${x2},${height - nh} ${x2 - slopeLeg},${height - nh + slopeLeg}`,
    `L ${x1 + slopeLeg},${height - slopeLeg} Q ${x1},${height} ${x1 - slopeLead},${height}`,
    `L ${r},${height} Q 0,${height} 0,${height - r}`,
    `L 0,${r} Q 0,0 ${r},0 Z`,
  ].join(' ');
}

const DEFAULT_PATH = buildNotchPath(620, 320);

export const InvestorQuoteSection = memo(function InvestorQuoteSection() {
  const uid = useId().replace(/:/g, '');
  const cardRef = useRef<HTMLDivElement>(null);
  const glassRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const borderPathRef = useRef<SVGPathElement>(null);
  const quoteRef = useRef<HTMLQuoteElement>(null);
  const authorRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const card = cardRef.current;
    const glass = glassRef.current;
    const svg = svgRef.current;
    const pathEl = borderPathRef.current;
    if (!card || !glass || !svg || !pathEl) return undefined;

    const syncShape = () => {
      const w = card.clientWidth;
      const h = card.clientHeight;
      if (!w || !h) return;
      const d = buildNotchPath(w, h);
      svg.setAttribute('viewBox', `0 0 ${Math.round(w)} ${Math.round(h)}`);
      svg.querySelectorAll('path').forEach((p) => p.setAttribute('d', d));
      glass.style.clipPath = `path('${d}')`;
    };

    syncShape();
    const ro = new ResizeObserver(syncShape);
    ro.observe(card);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const quoteEl = quoteRef.current;
    const authorEl = authorRef.current;
    if (!quoteEl) return undefined;

    const reduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced) {
      if (authorEl) authorEl.dataset.visible = 'true';
      return undefined;
    }

    const chars = Array.from(quoteEl.querySelectorAll<HTMLSpanElement>('.tw-ch'));
    if (!chars.length) return undefined;

    const caret = document.createElement('span');
    caret.className = 'tw-caret';
    caret.setAttribute('aria-hidden', 'true');

    const timers: number[] = [];
    let started = false;
    let finished = false;

    const startTyping = () => {
      if (started || !quoteEl || !document.body.contains(quoteEl)) return;
      started = true;

      if (chars[0].parentNode) {
        chars[0].parentNode.insertBefore(caret, chars[0]);
      }

      let idx = 0;
      const baseDelay = chars.length <= 16 ? 55 : 28;

      const step = () => {
        if (!quoteEl || !document.body.contains(quoteEl)) return;
        if (idx < chars.length) {
          const el = chars[idx];
          el.classList.add('is-on');
          if (el.parentNode) {
            if (el.nextSibling) el.parentNode.insertBefore(caret, el.nextSibling);
            else el.parentNode.appendChild(caret);
          }
          const ch = el.textContent || '';
          idx += 1;
          const pause = ch === ' ' ? 24 : /[.,!?]/.test(ch) ? 110 : baseDelay;
          timers.push(window.setTimeout(step, pause));
        } else {
          finished = true;
          if (authorEl) authorEl.dataset.visible = 'true';
          timers.push(
            window.setTimeout(() => {
              caret.classList.add('is-done');
              timers.push(
                window.setTimeout(() => {
                  if (caret.parentNode) caret.remove();
                }, 380)
              );
            }, 1200)
          );
        }
      };

      timers.push(window.setTimeout(step, 140));
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          startTyping();
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(quoteEl);

    return () => {
      observer.disconnect();
      for (let i = 0; i < timers.length; i += 1) {
        window.clearTimeout(timers[i]);
      }
      if (!finished) {
        for (let i = 0; i < chars.length; i += 1) {
          chars[i].classList.remove('is-on');
        }
      }
      caret.remove();
    };
  }, []);

  return (
    <section className="section-block investor-quote-section" aria-label="Founder quote">
      <div className="investor-quote-stage">
        {/* Ambient theme crimson glows behind glass edges */}
        <span className="investor-quote-glow investor-quote-glow--tl" aria-hidden="true" />
        <span className="investor-quote-glow investor-quote-glow--br" aria-hidden="true" />

        {/* Subtle geometric starburst watermark */}
        <svg className="investor-quote-starburst" viewBox="0 0 120 120" aria-hidden="true">
          <g stroke="currentColor" strokeWidth="14" strokeLinecap="butt">
            <line x1="60" y1="6" x2="60" y2="114" />
            <line x1="13" y1="33" x2="107" y2="87" />
            <line x1="107" y1="33" x2="13" y2="87" />
          </g>
        </svg>

        {/* Custom notched glass card */}
        <figure ref={cardRef} className="investor-quote-card">
          <div ref={glassRef} className="investor-quote-card__glass" aria-hidden="true">
            <span className="investor-quote-card__sheen" />
            <span className="investor-quote-card__grain" />
          </div>

          <svg
            ref={svgRef}
            className="investor-quote-card__border"
            viewBox="0 0 620 320"
            preserveAspectRatio="none"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`qb-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="rgba(255, 255, 255, 0.78)" />
                <stop offset="28%" stopColor="rgba(255, 194, 224, 0.42)" />
                <stop offset="68%" stopColor="rgba(255, 92, 168, 0.26)" />
                <stop offset="100%" stopColor="rgba(255, 228, 242, 0.56)" />
              </linearGradient>
              <linearGradient id={`qbglow-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="rgba(255, 255, 255, 0.22)" />
                <stop offset="50%" stopColor="rgba(255, 92, 168, 0.14)" />
                <stop offset="100%" stopColor="rgba(255, 255, 255, 0.16)" />
              </linearGradient>
            </defs>
            <path
              d={DEFAULT_PATH}
              stroke={`url(#qbglow-${uid})`}
              strokeWidth="4"
              className="investor-quote-card__border-bloom"
            />
            <path
              ref={borderPathRef}
              d={DEFAULT_PATH}
              stroke={`url(#qb-${uid})`}
              strokeWidth="1.35"
            />
          </svg>

          <div className="investor-quote-card__body">
            <blockquote ref={quoteRef} className="investor-quote-text" aria-label={QUOTE_ARIA_LABEL}>
              {QUOTE_SEGMENTS.map((seg, si) => {
                const tokens = seg.text.split(/(\s+)/);
                return tokens.map((tok, ti) => {
                  if (!tok) return null;
                  if (/^\s+$/.test(tok)) {
                    return (
                      <span key={`s-${si}-${ti}`} className="tw-ch" aria-hidden="true">
                        {' '}
                      </span>
                    );
                  }
                  return (
                    <span
                      key={`w-${si}-${ti}`}
                      className={`tw-word${seg.accent ? ' investor-quote-accent' : ''}`}
                      aria-hidden="true"
                    >
                      {Array.from(tok).map((ch, ci) => (
                        <span key={`c-${si}-${ti}-${ci}`} className="tw-ch">
                          {ch}
                        </span>
                      ))}
                    </span>
                  );
                });
              })}
            </blockquote>

            <figcaption ref={authorRef} className="investor-quote-author">
              - Peyush Bansal &middot; Lenskart
            </figcaption>
          </div>

          {/* Minimal indicator dots + hairline in bottom-right notch recess */}
          <div className="investor-quote-notch-meta" aria-hidden="true">
            <span className="investor-quote-dot is-active" />
            <span className="investor-quote-dot" />
            <span className="investor-quote-dot" />
            <span className="investor-quote-rule" />
          </div>
        </figure>

        {/* Overlapping E-Summit'27 3D silver coin above and founder portrait below */}
        <InvestorQuoteCoin />
        <img
          src="/images/quote-peyush-bl.png"
          alt="Peyush Bansal"
          className="investor-quote-ornament investor-quote-peyush"
          draggable={false}
        />
      </div>
    </section>
  );
});
