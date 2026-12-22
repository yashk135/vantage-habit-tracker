import React, { useRef, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap, useGSAP, useReducedMotion } from '../../lib/motion';
import desktopDashboard from '../../assets/screens/desktop-dashboard.webp';
import desktopMatrix from '../../assets/screens/desktop-matrix.webp';
import desktopHeatmap from '../../assets/screens/desktop-heatmap.webp';
import desktopTimer from '../../assets/screens/desktop-timer.webp';
import mobileDashboard from '../../assets/screens/mobile-dashboard.webp';
import mobileMatrix from '../../assets/screens/mobile-matrix.webp';

gsap.registerPlugin(ScrollTrigger);

interface ShowcaseStep {
  id: string;
  index: string;
  title: string;
  description: string;
  desktopImage: string;
  desktopAlt: string;
  mobileImage: string;
  mobileAlt: string;
  caption: string;
}

const SHOWCASE_STEPS: ShowcaseStep[] = [
  {
    id: 'step-duel',
    index: '01',
    title: 'Self-Competition Duel',
    description:
      'Compare today against your strongest historical day.',
    desktopImage: desktopDashboard,
    desktopAlt: 'VANTAGE desktop dashboard showing Self-Competition Duel and daily pace trend',
    mobileImage: mobileDashboard,
    mobileAlt: 'VANTAGE Android app showing dashboard stats and bottom navigation tabs',
    caption: 'Dashboard with live duel pacing and current streak.',
  },
  {
    id: 'step-matrix',
    index: '02',
    title: 'Spreadsheet Matrix',
    description:
      'Hit 80% of daily habits to lock a winning day.',
    desktopImage: desktopMatrix,
    desktopAlt: 'VANTAGE spreadsheet habit matrix across 60 days with weekly progress rings',
    mobileImage: mobileMatrix,
    mobileAlt: 'VANTAGE Android spreadsheet matrix with single-tap habit toggles',
    caption: 'Spreadsheet matrix with weekly completion rings.',
  },
  {
    id: 'step-heatmap',
    index: '03',
    title: '60-Day Heatmap',
    description:
      'Inspect challenge consistency across desktop and phone.',
    desktopImage: desktopHeatmap,
    desktopAlt: 'VANTAGE 60-day execution heatmap grid across discipline tiers',
    mobileImage: mobileDashboard,
    mobileAlt: 'VANTAGE mobile overview linking directly to matrix and heatmap views',
    caption: 'Contribution heatmap shaded by completion score.',
  },
  {
    id: 'step-timer',
    index: '04',
    title: 'Ghost Pace Timer',
    description:
      'Race your record focus block past zero into overtime.',
    desktopImage: desktopTimer,
    desktopAlt: 'VANTAGE Ghost Pace focus timer with amber overtime tracking and session ledger',
    mobileImage: mobileMatrix,
    mobileAlt: 'VANTAGE Android bottom navigation bar with active focus clock badge',
    caption: 'Ghost Pace timer with soundscapes and lock-in ledger.',
  },
];

