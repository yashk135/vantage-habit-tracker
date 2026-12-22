import React, { useEffect, useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap, useGSAP, useReducedMotion } from '../../lib/motion';

gsap.registerPlugin(ScrollTrigger);

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

export const LandingBackdrop: React.FC = () => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const ringsRef = useRef<HTMLDivElement | null>(null);
  const shardsRef = useRef<HTMLDivElement | null>(null);
  const orbARef = useRef<HTMLDivElement | null>(null);
  const orbBRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      if (reducedMotion || !wrapRef.current) return;
      if (orbARef.current) {
        gsap.to(orbARef.current, {
          x: 75,
          y: -48,
          scale: 1.12,
          duration: 11,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        });
      }
      if (orbBRef.current) {
        gsap.to(orbBRef.current, {
          x: -82,
          y: 54,
          scale: 1.15,
          duration: 13.5,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        });
      }

      // Lightweight 1:1 parallax depth layers on desktop viewports only
      if (window.innerWidth >= 768) {
        const docTrigger = {
          trigger: document.documentElement,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
        };

        if (gridRef.current) {
          gsap.to(gridRef.current, { y: -70, ease: 'none', scrollTrigger: docTrigger });
        }
        if (ringsRef.current) {
          gsap.to(ringsRef.current, {
            y: -170,
            rotation: 24,
            ease: 'none',
            scrollTrigger: docTrigger,
          });
        }
        if (shardsRef.current) {
          gsap.to(shardsRef.current, {
            y: -230,
            ease: 'none',
            scrollTrigger: docTrigger,
          });
        }
      }
    },
    { scope: wrapRef, dependencies: [reducedMotion] }
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reducedMotion) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let w = window.innerWidth;
    let h = window.innerHeight;
    const isMobile = w < 768;
    const dpr = 1;
    const pointer = { x: w * 0.55, y: h * 0.35, active: false };

    // Pre-render the radial pointer spotlight once instead of allocating gradients per frame
    const glowRadius = 210;
    const glowSprite = document.createElement('canvas');
    glowSprite.width = glowRadius * 2;
    glowSprite.height = glowRadius * 2;
    const gctx = glowSprite.getContext('2d');
    if (gctx) {
      const grad = gctx.createRadialGradient(
        glowRadius,
        glowRadius,
        0,
        glowRadius,
        glowRadius,
        glowRadius
      );
      grad.addColorStop(0, 'rgba(132, 169, 140, 0.14)');
      grad.addColorStop(0.55, 'rgba(132, 169, 140, 0.045)');
      grad.addColorStop(1, 'rgba(132, 169, 140, 0)');
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, glowSprite.width, glowSprite.height);
    }

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = isMobile ? 16 : 30;
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.38,
      vy: (Math.random() - 0.5) * 0.38 - 0.06,
      r: 1.4 + Math.random() * 1.6,
      alpha: 0.24 + Math.random() * 0.32,
    }));

    const smoothPointer = { x: w * 0.55, y: h * 0.35 };
    const linkDist = isMobile ? 130 : 155;
    const linkDistSq = linkDist * linkDist;
    const cursorDistSq = 185 * 185;
    let lastTick = 0;

    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };
    if (!isMobile) {
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerleave', onLeave);
    }
    window.addEventListener('resize', resize);

    const tick = (now: number) => {
      // Cap mobile ambient particle redraw at ~30fps so touch scrolling has zero contention
      if (!document.hidden && (!isMobile || now - lastTick >= 32)) {
        lastTick = now;
        ctx.clearRect(0, 0, w, h);

        if (!isMobile && pointer.active) {
          smoothPointer.x += (pointer.x - smoothPointer.x) * 0.12;
          smoothPointer.y += (pointer.y - smoothPointer.y) * 0.12;
          ctx.drawImage(
            glowSprite,
            smoothPointer.x - glowRadius,
            smoothPointer.y - glowRadius
          );
        }

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -12) p.x = w + 12;
          if (p.x > w + 12) p.x = -12;
          if (p.y < -12) p.y = h + 12;
          if (p.y > h + 12) p.y = -12;

          let boost = 0;
          if (!isMobile && pointer.active) {
            const dxm = smoothPointer.x - p.x;
            const dym = smoothPointer.y - p.y;
            const distSq = dxm * dxm + dym * dym;
            if (distSq < cursorDistSq) {
              const distM = Math.sqrt(distSq);
              boost = (1 - distM / 185) * 0.52;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(smoothPointer.x, smoothPointer.y);
              ctx.strokeStyle = `rgba(132, 169, 140, ${(boost * 0.42).toFixed(2)})`;
              ctx.lineWidth = 1;
              ctx.stroke();
            }
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r + boost * 1.6, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(132, 169, 140, ${Math.min(0.9, p.alpha + boost).toFixed(2)})`;
          ctx.fill();

          for (let j = i + 1; j < particles.length; j++) {
            const q = particles[j];
            const dx = p.x - q.x;
            const dy = p.y - q.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < linkDistSq) {
              const lineAlpha = (1 - Math.sqrt(distSq) / linkDist) * (0.14 + boost * 0.2);
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(q.x, q.y);
              ctx.strokeStyle = `rgba(132, 169, 140, ${lineAlpha.toFixed(2)})`;
              ctx.lineWidth = 1;
              ctx.stroke();
            }
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (!isMobile) {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerleave', onLeave);
      }
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  return (
    <div ref={wrapRef} className="vbackdrop" aria-hidden="true">
      <div ref={gridRef} className="vbackdrop__grid" />
      <div ref={ringsRef} className="vbackdrop__rings">
        <span className="vbackdrop__ring vbackdrop__ring--outer" />
        <span className="vbackdrop__ring vbackdrop__ring--inner" />
      </div>
      <div ref={shardsRef} className="vbackdrop__shards">
        <span className="vbackdrop__shard vbackdrop__shard--1" />
        <span className="vbackdrop__shard vbackdrop__shard--2" />
        <span className="vbackdrop__shard vbackdrop__shard--3" />
      </div>
      <div className="vbackdrop__aurora" />
      <div ref={orbARef} className="vbackdrop__orb vbackdrop__orb--sage" />
      <div ref={orbBRef} className="vbackdrop__orb vbackdrop__orb--amber" />
      <canvas ref={canvasRef} className="vbackdrop__canvas" />
    </div>
  );
};
