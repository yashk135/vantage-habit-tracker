import React from 'react';
import {
  GITHUB_RELEASES_URL,
  PLATFORM_DOWNLOADS,
} from '../../lib/downloads';
import { APP_VERSION } from '../../lib/version';

interface LandingFooterProps {
  onOpenApp: () => void;
}

export const LandingFooter: React.FC<LandingFooterProps> = ({ onOpenApp }) => {
  return (
    <footer className="vfooter">
      <div className="vsite__container">
        <div className="vfooter__inner">
          <div className="vfooter__left">
            <div className="vnav__brand">
              <img
                src="/icon.svg"
                alt=""
                width={24}
                height={24}
                className="rounded-md"
              />
              <span>VANTAGE</span>
            </div>
            <p
              style={{
                margin: 0,
                fontSize: 'var(--text-sm)',
                color: 'var(--color-muted)',
              }}
            >
              Self-competition habit arena, release{' '}
              <span className="vsite__num">v{APP_VERSION}</span>.
            </p>
          </div>

          <div className="vfooter__links">
            <a
              href={PLATFORM_DOWNLOADS.windows.url}
              download={PLATFORM_DOWNLOADS.windows.filename}
              className="vfooter__link"
            >
              Download for Windows
            </a>
            <a
              href={PLATFORM_DOWNLOADS.android.url}
              download={PLATFORM_DOWNLOADS.android.filename}
              className="vfooter__link"
            >
              Download APK
            </a>
            <a
              href="/app"
              onClick={(e) => {
                e.preventDefault();
                onOpenApp();
              }}
              className="vfooter__link"
            >
              Open Web App
            </a>
            <a
              href="/privacy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="vfooter__link"
            >
              Privacy Policy
            </a>
            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="vfooter__link"
            >
              GitHub Releases
            </a>
          </div>
        </div>

        <p className="vfooter__credit">
          Audio: &ldquo;bass impact 1.wav&rdquo; by aropson (CC BY 3.0).
        </p>
      </div>
    </footer>
  );
};
