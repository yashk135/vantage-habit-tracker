import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Check, CheckCircle2 } from 'lucide-react';
import {
  applyDockWave,
  clearDockWave,
  gsap,
  MOTION_EASE,
  useGSAP,
  useReducedMotion,
} from '../../lib/motion';

gsap.registerPlugin(ScrollTrigger);
import {
  detectVisitorPlatform,
  PLATFORM_DOWNLOADS,
} from '../../lib/downloads';
import { APP_VERSION } from '../../lib/version';
import { AndroidEmblem, WindowsEmblem } from './PlatformIcons';

interface HeroSectionProps {
  onOpenApp: () => void;
}

interface SampleHabit {
  id: string;
  title: string;
  done: boolean;
}

const INITIAL_HABITS: SampleHabit[] = [
  { id: 'wake', title: 'Wake 05:30', done: true },
  { id: 'work', title: 'Deep Work 90m', done: true },
  { id: 'train', title: 'Strength 45m', done: false },
  { id: 'read', title: 'Read 20 Pages', done: false },
  { id: 'sugar', title: 'Zero Sugar', done: false },
  { id: 'plan', title: 'Evening Review', done: false },
];

const RING_RADIUS = 38;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];
const MINI_HEAT_HISTORY = [0.92, 0.85, 0.45, 1, 0.88, 0.96, 0.82, 1, 0.91, 0.38, 0.86, 0.94, 1];

