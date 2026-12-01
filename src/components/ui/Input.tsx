import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  hint,
  className = '',
  id,
  ...rest
}) => {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="text-xs font-medium tracking-wide text-[var(--text-muted)] uppercase"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--bg-surface)] text-[var(--text-ink)] border border-[var(--border-stone-strong)] focus:outline-none focus:border-[var(--accent)] transition-colors placeholder:text-[var(--text-subtle)] ${className}`}
        {...rest}
      />
      {hint && <p className="text-[11px] text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
};
