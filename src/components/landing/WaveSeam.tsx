import React, { useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap, useGSAP, useReducedMotion } from '../../lib/motion';

gsap.registerPlugin(ScrollTrigger);

interface WaveSeamProps {
  /** 'to-alabaster' sits inside top of alabaster band transitioning from dark; 'to-obsidian' tops dark download band */
  variant: 'to-alabaster' | 'to-obsidian';
}

export const WaveSeam: React.FC<WaveSeamProps> = ({ variant }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const waveBackRef = useRef<SVGSVGElement | null>(null);
  const waveFrontRef = useRef<SVGSVGElement | null>(null);
  const tracePathRef = useRef<SVGPathElement | null>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      if (reducedMotion || !wrapRef.current) return;

      if (waveFrontRef.current) {
        gsap.to(waveFrontRef.current, {
          xPercent: -25,
          duration: 14,
          repeat: -1,
          ease: 'none',
        });
      }

      if (waveBackRef.current) {
        gsap.fromTo(
          waveBackRef.current,
          { xPercent: -25 },
          {
            xPercent: 0,
            duration: 19,
            repeat: -1,
            ease: 'none',
          }
        );
      }

      if (tracePathRef.current) {
        const len = tracePathRef.current.getTotalLength();
        gsap.set(tracePathRef.current, {
          strokeDasharray: len,
          strokeDashoffset: len,
        });
        gsap.to(tracePathRef.current, {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: wrapRef.current,
            start: 'top 92%',
            end: 'bottom 25%',
            scrub: true,
          },
        });
      }
    },
    { scope: wrapRef, dependencies: [reducedMotion] }
  );

  const isToAlabaster = variant === 'to-alabaster';
  const fillFront = isToAlabaster ? 'var(--color-alabaster)' : 'var(--color-paper)';
  const fillBack = isToAlabaster
    ? 'oklch(88% 0.02 152 / 0.35)'
    : 'oklch(34% 0.04 152 / 0.35)';
  const bg = 'transparent';

  // Seamless 2-cycle periodic cubic wave across 0..2400 -> 0..1200 repeats cleanly at -25% (600px / 1200px)
  const wavePath =
    'M0,56 C200,8 400,104 600,56 C800,8 1000,104 1200,56 C1400,8 1600,104 1800,56 C2000,8 2200,104 2400,56 L2400,120 L0,120 Z';
  const tracePath =
    'M0,56 C200,8 400,104 600,56 C800,8 1000,104 1200,56 C1400,8 1600,104 1800,56 C2000,8 2200,104 2400,56';

  return (
    <div
      ref={wrapRef}
      className="vwave-seam"
      style={{ backgroundColor: bg }}
      aria-hidden="true"
    >
      <svg
        ref={waveBackRef}
        className="vwave-seam__svg vwave-seam__svg--back"
        viewBox="0 0 2400 120"
        preserveAspectRatio="none"
      >
        <path d={wavePath} fill={fillBack} />
      </svg>

      <svg
        ref={waveFrontRef}
        className="vwave-seam__svg vwave-seam__svg--front"
        viewBox="0 0 2400 120"
        preserveAspectRatio="none"
      >
        <path d={wavePath} fill={fillFront} />
        <path
          ref={tracePathRef}
          d={tracePath}
          fill="none"
          stroke={isToAlabaster ? 'var(--color-accent-ink)' : 'var(--color-accent)'}
          strokeOpacity="0.65"
          strokeWidth="2.5"
        />
      </svg>
    </div>
  );
};
