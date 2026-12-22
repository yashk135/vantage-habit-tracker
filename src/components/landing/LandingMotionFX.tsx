import React, { useEffect } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap } from '../../lib/motion';

gsap.registerPlugin(ScrollTrigger);

/**
 * Provides lightweight momentum wheel smoothing on desktop fine pointers while keeping
 * mobile touch scrolling 100% native and lag-free.
 */
export const LandingMotionFX: React.FC = () => {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Skip Lenis on touch/coarse devices so mobile uses native 120Hz hardware inertia
    const isDesktopWheel = window.matchMedia('(pointer: fine)').matches;
    if (!isDesktopWheel) return;

    const lenis = new Lenis({
      autoRaf: false,
      lerp: 0.24,
      wheelMultiplier: 1.15,
      smoothWheel: true,
      syncTouch: false,
      anchors: { offset: -76 },
      respectReducedMotion: true,
    });

    lenis.on('scroll', ScrollTrigger.update);

    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(onTick);
      lenis.destroy();
    };
  }, []);

  return null;
};
