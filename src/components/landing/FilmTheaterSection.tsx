import React, { useRef, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Pause, Play, VolumeX } from 'lucide-react';
import {
  applyDockWave,
  clearDockWave,
  gsap,
  useGSAP,
  useReducedMotion,
} from '../../lib/motion';
import { SplitRevealText } from './SplitRevealText';

gsap.registerPlugin(ScrollTrigger);

type FilmId = 'walkthrough' | 'launch';

interface WalkthroughChapter {
  id: string;
  timeLabel: string;
  seconds: number;
  title: string;
}

interface FilmEntry {
  id: FilmId;
  tabLabel: string;
  durationBadge: string;
  heading: string;
  description: string;
  src: string;
  poster: string;
  caption: string;
  chapters?: WalkthroughChapter[];
}

const WALKTHROUGH_CHAPTERS: WalkthroughChapter[] = [
  { id: 'login', timeLabel: '0:00', seconds: 0, title: 'Google Sign-In' },
  { id: 'build', timeLabel: '0:08', seconds: 8.1, title: 'N-Day Challenge' },
  { id: 'execute', timeLabel: '0:16', seconds: 16.4, title: 'Checkboxes & 80% Win' },
  { id: 'views', timeLabel: '0:25', seconds: 25.1, title: 'Matrix & GitHub Heatmap' },
  { id: 'timer', timeLabel: '0:35', seconds: 35.3, title: 'Clock & Overtime' },
  { id: 'settings', timeLabel: '0:44', seconds: 44.5, title: 'All 6 Settings' },
];

const FILMS: Record<FilmId, FilmEntry> = {
  walkthrough: {
    id: 'walkthrough',
    tabLabel: 'Full Walkthrough',
    durationBadge: '1:00',
    heading: 'Complete 60-second walkthrough',
    description:
      'Step-by-step tour from Google sign-in and N-day challenge setup through daily checkboxes, Spreadsheet Matrix, GitHub Heatmap, Overtime timer, and every Setting.',
    src: '/media/vantage-walkthrough.mp4',
    poster: '/media/vantage-walkthrough-poster.jpg',
    caption:
      'Includes voice narration and UI audio cues. Click any timestamp above or toggle Sound on.',
    chapters: WALKTHROUGH_CHAPTERS,
  },
  launch: {
    id: 'launch',
    tabLabel: 'Launch Film',
    durationBadge: '0:34',
    heading: 'Watch the 34-second launch film',
    description:
      'Real UI captures paired with kinetic motion and a unified Windows and Android showcase.',
    src: '/media/vantage-launch.mp4',
    poster: '/media/vantage-poster.jpg',
    caption:
      'Launch film plays muted cleanly until sound is toggled on. Press Pause anytime.',
  },
};

export const FilmTheaterSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const reducedMotion = useReducedMotion();
  const [activeId, setActiveId] = useState<FilmId>('walkthrough');
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(60);

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  useGSAP(
    () => {
      if (reducedMotion || !sectionRef.current || !frameRef.current) return;
      gsap.fromTo(
        frameRef.current,
        { y: 38, scale: 0.94, opacity: 0.85 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 84%',
            end: 'top 34%',
            scrub: 0.12,
          },
        }
      );
    },
    { scope: sectionRef, dependencies: [reducedMotion] }
  );

  const film = FILMS[activeId];

  const selectFilm = (nextId: FilmId) => {
    if (nextId === activeId) return;
    setActiveId(nextId);
    setCurrentTime(0);
    setPlaying(!reducedMotion);
  };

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

  const jumpToChapter = async (seconds: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = seconds;
    setCurrentTime(seconds);
    if (muted) {
      el.muted = false;
      setMuted(false);
    }
    try {
      await el.play();
      setPlaying(true);
    } catch {
      el.muted = true;
      setMuted(true);
      try {
        await el.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    }
  };

  const activeChapterIdx = film.chapters
    ? film.chapters.reduce(
        (acc, ch, idx) => (currentTime >= ch.seconds - 0.15 ? idx : acc),
        0
      )
    : -1;

  return (
    <section ref={sectionRef} id="film" className="vfilm">
      <div className="vsite__container">
        <div
          className="vfilm__tabs"
          role="tablist"
          aria-label="Choose video to watch"
        >
          {(['walkthrough', 'launch'] as FilmId[]).map((id) => {
            const entry = FILMS[id];
            const selected = activeId === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectFilm(id)}
                className="vfilm__tab"
              >
                <span>{entry.tabLabel}</span>
                <span className="vfilm__badge">{entry.durationBadge}</span>
              </button>
            );
          })}
        </div>

        <div className="vfilm__head">
          <div style={{ maxWidth: '58ch' }}>
            <SplitRevealText
              key={film.id}
              as="h2"
              text={film.heading}
              className="vsection-title"
            />
            <p className="vsection-lead" style={{ marginTop: 'var(--space-sm)' }}>
              {film.description}
            </p>
          </div>

          <div className="vfilm__controls">
            <button
              type="button"
              onClick={() => void togglePlay()}
              className="vbtn vbtn--secondary"
              aria-label={playing ? `Pause ${film.tabLabel}` : `Play ${film.tabLabel}`}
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
              aria-label={muted ? `Unmute ${film.tabLabel}` : `Mute ${film.tabLabel}`}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <span className="veq" aria-hidden="true">
                  <span className="veq__bar" />
                  <span className="veq__bar" />
                  <span className="veq__bar" />
                </span>
              )}
              <span>{muted ? 'Enable sound' : 'Sound on'}</span>
            </button>
          </div>
        </div>

        <div className={`vfilm__stage ${playing ? 'vfilm__stage--playing' : ''}`}>
          <div className="vfilm__aura" aria-hidden="true" />
          <figure
            ref={frameRef}
            className={`vfilm__frame ${playing ? 'vfilm__frame--playing' : ''}`}
            style={{ margin: 0 }}
          >
            <video
              key={film.id}
              ref={videoRef}
              className="vfilm__video"
              src={film.src}
              poster={film.poster}
              playsInline
              controls
              muted={muted}
              loop
              autoPlay={!reducedMotion}
              preload="metadata"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 60)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            />
            <div className="vfilm__progress" aria-hidden="true">
              <div
                className="vfilm__progress-fill"
                style={{ transform: `scaleX(${progress.toFixed(4)})` }}
              />
            </div>
          </figure>
        </div>

        {film.chapters && (
          <div
            className="vfilm__chapters"
            aria-label="Walkthrough chapters"
            onPointerLeave={(e) => clearDockWave(e.currentTarget, '.vfilm__chapter')}
          >
            {film.chapters.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => void jumpToChapter(ch.seconds)}
                onPointerEnter={(e) =>
                  applyDockWave(e.currentTarget.parentElement, e.currentTarget, '.vfilm__chapter')
                }
                className={`vfilm__chapter ${
                  idx === activeChapterIdx ? 'is-active' : ''
                }`}
              >
                <span className="vfilm__chapter-time">{ch.timeLabel}</span>
                <span>{ch.title}</span>
              </button>
            ))}
          </div>
        )}

        <p className="vfilm__caption">{film.caption}</p>
      </div>
    </section>
  );
};
