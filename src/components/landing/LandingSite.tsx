import React from 'react';
import './landing.css';
import { LandingMotionFX } from './LandingMotionFX';
import { LandingBackdrop } from './LandingBackdrop';
import { LandingNav } from './LandingNav';
import { HeroSection } from './HeroSection';
import { KineticTickerBand } from './KineticTickerBand';
import { InteractiveShowcase } from './InteractiveShowcase';
import { FilmTheaterSection } from './FilmTheaterSection';
import { ArchitectureBand } from './ArchitectureBand';
import { DownloadSection } from './DownloadSection';
import { LandingFooter } from './LandingFooter';

interface LandingSiteProps {
  onOpenApp: () => void;
}

export const LandingSite: React.FC<LandingSiteProps> = ({ onOpenApp }) => {
  return (
    <div className="vsite">
      <LandingMotionFX />
      <LandingBackdrop />
      <LandingNav onOpenApp={onOpenApp} />
      <main className="vsite__main">
        <HeroSection onOpenApp={onOpenApp} />
        <KineticTickerBand />
        <InteractiveShowcase />
        <FilmTheaterSection />
        <ArchitectureBand />
        <DownloadSection onOpenApp={onOpenApp} />
      </main>
      <LandingFooter onOpenApp={onOpenApp} />
    </div>
  );
};

export default LandingSite;
