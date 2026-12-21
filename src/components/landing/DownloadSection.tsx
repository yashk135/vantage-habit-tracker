import React from 'react';
import { Globe } from 'lucide-react';
import {
  detectVisitorPlatform,
  PLATFORM_DOWNLOADS,
} from '../../lib/downloads';
import { APP_VERSION } from '../../lib/version';
import { AndroidEmblem, WindowsEmblem } from './PlatformIcons';

interface DownloadSectionProps {
  onOpenApp: () => void;
}

export const DownloadSection: React.FC<DownloadSectionProps> = ({ onOpenApp }) => {
  const visitor = detectVisitorPlatform();
  const win = PLATFORM_DOWNLOADS.windows;
  const android = PLATFORM_DOWNLOADS.android;

  return (
    <section id="download" className="vdownloads">
      <div className="vsite__container">
        <div className="vdownloads__head">
          <h2 className="vsection-title">Install VANTAGE everywhere</h2>
          <p className="vsection-lead">Choose your device.</p>
        </div>

        <div className="vdownloads__grid">
          {/* Windows Card */}
          <article
            className={`vplatform-card ${
              visitor === 'windows' ? 'vplatform-card--featured' : ''
            }`}
          >
            <div className="vplatform-card__top">
              <div className="vplatform-card__icon-row">
                <h3 className="vplatform-card__name">{win.label}</h3>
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
            className={`vplatform-card ${
              visitor === 'android' ? 'vplatform-card--featured' : ''
            }`}
          >
            <div className="vplatform-card__top">
              <div className="vplatform-card__icon-row">
                <h3 className="vplatform-card__name">{android.label}</h3>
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
            className={`vplatform-card ${
              visitor === 'other' ? 'vplatform-card--featured' : ''
            }`}
          >
            <div className="vplatform-card__top">
              <div className="vplatform-card__icon-row">
                <h3 className="vplatform-card__name">Web Browser</h3>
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
