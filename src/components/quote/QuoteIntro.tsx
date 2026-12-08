import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import type { Quote, QuoteFilter } from '../../types';
import { CATEGORY_LABELS, getNextQuote } from '../../lib/quotes';

interface QuoteIntroProps {
  filter: QuoteFilter;
  customQuotes: Quote[];
  dayNumber?: number;
  totalDays?: number;
  challengeName?: string;
  onContinue: () => void;
}

export const QuoteIntro: React.FC<QuoteIntroProps> = ({
  filter,
  customQuotes,
  dayNumber,
  totalDays,
  challengeName,
  onContinue,
}) => {
  const [quote, setQuote] = useState<Quote>(() => getNextQuote(filter, customQuotes));
  const [cycleKey, setCycleKey] = useState(0);

  const nextQuote = useCallback(() => {
    setQuote(getNextQuote(filter, customQuotes));
    setCycleKey((k) => k + 1);
  }, [filter, customQuotes]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onContinue();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        nextQuote();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onContinue, nextQuote]);

  const words = quote.text.split(' ');

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111113] text-[#FAF9F7] flex flex-col justify-between p-6 sm:p-12 overflow-hidden select-none"
      style={{
        paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Subtle ambient background vignette (zero loud colors) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, rgba(132, 169, 140, 0.08), transparent 60%)',
        }}
      />

      {/* Top metadata bar */}
      <div className="relative z-10 flex items-center justify-between max-w-4xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <img src="/icon.svg" alt="VANTAGE" className="w-6 h-6 rounded-md" />
          <span className="px-2.5 py-0.5 rounded-full font-mono-num text-[11px] uppercase tracking-wider bg-white/10 text-[#84A98C]">
            {CATEGORY_LABELS[quote.category]}
          </span>
        </div>

        {challengeName && dayNumber && totalDays && (
          <div className="font-mono-num text-xs text-[#84A98C] tracking-wider">
            DAY {dayNumber} / {totalDays}
          </div>
        )}
      </div>

      {/* Center Kinetic Typography Quote */}
      <div
        key={cycleKey}
        className="relative z-10 max-w-4xl w-full mx-auto my-auto py-8"
      >
        <div className="w-16 h-[2px] bg-[#84A98C] mb-8 animate-line-draw" />

        <blockquote className="font-display text-3xl sm:text-5xl md:text-6xl font-bold leading-[1.15] tracking-tight text-[#FAF9F7]">
          {words.map((word, idx) => (
            <React.Fragment key={`${cycleKey}-${idx}`}>
              <span
                className="inline-block animate-word-rise"
                style={{ animationDelay: `${80 + idx * 38}ms` }}
              >
                {word}
              </span>
              {idx < words.length - 1 ? ' ' : ''}
            </React.Fragment>
          ))}
        </blockquote>

        {quote.author && (
          <p
            className="mt-6 text-sm font-medium text-[#A1A1AA] animate-fade-up"
            style={{ animationDelay: `${140 + words.length * 38}ms` }}
          >
            — {quote.author}
          </p>
        )}

        {challengeName && (
          <p
            className="mt-8 text-xs text-[#71717A] font-mono-num animate-fade-up"
            style={{ animationDelay: `${220 + words.length * 38}ms` }}
          >
            ACTIVE ARENA: <span className="text-[#D4D4D8]">{challengeName}</span>
          </p>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="relative z-10 max-w-4xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
        <button
          type="button"
          onClick={nextQuote}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-[#A1A1AA] hover:text-[#FAF9F7] hover:bg-white/5 border border-white/10 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Another Quote</span>
          <kbd className="ml-1 px-1.5 py-0.5 text-[10px] rounded bg-white/10 text-[#A1A1AA]">
            R
          </kbd>
        </button>

        <button
          type="button"
          onClick={onContinue}
          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-[#FAF9F7] text-[#111113] text-sm font-semibold hover:bg-[#E4E4E7] transition-all cursor-pointer shadow-lg"
        >
          <span>Enter Workspace</span>
          <ArrowRight className="w-4 h-4" />
          <kbd className="ml-1 px-1.5 py-0.5 text-[10px] rounded bg-[#111113]/10 text-[#52525B]">
            Enter
          </kbd>
        </button>
      </div>
    </div>
  );
};
