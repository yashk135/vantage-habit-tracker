import React, { useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap, useGSAP, useReducedMotion } from '../../lib/motion';
import { APP_VERSION } from '../../lib/version';

gsap.registerPlugin(ScrollTrigger);

interface LandingNavProps {
  onOpenApp: () => void;
}

export const LandingNav: React.FC<LandingNavProps> = ({ onOpenApp }) => {
  const navRef = useRef<HTMLElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      if (reducedMotion || !progressRef.current) return;
      gsap.fromTo(
        progressRef.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: document.documentElement,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
          },
        }
      );
    },
    { scope: navRef, dependencies: [reducedMotion] }
  );

  return (
    <header ref={navRef} className="vnav">
      <div className="vsite__container vnav__inner">
        <a href="#top" className="vnav__brand" aria-label="VANTAGE home">
          <img
            src="/icon.svg"
            alt=""
            width={28}
            height={28}
            className="rounded-md"
          />
          <span>VANTAGE</span>
          <span className="vnav__live" aria-label={`Live build ${APP_VERSION}`}>
            <span className="vnav__pulse" />
            <span>v{APP_VERSION}</span>
          </span>
        </a>

        <nav className="vnav__links" aria-label="Primary sections">
          <a href="#walkthrough" className="vnav__link">
            Product tour
          </a>
          <a href="#film" className="vnav__link">
            Walkthrough &amp; film
          </a>
          <a href="#download" className="vnav__link">
            Downloads
          </a>
        </nav>

        <div className="vnav__actions">
          <button
            type="button"
            onClick={onOpenApp}
            className="vbtn vbtn--quiet"
          >
            Open Web App
          </button>
        </div>
      </div>

      <div className="vnav__progress-track" aria-hidden="true">
        <div ref={progressRef} className="vnav__progress-fill" />
      </div>
    </header>
  );
};
