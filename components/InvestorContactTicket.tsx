'use client';

import { memo, useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import { TransitionLink } from '@/components/TransitionProvider';
import type { TearTicketStarBorderConfig } from '@/components/ui/TearTicket';

const TearTicket = dynamic(() => import('@/components/ui/TearTicket'), { ssr: false });

const TICKET_STAR_BORDER: TearTicketStarBorderConfig = {
  color: '#ff6ca8',
  trailColor: '#ffd678',
  duration: 10,
  stars: 2,
  trailLength: 0.28,
  thickness: 1.5,
  glow: 0.72,
  sparkle: true,
  hover: 'lap',
  clickPulse: true
};

const TICKET_STUB = (
  <div className="investor-ticket-stub">
    <span className="investor-ticket-stub__kicker">Investor Pass</span>
    <div>
      <h3 className="investor-ticket-stub__title">Admit Founder</h3>
      <p className="investor-ticket-stub__venue">Seminar Hall 1 &middot; BIT Mesra</p>
    </div>
    <div className="investor-ticket-stub__foot">
      <span className="investor-ticket-stub__serial">NO. ES27-INV-01</span>
      <span className="investor-ticket-stub__hint">Drag to register &rarr;</span>
    </div>
  </div>
);

export const InvestorContactTicket = memo(function InvestorContactTicket() {
  const [torn, setTorn] = useState(false);
  const handleTear = useCallback(() => setTorn(true), []);
  const handleRestore = useCallback(() => setTorn(false), []);

  return (
    <div className="investor-ticket-wrap">
      <h2 id="cta-heading" className="investor-ticket-heading">
        Ready to Pitch??
      </h2>

      <div className="investor-ticket-stage">
        <TearTicket
          className="investor-tear-ticket"
          image="/assets/images/esummit-logo-new.png"
          imageAlt="E-Summit '27 Logo"
          orientation="horizontal"
          scrim
          torn={torn}
          onTear={handleTear}
          width={680}
          height={290}
          stubSize={195}
          radius={18}
          imageRadius={10}
          holes={12}
          holeSize={6}
          notch={4}
          rotate={-1.5}
          tilt
          tiltMax={7}
          tiltReach={260}
          parallax={5}
          background="#14040d"
          stubBackground="#1d0714"
          color="#ffffff"
          border
          borderColor="rgba(255, 150, 190, 0.28)"
          borderWidth={1}
          recenter
          starBorder={TICKET_STAR_BORDER}
          ariaLabel="Drag stub to register for Investor Summit"
          stub={TICKET_STUB}
        >
          <div className="investor-ticket-body">
            <span className="investor-ticket-body__title">Investor Summit</span>
          </div>
        </TearTicket>
      </div>

      {torn && (
        <p className="m-0 font-mono text-xs tracking-[0.1em] uppercase text-[#ffd678]">
          Pass claimed &mdash; 2027 registration portal opening soon
        </p>
      )}

      <div className="investor-ticket-actions">
        <TransitionLink href="/contact" className="btn-primary">
          {torn ? 'Complete Inquiry' : 'Contact the Team'}
        </TransitionLink>
        <TransitionLink href="/events" className="btn-secondary">
          View All Events
        </TransitionLink>
        {torn && (
          <button
            type="button"
            className="filter-btn"
            onClick={handleRestore}
          >
            Restore Ticket Stub
          </button>
        )}
      </div>
    </div>
  );
});
