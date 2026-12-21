import React, { useMemo, useState } from 'react';
import { Flame, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type {
  AppSettings,
  Quote,
  QuoteCategory,
  QuoteFilter,
} from '../../types';
import { BUILTIN_QUOTES, CATEGORY_LABELS, getNextQuote } from '../../lib/quotes';
import { generateId } from '../../lib/storage';
import { sanitizeText } from '../../lib/validation';
import { Button } from '../ui/Button';

interface QuotesSettingsSectionProps {
  settings: AppSettings;
  authorName: string;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onTriggerQuote: () => void;
}

const QUOTE_FILTERS: { id: QuoteFilter; label: string }[] = [
  { id: 'all', label: 'All Mixed' },
  { id: 'no_mercy', label: 'No Mercy' },
  { id: 'rage', label: 'Controlled Rage' },
  { id: 'brutal', label: 'Brutal Truth' },
  { id: 'revenge', label: 'Silent Revenge' },
  { id: 'stoic', label: 'Stoic Resolve' },
];

export const QuotesSettingsSection: React.FC<QuotesSettingsSectionProps> = ({
  settings,
  authorName,
  onUpdateSettings,
  onTriggerQuote,
}) => {
  const [newQuoteText, setNewQuoteText] = useState('');
  const [newQuoteCat, setNewQuoteCat] = useState<QuoteCategory>('no_mercy');
  const [previewQuote, setPreviewQuote] = useState<Quote>(() =>
    getNextQuote(settings.quote_filter, settings.custom_quotes)
  );

  const quotePoolCount = useMemo(() => {
    const all = [...settings.custom_quotes, ...BUILTIN_QUOTES];
    if (settings.quote_filter === 'all') return all.length;
    return all.filter((q) => q.category === settings.quote_filter).length;
  }, [settings.quote_filter, settings.custom_quotes]);

  const handleAddCustomQuote = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedText = sanitizeText(newQuoteText, 320, '');
    if (!cleanedText) return;
    if (settings.custom_quotes.length >= 200) return;
    const quote: Quote = {
      id: `custom-${generateId()}`,
      text: cleanedText,
      category: newQuoteCat,
      author: sanitizeText(authorName, 80, 'Challenger'),
      isCustom: true,
    };
    onUpdateSettings({
      custom_quotes: [quote, ...settings.custom_quotes],
    });
    setPreviewQuote(quote);
    setNewQuoteText('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 sm:p-7 shadow-[var(--shadow-card)] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">Quote Intensity Filter</h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {quotePoolCount} active quotes in rotation
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={onTriggerQuote}>
            <Flame className="w-3.5 h-3.5 text-[var(--amber)]" />
            <span>Open Fullscreen</span>
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {QUOTE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={settings.quote_filter === f.id}
              onClick={() => {
                onUpdateSettings({ quote_filter: f.id });
                setPreviewQuote(getNextQuote(f.id, settings.custom_quotes));
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer text-left transition-[background-color,color,border-color] duration-150 ${
                settings.quote_filter === f.id
                  ? 'bg-[#111113] text-[#FAF9F7] border-[#111113]'
                  : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)] border-[var(--border-stone)] hover:text-[var(--text-ink)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={settings.show_quote_on_launch}
            onChange={(e) =>
              onUpdateSettings({ show_quote_on_launch: e.target.checked })
            }
            className="accent-[var(--accent)]"
          />
          <span>Show quote screen on every launch</span>
        </label>

        <form
          onSubmit={handleAddCustomQuote}
          className="space-y-3 pt-4 border-t border-[var(--border-stone)]"
        >
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Your Custom Quotes ({settings.custom_quotes.length})
          </h4>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              maxLength={320}
              aria-label="Custom quote text"
              value={newQuoteText}
              onChange={(e) => setNewQuoteText(e.target.value)}
              placeholder="Write your own quote..."
              className="flex-1 min-w-[220px] px-3.5 py-2 text-sm rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
            />
            <select
              aria-label="Custom quote category"
              value={newQuoteCat}
              onChange={(e) => setNewQuoteCat(e.target.value as QuoteCategory)}
              className="px-3 py-2 text-xs rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)]"
            >
              <option value="no_mercy">No Mercy</option>
              <option value="rage">Rage</option>
              <option value="brutal">Brutal</option>
              <option value="revenge">Revenge</option>
              <option value="stoic">Stoic</option>
            </select>
            <Button type="submit" variant="primary" size="sm">
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </Button>
          </div>

          {settings.custom_quotes.length > 0 && (
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {settings.custom_quotes.map((q) => (
                <div
                  key={q.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs"
                >
                  <span>“{q.text}”</span>
                  <button
                    type="button"
                    aria-label={`Remove quote ${q.text}`}
                    onClick={() =>
                      onUpdateSettings({
                        custom_quotes: settings.custom_quotes.filter(
                          (x) => x.id !== q.id
                        ),
                      })
                    }
                    className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>
      </div>

      <div className="lg:col-span-5 rounded-2xl bg-[#111113] text-[#FAF9F7] border border-white/10 p-6 sm:p-8 flex flex-col justify-between gap-6">
        <div className="flex items-center justify-between">
          <span className="font-mono-num text-[11px] uppercase tracking-widest text-[#84A98C]">
            {CATEGORY_LABELS[previewQuote.category]}
          </span>
          <button
            type="button"
            onClick={() =>
              setPreviewQuote(
                getNextQuote(settings.quote_filter, settings.custom_quotes)
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Next</span>
          </button>
        </div>

        <blockquote className="font-display text-2xl sm:text-3xl font-bold leading-snug text-[#FAF9F7] my-auto">
          “{previewQuote.text}”
        </blockquote>

        <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs font-mono-num text-[#71717A]">
          <span>{previewQuote.author ? `— ${previewQuote.author}` : 'Original Pool'}</span>
          <span>Non-repeating cycle</span>
        </div>
      </div>
    </div>
  );
};
