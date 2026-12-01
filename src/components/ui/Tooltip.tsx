import React from 'react';

interface TooltipProps {
  text: string;
  children: React.ReactNode;
}

export const Tooltip: React.FC<TooltipProps> = ({ text, children }) => {
  return (
    <span className="relative group inline-flex items-center">
      {children}
      <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap bg-[#111113] text-[#F4F4F5] border border-white/10 shadow-lg z-40">
        {text}
      </span>
    </span>
  );
};
