import React, { useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  applyDockWave,
  clearDockWave,
  gsap,
  useGSAP,
  useReducedMotion,
} from '../../lib/motion';
import { SplitRevealText } from './SplitRevealText';
import { WaveSeam } from './WaveSeam';

gsap.registerPlugin(ScrollTrigger);

interface ArchitectureMetric {
  id: string;
  start: number;
  end: number;
  suffix: string;
  label: string;
  detail: string;
}

const ARCHITECTURE_METRICS: ArchitectureMetric[] = [
  {
    id: 'win-rule',
    start: 0,
    end: 80,
    suffix: '%',
    label: 'Daily Win Gate',
    detail: 'Locks momentum instead of punishing one miss',
  },
  {
    id: 'days',
    start: 0,
    end: 365,
    suffix: '+',
    label: 'Challenge Horizon',
    detail: 'Multi-month discipline arenas on one ledger',
  },
  {
    id: 'views',
    start: 0,
    end: 6,
    suffix: '',
    label: 'Live Workspaces',
    detail: 'Duel, Matrix, Heatmap, Clock, Daily, Settings',
  },
  {
    id: 'latency',
    start: 180,
    end: 0,
    suffix: 'ms',
    label: 'Offline Save Lag',
    detail: 'Instant local writes synced via Supabase',
  },
];

const COMPARISON_ROWS = [
  {
    feature: 'Win rule',
    streakApps: 'Resets to zero after one miss',
    vantage: 'Wins lock at 80% completion',
  },
  {
    feature: 'Benchmark',
    streakApps: 'Counters with zero pace',
    vantage: 'Races your best recorded day',
  },
  {
    feature: 'Focus clock',
    streakApps: 'Stops flat at zero',
    vantage: 'Banks overtime past 00:00',
  },
  {
    feature: 'Storage',
    streakApps: 'Requires login before use',
    vantage: 'Local DB plus cloud sync',
  },
];

const SYSTEM_PILLARS = [
  {
    title: 'Local speed',
    copy: 'Every toggle saves offline immediately.',
  },
  {
    title: 'Cloud sync',
    copy: 'Same arena across Windows, Android, Web.',
  },
  {
    title: 'Quiet alerts',
    copy: 'Morning and night nudges protect 80%.',
  },
];

export const ArchitectureBand: React.FC = () => {
  const bandRef = useRef<HTMLElement | null>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      if (reducedMotion || !bandRef.current) return;

      const metricEls = gsap.utils.toArray<HTMLElement>('[data-arch-num]', bandRef.current);
      metricEls.forEach((el, idx) => {
        const meta = ARCHITECTURE_METRICS[idx];
        if (!meta) return;
        const obj = { val: meta.start };
        gsap.to(obj, {
          val: meta.end,
          duration: 1.35,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
          onUpdate: () => {
            el.textContent = `${Math.round(obj.val)}${meta.suffix}`;
          },
        });
      });

      const beamEl = bandRef.current.querySelector('.valabaster__beam');
      if (beamEl) {
        gsap.fromTo(
          beamEl,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 1.0,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: bandRef.current,
              start: 'top 86%',
              once: true,
            },
          }
        );
      }

      gsap.from('.vmetric-card', {
        y: 26,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.vmetrics',
          start: 'top 85%',
          once: true,
        },
      });

      gsap.from('.vcompare tbody tr', {
        x: -24,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.vcompare',
          start: 'top 85%',
          once: true,
        },
      });

      gsap.from('.vparity__item', {
        y: 28,
        opacity: 0,
        duration: 0.55,
        stagger: 0.1,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.vparity',
          start: 'top 88%',
          once: true,
        },
      });
    },
    { scope: bandRef, dependencies: [reducedMotion] }
  );

  return (
    <section ref={bandRef} id="system" className="valabaster">
      <WaveSeam variant="to-alabaster" />
      <div className="valabaster__beam" aria-hidden="true" />
      <div className="vsite__container">
        <div className="vshowcase__head">
          <SplitRevealText
            as="h2"
            text="Built to replace brittle streaks"
            className="vsection-title"
          />
          <p className="vsection-lead">
            One off night never erases forty clean mornings.
          </p>
        </div>

        <div
          className="vmetrics"
          aria-label="System benchmarks"
          onPointerLeave={(e) => clearDockWave(e.currentTarget, '.vmetric-card')}
        >
          {ARCHITECTURE_METRICS.map((m) => (
            <div
              key={m.id}
              onPointerEnter={(e) =>
                applyDockWave(e.currentTarget.parentElement, e.currentTarget, '.vmetric-card')
              }
              className="vmetric-card"
            >
              <span
                data-arch-num
                className="vmetric-card__num vsite__num"
              >
                {m.end}
                {m.suffix}
              </span>
              <span className="vmetric-card__label">{m.label}</span>
              <span className="vmetric-card__detail">{m.detail}</span>
            </div>
          ))}
        </div>

        <table className="vcompare">
          <thead>
            <tr>
              <th scope="col">Dimension</th>
              <th scope="col">Typical streak apps</th>
              <th scope="col">Vantage system</th>
            </tr>
          </thead>
          <tbody>
            {COMPARISON_ROWS.map((row) => (
              <tr key={row.feature}>
                <td className="vcompare__key">{row.feature}</td>
                <td className="vcompare__old" data-label="Typical streak apps">
                  {row.streakApps}
                </td>
                <td className="vcompare__vantage" data-label="Vantage system">
                  {row.vantage}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="vparity">
          {SYSTEM_PILLARS.map((pillar) => (
            <div key={pillar.title} className="vparity__item">
              <h3 className="vparity__title">{pillar.title}</h3>
              <p className="vparity__copy">{pillar.copy}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
