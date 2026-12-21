import React, { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import type { Challenge, ChallengeVerdict, DayAnalysis, Profile } from '../../types';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { renderDisciplineShareCard } from '../../lib/shareCard';
import { getNextQuote } from '../../lib/quotes';
import { sanitizeFilename } from '../../lib/validation';

interface ShareCardModalProps {
  open: boolean;
  onClose: () => void;
  profile: Profile;
  challenge: Challenge;
  verdict: ChallengeVerdict;
  days: DayAnalysis[];
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  open,
  onClose,
  profile,
  challenge,
  verdict,
  days,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string>('');
  const [quoteText, setQuoteText] = useState<string>(
    () => getNextQuote('all').text
  );

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const url = renderDisciplineShareCard(canvasRef.current, {
      profile,
      challenge,
      verdict,
      days,
      quoteText,
    });
    setDataUrl(url);
  }, [open, profile, challenge, verdict, days, quoteText]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = `${sanitizeFilename(`vantage-${challenge.name}-day${verdict.elapsed_days}`, 'vantage-card')}.png`;
    link.href = dataUrl;
    link.click();
  };

  return (
    <Modal open={open} onClose={onClose} title="Instagram Discipline Proof Card" maxWidth="max-w-xl">
      <div className="space-y-4">
        <p className="text-xs text-[var(--text-muted)]">
          Generated at 1080×1350 (4:5 Instagram Story / Post ratio). Zero external servers — rendered locally on your device.
        </p>

        <canvas ref={canvasRef} className="hidden" />

        {dataUrl && (
          <div className="rounded-2xl overflow-hidden border border-[var(--border-stone)] bg-[#111113] flex justify-center">
            <img
              src={dataUrl}
              alt="Discipline Proof Card Preview"
              className="max-h-[440px] w-auto object-contain"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setQuoteText(getNextQuote('all').text)}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Rotate Quote</span>
          </Button>
          <Button variant="primary" size="md" onClick={handleDownload}>
            <Download className="w-4 h-4" />
            <span>Download PNG Card</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
};
