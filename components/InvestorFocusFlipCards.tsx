'use client';

import { useEffect, useRef, useState } from 'react';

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
    image: '/assets/images/gallery/esummit-1.jpg',
    alt: 'Founders networking at E-Summit'
  },
  {
    kicker: 'Team Size',
    title: '1–4 Members',
    image: '/assets/images/gallery/esummit-5.jpg',
    alt: 'Startup team pitching together'
  },
  {
    kicker: 'Venue',
    title: 'Seminar Hall 1',
    image: '/images/bit-building.webp',
    alt: 'BIT Mesra campus building'
  },
  {
    kicker: 'Rewards & Pool',
    title: '300 Points & LOIs',
    image: '/assets/images/gallery/esummit-8.jpg',
    alt: 'Investor summit rewards and stage'
  }
];

export function InvestorFocusFlipCards() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFlipped(true);
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          timer = setTimeout(() => setFlipped(true), 260);
          io.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    io.observe(el);

    return () => {
      clearTimeout(timer);
      io.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className="investor-focus-cards">
      {FOCUS_CARDS.map((card, i) => (
        <article
          key={card.kicker}
          className="investor-focus-card"
          data-flipped={flipped ? 'true' : 'false'}
          tabIndex={0}
          style={{ ['--flip-delay' as string]: `${i * 140}ms` }}
        >
          <div className="investor-focus-card__inner">
            {/* Back face (shown initially on scroll arrival) */}
            <div className="investor-focus-card__face investor-focus-card__back" aria-hidden="true">
              <div className="esummit-cardback">
                <img
                  src="/images/investor-card-back.jpg"
                  alt=""
                  className="esummit-cardback__bg"
                />
                <div className="esummit-cardback__vignette" />
                <img
                  src="/assets/images/esummit-logo-new.png"
                  alt="E-Summit '27"
                  className="esummit-cardback__logo"
                />
              </div>
            </div>

            {/* Front face (revealed automatically after flip) */}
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
  );
}
