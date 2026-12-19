import React from 'react';

interface ProgressBarProps {
  value: number; // 0..100
  height?: number;
  color?: string;
  className?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  height = 6,
  color = 'var(--accent)',
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={`w-full rounded-full overflow-hidden bg-[var(--border-stone)] ${className}`}
      style={{ height }}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${clamped}%`, backgroundColor: color }}
      />
    </div>
  );
};
