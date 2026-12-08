import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import './index.css';
import App from './App';

// Register Offline-First PWA Service Worker only in standard Web browsers
const isStandardWeb =
  window.location.protocol.startsWith('http') &&
  !window.vantageDesktop &&
  !Capacitor.isNativePlatform();

if ('serviceWorker' in navigator && import.meta.env.PROD && isStandardWeb) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
