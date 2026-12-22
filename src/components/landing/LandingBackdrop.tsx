import React, { useEffect, useRef } from 'react';
import { gsap, useGSAP, useReducedMotion } from '../../lib/motion';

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
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pointer = { x: w * 0.55, y: h * 0.35, active: false };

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

    const count = w < 768 ? 28 : 54;
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.44,
      vy: (Math.random() - 0.5) * 0.44 - 0.08,
      r: 1.3 + Math.random() * 1.8,
      alpha: 0.24 + Math.random() * 0.34,
    }));

    const smoothPointer = { x: w * 0.55, y: h * 0.35 };

    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    window.addEventListener('resize', resize);

    const tick = () => {
      if (!document.hidden) {
        ctx.clearRect(0, 0, w, h);

        smoothPointer.x += (pointer.x - smoothPointer.x) * 0.09;
        smoothPointer.y += (pointer.y - smoothPointer.y) * 0.09;

        if (pointer.active) {
          const glow = ctx.createRadialGradient(
            smoothPointer.x,
            smoothPointer.y,
            0,
            smoothPointer.x,
            smoothPointer.y,
            240
          );
          glow.addColorStop(0, 'rgba(132, 169, 140, 0.14)');
          glow.addColorStop(0.55, 'rgba(132, 169, 140, 0.05)');
          glow.addColorStop(1, 'rgba(132, 169, 140, 0)');
          ctx.fillStyle = glow;
          ctx.fillRect(
            smoothPointer.x - 240,
            smoothPointer.y - 240,
            480,
            480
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
          if (pointer.active) {
            const dxm = smoothPointer.x - p.x;
            const dym = smoothPointer.y - p.y;
            const distM = Math.hypot(dxm, dym);
            if (distM < 230) {
              boost = (1 - distM / 230) * 0.56;
              // Gentle magnetic drift toward cursor spotlight
              p.x += (dxm / (distM || 1)) * boost * 0.45;
              p.y += (dym / (distM || 1)) * boost * 0.45;
              if (distM < 185) {
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(smoothPointer.x, smoothPointer.y);
                ctx.strokeStyle = `rgba(132, 169, 140, ${(boost * 0.45).toFixed(3)})`;
                ctx.lineWidth = 1;
                ctx.stroke();
              }
            }
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r + boost * 1.9, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(132, 169, 140, ${Math.min(0.92, p.alpha + boost).toFixed(3)})`;
          ctx.fill();

          for (let j = i + 1; j < particles.length; j++) {
            const q = particles[j];
            const dist = Math.hypot(p.x - q.x, p.y - q.y);
            if (dist < 155) {
              const lineAlpha = (1 - dist / 155) * (0.14 + boost * 0.22);
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(q.x, q.y);
              ctx.strokeStyle = `rgba(132, 169, 140, ${lineAlpha.toFixed(3)})`;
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
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  return (
    <div ref={wrapRef} className="vbackdrop" aria-hidden="true">
      <div className="vbackdrop__grid" />
      <div className="vbackdrop__aurora" />
      <div ref={orbARef} className="vbackdrop__orb vbackdrop__orb--sage" />
      <div ref={orbBRef} className="vbackdrop__orb vbackdrop__orb--amber" />
      <canvas ref={canvasRef} className="vbackdrop__canvas" />
    </div>
  );
};
