import React, { useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useReducedMotion } from '../../lib/motion';

export const FilmTheaterSection: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const reducedMotion = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  const togglePlay = async () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      try {
        await el.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const toggleSound = async () => {
    const el = videoRef.current;
    if (!el) return;
    const nextMuted = !muted;
    el.muted = nextMuted;
    setMuted(nextMuted);
    if (!nextMuted && el.paused) {
      try {
        await el.play();
        setPlaying(true);
      } catch {
        // Ignore browser audio gate rejection
      }
    }
  };

  return (
    <section id="film" className="vfilm">
      <div className="vsite__container">
        <div className="vfilm__head">
          <div style={{ maxWidth: '52ch' }}>
            <h2 className="vsection-title">Watch the 34-second launch film</h2>
            <p className="vsection-lead" style={{ marginTop: 'var(--space-sm)' }}>
              Real UI captures paired with kinetic motion and a unified Windows and
              Android showcase.
            </p>
          </div>

          <div className="vfilm__controls">
            <button
              type="button"
              onClick={() => void togglePlay()}
              className="vbtn vbtn--secondary"
              aria-label={playing ? 'Pause launch film' : 'Play launch film'}
            >
              {playing ? (
                <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{playing ? 'Pause film' : 'Play film'}</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleSound()}
              className="vbtn vbtn--quiet"
              aria-pressed={!muted}
              aria-label={muted ? 'Unmute launch film' : 'Mute launch film'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{muted ? 'Enable sound' : 'Sound on'}</span>
            </button>
          </div>
        </div>

        <figure className="vfilm__frame" style={{ margin: 0 }}>
          <video
            ref={videoRef}
            className="vfilm__video"
            src="/media/vantage-launch.mp4"
            poster="/media/vantage-poster.jpg"
            playsInline
            muted={muted}
            loop
            autoPlay={!reducedMotion}
            preload="metadata"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
        </figure>
        <p className="vfilm__caption">
          Launch video plays muted cleanly until sound is toggled on. Press Pause anytime.
        </p>
      </div>
    </section>
  );
};
