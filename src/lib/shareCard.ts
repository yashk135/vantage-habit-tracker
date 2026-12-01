import type { Challenge, ChallengeVerdict, DayAnalysis, Profile } from '../types';

/**
 * Generates an Instagram-ready 1080x1350 (4:5 portrait) minimalist
 * Matte Obsidian discipline proof card rendered purely via HTML5 Canvas.
 */
export function renderDisciplineShareCard(
  canvas: HTMLCanvasElement,
  params: {
    profile: Profile;
    challenge: Challenge;
    verdict: ChallengeVerdict;
    days: DayAnalysis[];
    quoteText: string;
  }
): string {
  const { profile, challenge, verdict, days, quoteText } = params;
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Matte Obsidian Background
  ctx.fillStyle = '#111113';
  ctx.fillRect(0, 0, W, H);

  // Subtle top ambient gradient
  const grad = ctx.createRadialGradient(540, 180, 40, 540, 260, 620);
  grad.addColorStop(0, 'rgba(132, 169, 140, 0.12)');
  grad.addColorStop(1, 'rgba(17, 17, 19, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Inner Hairline Frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  // 2. Top Brand & Handle Header
  ctx.fillStyle = '#84A98C';
  ctx.font = '600 21px Inter, -apple-system, sans-serif';
  ctx.fillText('VANTAGE  ·  PROOF OF EXECUTION', 96, 118);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 21px Inter, -apple-system, sans-serif';
  const handle = `@${profile.handle || 'challenger'}`;
  const handleWidth = ctx.measureText(handle).width;
  ctx.fillText(handle, W - 96 - handleWidth, 118);

  // Hairline rule
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(96, 148);
  ctx.lineTo(W - 96, 148);
  ctx.stroke();

  // 3. Challenge Title & Day Counter
  ctx.fillStyle = '#F4F4F5';
  ctx.font = '600 54px Inter, -apple-system, sans-serif';
  const titleLines = wrapText(ctx, challenge.name, W - 192);
  let y = 232;
  for (const line of titleLines.slice(0, 2)) {
    ctx.fillText(line, 96, y);
    y += 70;
  }

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 23px Inter, -apple-system, sans-serif';
  ctx.fillText(
    `Day ${verdict.elapsed_days} of ${challenge.total_days}   ·   Grade ${verdict.grade}`,
    96,
    y + 12
  );

  // 4. Primary KPI Metrics Grid (3 clean blocks)
  const cardY = y + 64;
  const boxW = (W - 192 - 36) / 3;
  const metrics = [
    { label: 'COMPLETION', value: `${verdict.overall_pct}%`, accent: '#84A98C' },
    { label: 'WIN / LOSS', value: `${verdict.wins}W – ${verdict.losses}L`, accent: '#F4F4F5' },
    { label: 'BEST STREAK', value: `${verdict.longest_streak}d`, accent: '#F4F4F5' },
  ];

  metrics.forEach((m, idx) => {
    const x = 96 + idx * (boxW + 18);
    ctx.fillStyle = '#18181B';
    roundRect(ctx, x, cardY, boxW, 148, 16);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#71717A';
    ctx.font = '600 17px Inter, -apple-system, sans-serif';
    ctx.fillText(m.label, x + 28, cardY + 46);

    ctx.fillStyle = m.accent;
    ctx.font = '600 44px Inter, -apple-system, sans-serif';
    ctx.fillText(m.value, x + 28, cardY + 108);
  });

  // 5. Mini Heatmap Proof Grid
  const hmY = cardY + 196;
  ctx.fillStyle = '#71717A';
  ctx.font = '600 17px Inter, -apple-system, sans-serif';
  ctx.fillText('EXECUTION HEATMAP', 96, hmY);

  const cols = Math.min(20, Math.max(10, Math.ceil(days.length / 5)));
  const tileGap = 10;
  const tileSize = Math.floor((W - 192 - (cols - 1) * tileGap) / cols);
  const startGridY = hmY + 26;

  days.slice(0, cols * 6).forEach((d, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const tx = 96 + col * (tileSize + tileGap);
    const ty = startGridY + row * (tileSize + tileGap);

    if (d.is_future) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    } else if (d.status === 'won') {
      ctx.fillStyle = '#84A98C';
    } else if (d.status === 'partial') {
      ctx.fillStyle = 'rgba(132, 169, 140, 0.42)';
    } else if (d.status === 'rest') {
      ctx.fillStyle = 'rgba(161, 161, 170, 0.2)';
    } else {
      ctx.fillStyle = 'rgba(180, 83, 74, 0.48)';
    }

    roundRect(ctx, tx, ty, tileSize, tileSize, 6);
    ctx.fill();
  });

  // 6. Quote / Oath Footer
  const footerY = 1090;
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(96, footerY - 36);
  ctx.lineTo(W - 96, footerY - 36);
  ctx.stroke();

  ctx.fillStyle = '#E4E4E7';
  ctx.font = '500 30px Inter, -apple-system, sans-serif';
  const quoteLines = wrapText(ctx, `“${quoteText}”`, W - 192);
  let qy = footerY + 12;
  for (const line of quoteLines.slice(0, 3)) {
    ctx.fillText(line, 96, qy);
    qy += 44;
  }

  ctx.fillStyle = '#71717A';
  ctx.font = '500 18px Inter, -apple-system, sans-serif';
  ctx.fillText('VANTAGE', 96, H - 88);

  return canvas.toDataURL('image/png');
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
