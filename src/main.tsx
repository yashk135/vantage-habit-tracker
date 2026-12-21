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
    const hadController = Boolean(navigator.serviceWorker.controller);
    let controllerReloadNotified = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || controllerReloadNotified) return;
      controllerReloadNotified = true;
      window.dispatchEvent(new CustomEvent('vantage:sw-update'));
    });

    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        if (reg.waiting && hadController) {
          window.dispatchEvent(new CustomEvent('vantage:sw-update'));
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              window.dispatchEvent(new CustomEvent('vantage:sw-update'));
            }
          });
        });
      })
      .catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
