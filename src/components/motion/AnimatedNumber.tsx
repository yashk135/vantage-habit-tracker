import React, { useRef } from 'react';
import { gsap, MOTION_EASE, MOTION_TIMING, useGSAP, useReducedMotion } from '../../lib/motion';

interface AnimatedNumberProps {
  value: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

/** Smoothly counts numeric KPI displays via GSAP without React per-frame renders. */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  suffix = '',
  prefix = '',
  className,
}) => {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const currentRef = useRef<number>(value);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      const el = spanRef.current;
      if (!el) return;

      if (reducedMotion) {
        currentRef.current = value;
        el.textContent = `${prefix}${Math.round(value)}${suffix}`;
        return;
      }

      const proxy = { val: currentRef.current };
      gsap.to(proxy, {
        val: value,
        duration: MOTION_TIMING.chart,
        ease: MOTION_EASE,
        overwrite: 'auto',
        onUpdate: () => {
          currentRef.current = proxy.val;
          if (spanRef.current) {
            spanRef.current.textContent = `${prefix}${Math.round(proxy.val)}${suffix}`;
          }
        },
        onComplete: () => {
          currentRef.current = value;
          if (spanRef.current) {
            spanRef.current.textContent = `${prefix}${Math.round(value)}${suffix}`;
          }
        },
      });
    },
    { scope: spanRef, dependencies: [value, suffix, prefix, reducedMotion] }
  );

  return (
    <span ref={spanRef} className={className}>
      {`${prefix}${Math.round(value)}${suffix}`}
    </span>
  );
};