export const InteractiveShowcase: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const railFillRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewportMode, setViewportMode] = useState<'desktop' | 'android'>('desktop');
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      if (reducedMotion || !sectionRef.current) return;
      const cards = gsap.utils.toArray<HTMLElement>('[data-capture-card]', sectionRef.current);
      cards.forEach((card, idx) => {
        ScrollTrigger.create({
          trigger: card,
          start: 'top 55%',
          end: 'bottom 45%',
          onEnter: () => setActiveIndex(idx),
          onEnterBack: () => setActiveIndex(idx),
        });

        gsap.fromTo(
          card,
          { y: 42, scale: 0.94, rotateX: 7, opacity: 0.72 },
          {
            y: 0,
            scale: 1,
            rotateX: 0,
            opacity: 1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: card,
              start: 'top 88%',
              end: 'top 38%',
              scrub: 0.65,
            },
          }
        );

        const media = card.querySelector('.vscreen-figure__desktop, .vscreen-figure__mobile');
        if (media) {
          gsap.fromTo(
            media,
            { yPercent: -5 },
            {
              yPercent: 5,
              ease: 'none',
              scrollTrigger: {
                trigger: card,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.5,
              },
            }
          );
        }
      });

      if (railFillRef.current) {
        gsap.fromTo(
          railFillRef.current,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 38%',
              end: 'bottom 78%',
              scrub: 0.35,
            },
          }
        );
      }
    },
    { scope: sectionRef, dependencies: [reducedMotion] }
  );

  const handleCardMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    e.currentTarget.style.setProperty('--rx', `${(-ny * 5.5).toFixed(2)}deg`);
    e.currentTarget.style.setProperty('--ry', `${(nx * 6.5).toFixed(2)}deg`);
    e.currentTarget.style.setProperty('--mx', `${((nx + 0.5) * 100).toFixed(1)}%`);
    e.currentTarget.style.setProperty('--my', `${((ny + 0.5) * 100).toFixed(1)}%`);
  };

  const handleCardLeave = (e: React.PointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--rx', '0deg');
    e.currentTarget.style.setProperty('--ry', '0deg');
  };

  const handleStepClick = (idx: number) => {
    setActiveIndex(idx);
    const el = sectionRef.current?.querySelector(`[data-capture-card="${idx}"]`);
    if (el) {
      el.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }
  };

  return (
    <section id="walkthrough" ref={sectionRef} className="vshowcase">
      <div className="vsite__container">
        <div className="vshowcase__grid">
          {/* Left Sticky Guide */}
          <div className="vshowcase__sticky">
            <div className="vshowcase__head" style={{ marginBottom: 'var(--space-md)' }}>
              <h2 className="vsection-title">Four views running on one record</h2>
              <p className="vsection-lead">
                Inspect the Windows and Android interfaces.
              </p>
            </div>

            <div className="vshowcase__bar">
              <div className="vseg" role="tablist" aria-label="Device preview frame">
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewportMode === 'desktop'}
                  onClick={() => setViewportMode('desktop')}
                  className={`vseg__btn ${
                    viewportMode === 'desktop' ? 'vseg__btn--active' : ''
                  }`}
                >
                  Desktop screen
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewportMode === 'android'}
                  onClick={() => setViewportMode('android')}
                  className={`vseg__btn ${
                    viewportMode === 'android' ? 'vseg__btn--active' : ''
                  }`}
                >
                  Android APK
                </button>
              </div>
            </div>

            <div className="vshowcase__steps" role="list">
              <div className="vshowcase__rail" aria-hidden="true">
                <div ref={railFillRef} className="vshowcase__rail-fill" />
              </div>
              {SHOWCASE_STEPS.map((step, idx) => (
                <div
                  key={step.id}
                  className={`vstep-card ${
                    activeIndex === idx ? 'vstep-card--active' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleStepClick(idx)}
                    aria-current={activeIndex === idx ? 'step' : undefined}
                    className="vstep-trigger"
                  >
                    <span className="vstep-btn__index vsite__num">
                      {step.index}
                    </span>
                    <span>{step.title}</span>
                  </button>
                  <p className="vstep-btn__desc">{step.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Real Screenshot Stream */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-xl)',
            }}
          >
            {SHOWCASE_STEPS.map((step, idx) => (
              <figure
                key={step.id}
                data-capture-card={idx}
                onPointerMove={handleCardMove}
                onPointerLeave={handleCardLeave}
                className={`vscreen-figure ${
                  activeIndex === idx ? 'vscreen-figure--active' : ''
                }`}
              >
                {viewportMode === 'desktop' ? (
                  <img
                    src={step.desktopImage}
                    alt={step.desktopAlt}
                    width={1440}
                    height={900}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    className="vscreen-figure__desktop"
                  />
                ) : (
                  <div className="vscreen-figure__mobile-wrap">
                    <img
                      src={step.mobileImage}
                      alt={step.mobileAlt}
                      width={390}
                      height={844}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      className="vscreen-figure__mobile"
                    />
                  </div>
                )}
                <figcaption className="vscreen-caption">
                  {step.caption}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
