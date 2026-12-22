import React from 'react';

interface LandingNavProps {
  onOpenApp: () => void;
}

export const LandingNav: React.FC<LandingNavProps> = ({ onOpenApp }) => {
  return (
    <header className="vnav">
      <div className="vsite__container vnav__inner">
        <a href="#top" className="vnav__brand" aria-label="VANTAGE home">
          <img
            src="/icon.svg"
            alt=""
            width={28}
            height={28}
            className="rounded-md"
          />
          <span>VANTAGE</span>
        </a>

        <nav className="vnav__links" aria-label="Primary sections">
          <a href="#walkthrough" className="vnav__link">
            Product tour
          </a>
          <a href="#film" className="vnav__link">
            Walkthrough &amp; film
          </a>
          <a href="#download" className="vnav__link">
            Downloads
          </a>
        </nav>

        <div className="vnav__actions">
          <button
            type="button"
            onClick={onOpenApp}
            className="vbtn vbtn--quiet"
          >
            Open Web App
          </button>
        </div>
      </div>
    </header>
  );
};
