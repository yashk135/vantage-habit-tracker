import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'obsidian';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}) => {
  const sizeCls =
    size === 'sm'
      ? 'px-3 py-1.5 text-xs gap-1.5 rounded-lg'
      : size === 'lg'
      ? 'px-5 py-3 text-sm gap-2 rounded-xl'
      : 'px-4 py-2 text-sm gap-2 rounded-xl';

  const variantStyle: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[var(--text-ink)] text-[var(--bg-surface)] hover:opacity-90 border border-transparent',
    obsidian:
      'bg-[#111113] text-[#F4F4F5] hover:bg-[#1f1f24] border border-white/10',
    secondary:
      'bg-[var(--bg-surface)] text-[var(--text-ink)] border border-[var(--border-stone-strong)] hover:bg-[var(--bg-surface-hover)]',
    ghost:
      'bg-transparent text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-surface-hover)] border border-transparent',
    danger:
      'bg-[var(--danger-soft)] text-[var(--danger)] border border-[var(--danger)]/25 hover:bg-[var(--danger)] hover:text-white',
  };

  return (
    <button
      className={`inline-flex items-center justify-center font-medium transition-[transform,opacity,background-color,border-color,color] duration-150 ease-out active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${sizeCls} ${variantStyle[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
