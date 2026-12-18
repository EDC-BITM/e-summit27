'use client';

import type { ReactNode } from 'react';
import { GradFlow, type GradientType } from 'gradflow';

export function InvestorGradFlowCard({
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
  const config =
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
        };

  return (
    <article className={`${className} investor-gradflow-card`}>
      <div className="investor-gradflow-card__bg" aria-hidden="true">
        <GradFlow config={config} interactive className="investor-gradflow-card__canvas" />
        <div className="investor-gradflow-card__scrim" />
      </div>
      <div className="investor-gradflow-card__content">{children}</div>
    </article>
  );
}
