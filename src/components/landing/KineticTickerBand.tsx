import React, { useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap, useGSAP, useReducedMotion } from '../../lib/motion';

gsap.registerPlugin(ScrollTrigger);

const PRIMARY_ITEMS = [
  '80% DAILY WIN RULE',
  'SELF-COMPETITION GHOST DUEL',
  '60-DAY GITHUB HEATMAP',
  'SPREADSHEET HABIT MATRIX',
  'OVERTIME ESCALATOR PAST 00:00',
  'NO-MERCY LOCK TIMERS',
  'CUSTOM MORNING & NIGHT ALERTS',
];

const SECONDARY_ITEMS = [
  'WINDOWS INSTALLER (.EXE)',
  'ANDROID APK + PLAY READY',
  'LOCAL INDEXEDDB SPEED',
  'SUPABASE AUTO CLOUD SYNC',
  'INLINE EDIT & REORDER',
  'JSON BACKUP & IN-APP UPDATES',
];

export const KineticTickerBand: React.FC = () => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const trackARef = useRef<HTMLDivElement | null>(null);
  const trackBRef = useRef<HTMLDivElement | null>(null);
  const tweenARef = useRef<gsap.core.Tween | null>(null);
  const tweenBRef = useRef<gsap.core.Tween | null>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      if (reducedMotion || !trackARef.current || !trackBRef.current) return;

      tweenARef.current = gsap.to(trackARef.current, {
        xPercent: -50,
        duration: 28,
        ease: 'none',
        repeat: -1,
      });

      gsap.set(trackBRef.current, { xPercent: -50 });
      tweenBRef.current = gsap.to(trackBRef.current, {
        xPercent: 0,
        duration: 34,
        ease: 'none',
        repeat: -1,
      });

      const skewTo = gsap.quickTo(wrapRef.current, 'skewX', {
        duration: 0.35,
        ease: 'power2.out',
      });

      ScrollTrigger.create({
        trigger: wrapRef.current,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: (self) => {
          const vel = self.getVelocity();
          const skew = gsap.utils.clamp(-5.5, 5.5, vel / -260);
          skewTo(skew);
        },
        onLeave: () => skewTo(0),
        onLeaveBack: () => skewTo(0),
      });
    },
    { scope: wrapRef, dependencies: [reducedMotion] }
  );

  const setSlow = (slow: boolean) => {
    const targetScale = slow ? 0.25 : 1;
    if (tweenARef.current) {
      gsap.to(tweenARef.current, { timeScale: targetScale, duration: 0.45 });
    }
    if (tweenBRef.current) {
      gsap.to(tweenBRef.current, { timeScale: targetScale, duration: 0.45 });
    }
  };

  return (
    <section
      ref={wrapRef}
      className="vticker"
      aria-label="Live VANTAGE system highlights"
      onMouseEnter={() => setSlow(true)}
      onMouseLeave={() => setSlow(false)}
    >
      <div className="vticker__row">
        <div ref={trackARef} className="vticker__track">
          {[0, 1].map((dup) => (
            <div key={dup} className="vticker__group" aria-hidden={dup === 1}>
              {PRIMARY_ITEMS.map((item) => (
                <span key={`${dup}-${item}`} className="vticker__item">
                  <span className="vticker__dot" />
                  <span>{item}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="vticker__row vticker__row--subtle">
        <div ref={trackBRef} className="vticker__track">
          {[0, 1].map((dup) => (
            <div key={dup} className="vticker__group" aria-hidden={dup === 1}>
              {SECONDARY_ITEMS.map((item) => (
                <span key={`${dup}-${item}`} className="vticker__item vticker__item--mono">
                  <span className="vticker__diamond" />
                  <span>{item}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
