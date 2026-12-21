import { useCallback, useEffect, useState } from 'react';
import { getPlatformKind } from '../lib/nativeAuth';
import {
  applyAppUpdate,
  checkForAppUpdate,
  dismissUpdateVersion,
  getDismissedUpdateVersion,
  type AvailableAppUpdate,
} from '../lib/updater';
import { APP_VERSION } from '../lib/version';

export function useAppUpdate(enabled = true) {
  const [availableUpdate, setAvailableUpdate] = useState<AvailableAppUpdate | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkFeedback, setCheckFeedback] = useState<string | null>(null);

  const runCheck = useCallback(async (force = false) => {
    setChecking(true);
    if (force) setCheckFeedback(null);
    try {
      const res = await checkForAppUpdate({ force });
      if (res.status === 'update_available' && res.update) {
        const dismissed = !force && getDismissedUpdateVersion() === res.update.version;
        if (!dismissed) {
          setAvailableUpdate(res.update);
        }
        if (force) {
          setCheckFeedback(`Version v${res.update.version} is ready!`);
        }
      } else if (force) {
        if (res.status === 'up_to_date') {
          setCheckFeedback(`You are on the latest version (v${APP_VERSION}).`);
        } else if (res.status === 'offline') {
          setCheckFeedback('Connect to the internet to check for updates.');
        } else if (res.status === 'error') {
          setCheckFeedback(res.error ?? 'Unable to check for updates right now.');
        }
      }
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const onSwUpdate = () => {
      if (getPlatformKind() !== 'web') return;
      setAvailableUpdate((prev) =>
        prev ?? {
          version: 'latest',
          notes: 'A newer version of VANTAGE is ready.',
          releaseDate: '',
          downloadUrl: '/app',
          platform: 'web',
          isServiceWorkerRefresh: true,
        }
      );
    };
    window.addEventListener('vantage:sw-update', onSwUpdate);

    // Defer startup check cleanly so first paint stays 60fps
    const timer = window.setTimeout(() => {
      void runCheck(false);
    }, 2200);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void runCheck(false);
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.removeEventListener('vantage:sw-update', onSwUpdate);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearTimeout(timer);
    };
  }, [enabled, runCheck]);

  const dismissUpdate = useCallback(() => {
    if (availableUpdate && availableUpdate.version !== 'latest') {
      dismissUpdateVersion(availableUpdate.version);
    }
    setAvailableUpdate(null);
  }, [availableUpdate]);

  const installUpdate = useCallback(async () => {
    if (!availableUpdate) return;
    await applyAppUpdate(availableUpdate);
  }, [availableUpdate]);

  return {
    availableUpdate,
    checking,
    checkFeedback,
    checkNow: () => runCheck(true),
    dismissUpdate,
    installUpdate,
  };
}
