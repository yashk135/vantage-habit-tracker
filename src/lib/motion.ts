import { useEffect, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export const MOTION_EASE = 'power3.out';
export const MOTION_TIMING = {
  micro: 0.16,
  standard: 0.28,
  chart: 0.48,
  hero: 0.62,
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export { gsap, useGSAP };

/**
 * Applies a subtle proximity dock-wave lift to adjacent controls in a group.
 */
export function applyDockWave(
  container: Element | null,
  activeEl: Element,
  selector: string
): void {
  if (!container || prefersReducedMotion()) return;
  const items = Array.from(container.querySelectorAll<HTMLElement>(selector));
  const activeIdx = items.indexOf(activeEl as HTMLElement);
  if (activeIdx === -1) return;

  items.forEach((item, idx) => {
    const dist = Math.abs(idx - activeIdx);
    const targetY = dist === 0 ? -4 : dist === 1 ? -1.5 : 0;
    const targetScale = dist === 0 ? 1.028 : dist === 1 ? 1.01 : 1;
    gsap.to(item, {
      y: targetY,
      scale: targetScale,
      duration: 0.28,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  });
}

/**
 * Resets dock-wave transform state cleanly on container pointer leave.
 */
export function clearDockWave(container: Element | null, selector: string): void {
  if (!container || prefersReducedMotion()) return;
  const items = Array.from(container.querySelectorAll<HTMLElement>(selector));
  if (!items.length) return;
  gsap.to(items, {
    y: 0,
    scale: 1,
    duration: 0.34,
    ease: 'power2.out',
    overwrite: 'auto',
  });
}
