import React from 'react';

interface DonutRingProps {
  value: number; // 0..100
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label?: string;
  sublabel?: string;
}

export const DonutRing: React.FC<DonutRingProps> = ({
  value,
  size = 96,
  strokeWidth = 7,
  color = 'var(--accent)',
  trackColor = 'var(--border-stone)',
  label,
  sublabel,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div
      className="relative inline-flex items-center justify-center select-none"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono-num font-semibold text-[var(--text-ink)]" style={{ fontSize: Math.max(11, Math.round(size * 0.2)) }}>
          {label ?? `${clamped}%`}
        </span>
        {sublabel && (
          <span className="text-[10px] text-[var(--text-muted)] leading-none mt-0.5">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
};
