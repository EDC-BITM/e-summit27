'use client';

import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react';
import { SmoothScroll } from '@/components/layout/SmoothScroll';
import SideRays from '@/components/ui/SideRays';

export function InvestorSummitScrollShell({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const update = () => {
      const threshold = Math.max(240, window.innerHeight * 0.65);
      const progress = Math.min(1, Math.max(0, window.scrollY / threshold));
      root.style.setProperty('--hero-rays-opacity', String(1 - progress));
      root.style.setProperty('--page-rays-opacity', String(progress));
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });

    const sections = Array.from(root.querySelectorAll<HTMLElement>('.section-block'));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let io: IntersectionObserver | null = null;

    if (reduced) {
      sections.forEach(section => section.setAttribute('data-revealed', 'true'));
    } else {
      sections.forEach(section => section.setAttribute('data-revealed', 'false'));
      io = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.setAttribute('data-revealed', 'true');
              io?.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -36px 0px' }
      );
      sections.forEach(section => io?.observe(section));
    }

    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      io?.disconnect();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="subpage-root investor-summit-root"
      style={
        {
          '--hero-rays-opacity': 1,
          '--page-rays-opacity': 0
        } as CSSProperties
      }
    >
      <SmoothScroll />
      <div className="investor-light-rays-layer" aria-hidden="true">
        <SideRays
          rayColor1="#ff7eb6"
          rayColor2="#e00948"
          blend={0.68}
          origin="top-right"
          speed={2.2}
          intensity={1.75}
          spread={2}
          density={5}
          sharpness={0.5}
          falloff={1.45}
          glow={1}
          saturation={1.3}
          dust={0.35}
          followMouse
          mouseInfluence={0.45}
          intro
        />
      </div>
      {children}
    </div>
  );
}