const formatClock = (totalSeconds: number): string => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenApp }) => {
  const heroRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const workbenchRef = useRef<HTMLElement | null>(null);
  const orbDotRef = useRef<SVGCircleElement | null>(null);
  const ringRef = useRef<SVGCircleElement | null>(null);
  const shockwaveRef = useRef<HTMLDivElement | null>(null);
  const ringWrapRef = useRef<HTMLDivElement | null>(null);
  const primaryBtnRef = useRef<HTMLAnchorElement | null>(null);
  const scrollCueRef = useRef<HTMLAnchorElement | null>(null);
  const todayFillRef = useRef<HTMLDivElement | null>(null);
  const pctRef = useRef<HTMLSpanElement | null>(null);
  const quickRotateXRef = useRef<gsap.QuickToFunc | null>(null);
  const quickRotateYRef = useRef<gsap.QuickToFunc | null>(null);
  const quickBtnXRef = useRef<gsap.QuickToFunc | null>(null);
  const quickBtnYRef = useRef<gsap.QuickToFunc | null>(null);
  const wasWonRef = useRef<boolean>(false);
  const [overtimeSec, setOvertimeSec] = useState(252);

  const reducedMotion = useReducedMotion();
  const [habits, setHabits] = useState<SampleHabit[]>(INITIAL_HABITS);

  const visitorPlatform = useMemo(() => detectVisitorPlatform(), []);
  const doneCount = useMemo(
    () => habits.filter((h) => h.done).length,
    [habits]
  );
  const scorePct = Math.round((doneCount / habits.length) * 100);
  const isWonDay = scorePct >= 80;

  useGSAP(
    () => {
      if (reducedMotion || !heroRef.current) return;

      gsap.fromTo(
        '[data-hero-word]',
        { yPercent: 112, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.72,
          stagger: 0.11,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );

      gsap.fromTo(
        '[data-hero-enter]',
        { y: 18, opacity: 0.65 },
        {
          y: 0,
          opacity: 1,
          duration: 0.56,
          stagger: 0.06,
          ease: MOTION_EASE,
          force3D: true,
          clearProps: 'transform,opacity',
        }
      );

      if (stageRef.current) {
        gsap.set(stageRef.current, {
          transformPerspective: 1200,
          transformStyle: 'preserve-3d',
        });
        quickRotateXRef.current = gsap.quickTo(stageRef.current, 'rotateX', {
          duration: 0.45,
          ease: 'power3.out',
        });
        quickRotateYRef.current = gsap.quickTo(stageRef.current, 'rotateY', {
          duration: 0.45,
          ease: 'power3.out',
        });
      }

      if (primaryBtnRef.current) {
        quickBtnXRef.current = gsap.quickTo(primaryBtnRef.current, 'x', {
          duration: 0.3,
          ease: 'power2.out',
        });
        quickBtnYRef.current = gsap.quickTo(primaryBtnRef.current, 'y', {
          duration: 0.3,
          ease: 'power2.out',
        });
      }

      if (workbenchRef.current) {
        gsap.to(workbenchRef.current, {
          y: -8,
          duration: 3.4,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      }

      const badges = gsap.utils.toArray<HTMLElement>('[data-float-badge]', heroRef.current);
      badges.forEach((badge, idx) => {
        gsap.to(badge, {
          y: idx % 2 === 0 ? -10 : 9,
          rotation: idx % 2 === 0 ? -1.6 : 1.6,
          duration: 2.6 + idx * 0.55,
          delay: idx * 0.35,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      });

      if (orbDotRef.current) {
        gsap.to(orbDotRef.current, {
          rotation: 360,
          svgOrigin: '48 48',
          duration: 7.5,
          repeat: -1,
          ease: 'none',
        });
      }

      if (scrollCueRef.current) {
        gsap.to(scrollCueRef.current, {
          opacity: 0,
          y: 12,
          scrollTrigger: {
            trigger: heroRef.current,
            start: '12% top',
            end: '28% top',
            scrub: true,
          },
        });
      }
    },
    { scope: heroRef, dependencies: [reducedMotion] }
  );

  useEffect(() => {
    if (reducedMotion) return;
    const id = window.setInterval(() => {
      if (!document.hidden) {
        setOvertimeSec((prev) => prev + 1);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [reducedMotion]);

  const handleStageMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    quickRotateYRef.current?.(nx * 10);
    quickRotateXRef.current?.(-ny * 8);
    if (workbenchRef.current) {
      workbenchRef.current.style.setProperty('--mx', `${((nx + 0.5) * 100).toFixed(1)}%`);
      workbenchRef.current.style.setProperty('--my', `${((ny + 0.5) * 100).toFixed(1)}%`);
    }
  };

  const handleStageLeave = () => {
    quickRotateXRef.current?.(0);
    quickRotateYRef.current?.(0);
  };

  const handleBtnMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (reducedMotion || !primaryBtnRef.current) return;
    const rect = primaryBtnRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    quickBtnXRef.current?.(nx * 14);
    quickBtnYRef.current?.(ny * 8);
  };

  const handleBtnLeave = () => {
    quickBtnXRef.current?.(0);
    quickBtnYRef.current?.(0);
  };

  useGSAP(
    () => {
      const targetOffset =
        RING_CIRCUMFERENCE - (scorePct / 100) * RING_CIRCUMFERENCE;
      const ratio = Math.max(0.06, scorePct / 100);

      if (reducedMotion) {
        if (ringRef.current) {
          ringRef.current.style.strokeDashoffset = `${targetOffset}`;
        }
        if (todayFillRef.current) {
          todayFillRef.current.style.transform = `scaleX(${ratio})`;
        }
        if (pctRef.current) {
          pctRef.current.textContent = `${scorePct}%`;
        }
        wasWonRef.current = isWonDay;
        return;
      }

      if (ringRef.current) {
        gsap.to(ringRef.current, {
          strokeDashoffset: targetOffset,
          duration: 0.42,
          ease: MOTION_EASE,
        });
      }
      if (todayFillRef.current) {
        gsap.to(todayFillRef.current, {
          scaleX: ratio,
          duration: 0.42,
          ease: MOTION_EASE,
        });
      }
      if (pctRef.current) {
        const counter = {
          val: parseInt(pctRef.current.textContent || `${scorePct}`, 10) || 0,
        };
        gsap.to(counter, {
          val: scorePct,
          duration: 0.36,
          ease: 'power2.out',
          onUpdate: () => {
            if (pctRef.current) {
              pctRef.current.textContent = `${Math.round(counter.val)}%`;
            }
          },
        });
      }

      // Celebratory 80% Win Rule burst when threshold is crossed
      if (isWonDay && !wasWonRef.current) {
        if (workbenchRef.current) {
          gsap.fromTo(
            workbenchRef.current,
            { scale: 1.022 },
            { scale: 1, duration: 0.55, ease: 'elastic.out(1, 0.55)' }
          );
        }
        if (shockwaveRef.current) {
          gsap.fromTo(
            shockwaveRef.current,
            { scale: 0.72, opacity: 0.85 },
            { scale: 2.15, opacity: 0, duration: 0.75, ease: 'power2.out' }
          );
        }
        if (ringWrapRef.current) {
          const sparks = gsap.utils.toArray<HTMLElement>('[data-ring-spark]', ringWrapRef.current);
          sparks.forEach((sp, i) => {
            const rad = ((SPARK_ANGLES[i] || 0) * Math.PI) / 180;
            const dist = 54 + (i % 2) * 14;
            gsap.fromTo(
              sp,
              { x: 0, y: 0, scale: 1.2, opacity: 1 },
              {
                x: Math.cos(rad) * dist,
                y: Math.sin(rad) * dist,
                scale: 0.15,
                opacity: 0,
                duration: 0.68,
                ease: 'power3.out',
              }
            );
          });
        }
      }
      wasWonRef.current = isWonDay;
    },
    { scope: heroRef, dependencies: [scorePct, isWonDay, reducedMotion] }
  );

  const toggleHabit = (id: string) => {
    setHabits((prev) =>
      prev.map((h) => (h.id === id ? { ...h, done: !h.done } : h))
    );
  };

  const platformRecommendation =
    visitorPlatform === 'windows'
      ? `Recommended for this Windows PC: v${APP_VERSION} 64-bit installer (128 MB)`
      : visitorPlatform === 'android'
        ? `Recommended for this Android device: direct APK v${APP_VERSION} (1.84 MB)`
        : `Ready for Windows 10/11, Android 8+, and every modern browser (v${APP_VERSION})`;

  return (
    <section id="top" ref={heroRef} className="vhero">
      <div className="vsite__container vhero__grid">
        <div className="vhero__copy">
          <h1 className="vhero__title">
            <span className="vhero__line-mask">
              <span data-hero-word className="vhero__word">
                Beat yesterday.
              </span>
            </span>
            <span className="vhero__line-mask">
              <span data-hero-word className="vhero__word vhero__word--shimmer">
                Every single day.
              </span>
            </span>
          </h1>
          <p data-hero-enter className="vhero__lead">
            Habit matrix, 60-day heatmap, and focus timer for Windows and Android.
          </p>

          <div data-hero-enter className="vhero__actions">
            <a
              ref={primaryBtnRef}
              onPointerMove={handleBtnMove}
              onPointerLeave={handleBtnLeave}
              href={PLATFORM_DOWNLOADS.windows.url}
              download={PLATFORM_DOWNLOADS.windows.filename}
              className="vbtn vbtn--primary vbtn--sweep"
            >
              <WindowsEmblem className="w-4 h-4 shrink-0" />
              <span>{PLATFORM_DOWNLOADS.windows.buttonText}</span>
            </a>

            <a
              href={PLATFORM_DOWNLOADS.android.url}
              download={PLATFORM_DOWNLOADS.android.filename}
              className="vbtn vbtn--secondary"
            >
              <AndroidEmblem className="w-4 h-4 shrink-0" />
              <span>{PLATFORM_DOWNLOADS.android.buttonText}</span>
            </a>
          </div>

          <p data-hero-enter className="vhero__hint">
            <span className="vhero__hint-strong">{platformRecommendation}</span>
            {', or '}
            <a
              href="/app"
              onClick={(e) => {
                e.preventDefault();
                onOpenApp();
              }}
              className="vworkbench__foot-link"
            >
              open Web App in browser
            </a>
          </p>
        </div>

        {/* Interactive Hero Signature: Try the 80% Win Rule live */}
        <div
          ref={stageRef}
          className="vhero__stage"
          onPointerMove={handleStageMove}
          onPointerLeave={handleStageLeave}
        >
          <div data-hero-enter data-float-badge className="vfloat-badge vfloat-badge--tl">
            <span className="vfloat-badge__dot" />
            <span>Ghost Duel · Live</span>
          </div>
          <div data-hero-enter data-float-badge className="vfloat-badge vfloat-badge--tr">
            <span className="vfloat-badge__mono">80%</span>
            <span>Win Rule Gate</span>
          </div>
          <div data-hero-enter data-float-badge className="vfloat-badge vfloat-badge--br">
            <span className="vfloat-badge__label">Overtime</span>
            <span className="vfloat-badge__mono">+{formatClock(overtimeSec)}</span>
          </div>
          <figure
            ref={workbenchRef}
            data-hero-enter
            className={`vworkbench ${isWonDay ? 'vworkbench--won' : ''}`}
            aria-label="Interactive 80% Win Rule simulator"
          >
          <div className="vworkbench__beam" aria-hidden="true" />
          <div className="vworkbench__head">
            <div>
              <h2 className="vworkbench__title">Self-Competition Duel</h2>
              <p className="vworkbench__sub">
                Check habits below to break past 80% against your best day.
              </p>
            </div>
            <div
              role="status"
              className={`vworkbench__status ${
                isWonDay ? 'vworkbench__status--won' : ''
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isWonDay ? 'Day won (target hit)' : `${80 - scorePct}% to win`}
              </span>
            </div>
          </div>

          <div className="vworkbench__duel">
            <div className="vworkbench__bars">
              <div>
                <div className="vbar__row">
                  <span className="vbar__label">Today pace</span>
                  <span className="vsite__num">
                    {doneCount}/{habits.length} done
                  </span>
                </div>
                <div className="vbar__track">
                  <div
                    ref={todayFillRef}
                    className={`vbar__fill ${
                      isWonDay ? 'vbar__fill--won' : 'vbar__fill--today'
                    }`}
                    style={{ transform: `scaleX(${Math.max(0.06, scorePct / 100)})` }}
                  />
                </div>
              </div>

              <div>
                <div className="vbar__row">
                  <span className="vbar__label">Past-you ghost</span>
                  <span className="vsite__num">100%</span>
                </div>
                <div className="vbar__track">
                  <div
                    className="vbar__fill vbar__fill--ghost"
                    style={{ transform: 'scaleX(1)' }}
                  />
                </div>
              </div>
            </div>

            <div ref={ringWrapRef} className="vring">
              <div className="vring__aura" aria-hidden="true" />
              <div ref={shockwaveRef} className="vring__shockwave" aria-hidden="true" />
              {SPARK_ANGLES.map((deg, idx) => (
                <span
                  key={deg}
                  data-ring-spark
                  className={`vring__spark ${idx % 2 === 1 ? 'vring__spark--amber' : ''}`}
                  aria-hidden="true"
                />
              ))}
              <svg
                width="96"
                height="96"
                viewBox="0 0 96 96"
                className="vring__svg"
                aria-hidden="true"
              >
                <circle
                  cx="48"
                  cy="48"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="var(--color-track-bg)"
                  strokeWidth="8"
                />
                <circle
                  ref={ringRef}
                  cx="48"
                  cy="48"
                  r={RING_RADIUS}
                  fill="none"
                  stroke={isWonDay ? 'var(--color-accent)' : 'var(--color-amber)'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={
                    RING_CIRCUMFERENCE - (scorePct / 100) * RING_CIRCUMFERENCE
                  }
                />
                <circle
                  ref={orbDotRef}
                  cx="48"
                  cy="10"
                  r="3.4"
                  fill={isWonDay ? 'var(--color-accent)' : 'var(--color-amber)'}
                />
              </svg>
              <div className="vring__label">
                <span ref={pctRef} className="vring__pct vsite__num">
                  {scorePct}%
                </span>
                <span className="vring__sub">
                  {isWonDay ? 'Won' : 'Goal 80%'}
                </span>
              </div>
            </div>
          </div>

          <div
            className="vchecks"
            onPointerLeave={(e) => clearDockWave(e.currentTarget, '.vcheck-btn')}
          >
            {habits.map((h) => (
              <button
                key={h.id}
                type="button"
                aria-pressed={h.done}
                onClick={() => toggleHabit(h.id)}
                onPointerEnter={(e) =>
                  applyDockWave(e.currentTarget.parentElement, e.currentTarget, '.vcheck-btn')
                }
                className={`vcheck-btn ${h.done ? 'vcheck-btn--done' : ''}`}
              >
                <span className="vcheck-box" aria-hidden="true">
                  {h.done && <Check className="w-3.5 h-3.5" />}
                </span>
                <span>{h.title}</span>
              </button>
            ))}
          </div>

          <div className="vmini-heat" aria-label="14-day live consistency wave">
            <span className="vmini-heat__label">14D FLOW</span>
            <div className="vmini-heat__cells">
              {MINI_HEAT_HISTORY.map((lvl, idx) => (
                <span
                  key={idx}
                  data-mini-cell
                  className={`vmini-heat__cell ${
                    lvl >= 0.8
                      ? 'vmini-heat__cell--won'
                      : 'vmini-heat__cell--miss'
                  }`}
                  style={
                    {
                      opacity: 0.45 + lvl * 0.55,
                      '--cell-delay': `${(idx * 0.08).toFixed(2)}s`,
                    } as React.CSSProperties
                  }
                />
              ))}
              <span
                data-mini-cell
                className={`vmini-heat__cell vmini-heat__cell--today ${
                  isWonDay ? 'vmini-heat__cell--won' : 'vmini-heat__cell--amber'
                }`}
                style={{ '--cell-delay': '1.12s' } as React.CSSProperties}
              />
            </div>
            <span className="vmini-heat__tag vsite__num">
              {isWonDay ? 'STREAK +1' : 'LIVE'}
            </span>
          </div>

          <div className="vworkbench__foot">
            <span>Sample interactive checkoff</span>
            <a href="#walkthrough" className="vworkbench__foot-link">
              Inspect real screens
            </a>
          </div>
        </figure>
        </div>
      </div>

      <a
        ref={scrollCueRef}
        href="#walkthrough"
        className="vscroll-cue"
        aria-label="Scroll to interactive tour"
      >
        <span className="vscroll-cue__mouse" aria-hidden="true">
          <span className="vscroll-cue__wheel" />
        </span>
        <span>Scroll to explore</span>
      </a>
    </section>
  );
};
