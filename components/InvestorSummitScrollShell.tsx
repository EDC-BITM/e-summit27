'use client';

import { AfterPageReveal } from '@/components/AfterPageReveal';
import { type CSSProperties, memo, type ReactNode, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { SmoothScroll } from '@/components/layout/SmoothScroll';

const SideRays = dynamic(() => import('@/components/ui/SideRays'), { ssr: false });

function InvestorSummitScrollShellBase({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const raysLayerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const raysLayer = raysLayerRef.current;
    if (!root) return;

    let raf = 0;
    const apply = () => {
      raf = 0;
      const threshold = Math.max(240, window.innerHeight * 0.65);
      const progress = Math.min(1, Math.max(0, window.scrollY / threshold));
      root.style.setProperty('--hero-rays-opacity', String(1 - progress));
      root.style.setProperty('--page-rays-opacity', String(progress));
      if (raysLayer) {
        const culled = progress <= 0.002 ? 'true' : 'false';
        if (raysLayer.getAttribute('data-culled') !== culled) {
          raysLayer.setAttribute('data-culled', culled);
        }
      }
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };

    apply();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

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
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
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
      <div
        ref={raysLayerRef}
        className="investor-light-rays-layer"
        data-culled="true"
        aria-hidden="true"
      >
        <AfterPageReveal>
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
        </AfterPageReveal>
      </div>
      {children}
    </div>
  );
}

export const InvestorSummitScrollShell = memo(InvestorSummitScrollShellBase);
