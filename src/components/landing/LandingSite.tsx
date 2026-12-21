import React from 'react';
import './landing.css';
import { LandingNav } from './LandingNav';
import { HeroSection } from './HeroSection';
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
      <LandingNav onOpenApp={onOpenApp} />
      <main>
        <HeroSection onOpenApp={onOpenApp} />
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
