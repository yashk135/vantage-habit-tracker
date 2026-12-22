import React, { useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Globe } from 'lucide-react';
import { gsap, useGSAP, useReducedMotion } from '../../lib/motion';
import {
  detectVisitorPlatform,
  PLATFORM_DOWNLOADS,
} from '../../lib/downloads';
import { APP_VERSION } from '../../lib/version';
import { AndroidEmblem, WindowsEmblem } from './PlatformIcons';
import { SplitRevealText } from './SplitRevealText';
import { WaveSeam } from './WaveSeam';

gsap.registerPlugin(ScrollTrigger);

interface DownloadSectionProps {
  onOpenApp: () => void;
}

export const DownloadSection: React.FC<DownloadSectionProps> = ({ onOpenApp }) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const reducedMotion = useReducedMotion();
  const visitor = detectVisitorPlatform();
  const win = PLATFORM_DOWNLOADS.windows;
  const android = PLATFORM_DOWNLOADS.android;

  useGSAP(
    () => {
      if (reducedMotion || !sectionRef.current) return;
      gsap.from('.vplatform-card', {
        y: 34,
        rotateX: 6,
        opacity: 0,
        duration: 0.6,
        stagger: 0.1,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.vdownloads__grid',
          start: 'top 86%',
          once: true,
        },
      });
    },
    { scope: sectionRef, dependencies: [reducedMotion] }
  );

  const handleCardMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    e.currentTarget.style.setProperty('--mx', `${((nx + 0.5) * 100).toFixed(1)}%`);
    e.currentTarget.style.setProperty('--my', `${((ny + 0.5) * 100).toFixed(1)}%`);
    if (!reducedMotion) {
      e.currentTarget.style.setProperty('--rx', `${(-ny * 6.5).toFixed(2)}deg`);
      e.currentTarget.style.setProperty('--ry', `${(nx * 7.5).toFixed(2)}deg`);
    }
  };

  const handleCardLeave = (e: React.PointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--rx', '0deg');
    e.currentTarget.style.setProperty('--ry', '0deg');
  };

  return (
    <section ref={sectionRef} id="download" className="vdownloads">
      <WaveSeam variant="to-obsidian" />
      <div className="vsite__container">
        <div className="vdownloads__head">
          <SplitRevealText
            as="h2"
            text="Install VANTAGE everywhere"
            className="vsection-title"
          />
          <p className="vsection-lead">Choose your device.</p>
        </div>

        <div className="vdownloads__grid">
          {/* Windows Card */}
          <article
            onPointerMove={handleCardMove}
            onPointerLeave={handleCardLeave}
            className={`vplatform-card ${
              visitor === 'windows' ? 'vplatform-card--featured' : ''
            }`}
          >
            {visitor === 'windows' && (
              <span className="vplatform-card__beam" aria-hidden="true" />
            )}
            <div className="vplatform-card__top">
              <div className="vplatform-card__icon-row">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="vplatform-card__name">{win.label}</h3>
                  {visitor === 'windows' && (
                    <span className="vplatform-pill">Recommended</span>
                  )}
                </div>
                <WindowsEmblem className="w-5 h-5" />
              </div>
              <div className="vplatform-card__meta vsite__num">
                {win.version} &nbsp; {win.fileSize}
              </div>
              <p className="vplatform-card__desc">{win.requirement}</p>
            </div>

            <div className="vplatform-card__actions">
              <a
                href={win.url}
                download={win.filename}
                className="vbtn vbtn--primary"
              >
                <WindowsEmblem className="w-4 h-4 shrink-0" />
                <span>{win.buttonText}</span>
              </a>

              {win.secondaryUrl && win.secondaryLabel && (
                <a
                  href={win.secondaryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vplatform-card__sublink"
                >
                  Portable .exe
                </a>
              )}

              <p className="vplatform-card__note">
                SmartScreen: More info, Run anyway.
              </p>
            </div>
          </article>

          {/* Android APK Card */}
          <article
            onPointerMove={handleCardMove}
            onPointerLeave={handleCardLeave}
            className={`vplatform-card ${
              visitor === 'android' ? 'vplatform-card--featured' : ''
            }`}
          >
            {visitor === 'android' && (
              <span className="vplatform-card__beam" aria-hidden="true" />
            )}
            <div className="vplatform-card__top">
              <div className="vplatform-card__icon-row">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="vplatform-card__name">{android.label}</h3>
                  {visitor === 'android' && (
                    <span className="vplatform-pill">Recommended</span>
                  )}
                </div>
                <AndroidEmblem className="w-5 h-5" />
              </div>
              <div className="vplatform-card__meta vsite__num">
                {android.version} &nbsp; {android.fileSize}
              </div>
              <p className="vplatform-card__desc">{android.requirement}</p>
            </div>

            <div className="vplatform-card__actions">
              <a
                href={android.url}
                download={android.filename}
                className="vbtn vbtn--secondary"
              >
                <AndroidEmblem className="w-4 h-4 shrink-0" />
                <span>{android.buttonText}</span>
              </a>

              {android.secondaryUrl && android.secondaryLabel && (
                <a
                  href={android.secondaryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vplatform-card__sublink"
                >
                  GitHub Releases
                </a>
              )}

              <p className="vplatform-card__note">
                Allow browser installs if asked.
              </p>
            </div>
          </article>

          {/* Web App Card */}
          <article
            onPointerMove={handleCardMove}
            onPointerLeave={handleCardLeave}
            className={`vplatform-card ${
              visitor === 'other' ? 'vplatform-card--featured' : ''
            }`}
          >
            {visitor === 'other' && (
              <span className="vplatform-card__beam" aria-hidden="true" />
            )}
            <div className="vplatform-card__top">
              <div className="vplatform-card__icon-row">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="vplatform-card__name">Web Browser</h3>
                  {visitor === 'other' && (
                    <span className="vplatform-pill">Recommended</span>
                  )}
                </div>
                <Globe className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="vplatform-card__meta vsite__num">
                v{APP_VERSION} &nbsp; PWA
              </div>
              <p className="vplatform-card__desc">Chrome, Edge, or Safari</p>
            </div>

            <div className="vplatform-card__actions">
              <button
                type="button"
                onClick={onOpenApp}
                className="vbtn vbtn--quiet"
              >
                <span>Open Web App</span>
              </button>

              <a
                href="/privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="vplatform-card__sublink"
              >
                Privacy Policy
              </a>

              <p className="vplatform-card__note">Guest, Email, or Google.</p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};
