import React from 'react';

export const WindowsEmblem: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
  >
    <path d="M3 4.5L11.2 3.3V11.3H3V4.5ZM12.3 3.1L21 1.8V11.3H12.3V3.1ZM3 12.4H11.2V20.5L3 19.3V12.4ZM12.3 12.4H21V21.9L12.3 20.6V12.4Z" />
  </svg>
);

export const AndroidEmblem: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
  >
    <path d="M7.6 5.2L6.2 2.9C6.1 2.7 6.1 2.4 6.4 2.2C6.6 2.1 6.9 2.2 7.1 2.4L8.5 4.7C9.6 4.2 10.8 4 12 4C13.2 4 14.4 4.2 15.5 4.7L16.9 2.4C17.1 2.2 17.4 2.1 17.6 2.2C17.9 2.4 17.9 2.7 17.8 2.9L16.4 5.2C18.5 6.3 19.9 8.4 20 11H4C4.1 8.4 5.5 6.3 7.6 5.2ZM9.2 8.7C9.7 8.7 10.1 8.3 10.1 7.8C10.1 7.3 9.7 6.9 9.2 6.9C8.7 6.9 8.3 7.3 8.3 7.8C8.3 8.3 8.7 8.7 9.2 8.7ZM14.8 8.7C15.3 8.7 15.7 8.3 15.7 7.8C15.7 7.3 15.3 6.9 14.8 6.9C14.3 6.9 13.9 7.3 13.9 7.8C13.9 8.3 14.3 8.7 14.8 8.7ZM4 12.2H20V18.2C20 19.2 19.2 20 18.2 20H5.8C4.8 20 4 19.2 4 18.2V12.2Z" />
  </svg>
);
