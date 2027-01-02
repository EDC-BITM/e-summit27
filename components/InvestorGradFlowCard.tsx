'use client';

import { useSceneReady } from '@/components/AfterPageReveal';
import { memo, useRef, type ReactNode, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import type { GradientType } from 'gradflow';

const GradFlow = dynamic(() => import('gradflow').then(mod => mod.GradFlow), { ssr: false });

export const InvestorGradFlowCard = memo(function InvestorGradFlowCard({
  children,
  variant = 'primary',
  type = 'fold',
  className = 'investor-card'
}: {
  children: ReactNode;
  variant?: 'primary' | 'secondary';
  type?: GradientType;
  className?: string;
}) {
  const card = useRef<HTMLElement>(null);
  const ready = useSceneReady(card);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const config = useMemo(
    () =>
      variant === 'primary'
        ? {
            type,
            color1: '#8f1d4b',
            color2: '#0b0309',
            color3: '#d87ca4',
            speed: 0.5,
            scale: 1,
            noise: 0.12
          }
        : {
            type,
            color1: '#781947',
            color2: '#0a0209',
            color3: '#cc88ad',
            speed: 0.5,
            scale: 1,
            noise: 0.12
          },
    [variant, type]
  );

  return (
    <article ref={card} className={`${className} investor-gradflow-card`}>
      <div className="investor-gradflow-card__bg" aria-hidden="true">
        {ready && <GradFlow config={config} paused={reduced} interactive={!reduced} className="investor-gradflow-card__canvas" />}
        <div className="investor-gradflow-card__scrim" />
      </div>
      <div className="investor-gradflow-card__content">{children}</div>
    </article>
  );
});
