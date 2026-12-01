import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppSettings } from '../types';
import {
  LOCAL_LAST_SYNCED_AT_KEY,
  subscribeToCloudChanges,
  syncWorkspaceWithCloud,
  type SyncWorkspaceResult,
} from '../lib/sync';

export interface CloudSyncStatus {
  syncing: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  online: boolean;
  isCloudActive: boolean;
  triggerSync: (force?: boolean) => Promise<void>;
}

interface UseCloudSyncOptions {
  userId: string;
  mode: 'supabase' | 'local';
  authenticated: boolean;
  settings: AppSettings;
  authMeta?: {
    email?: string;
    displayName?: string;
    avatarUrl?: string;
  };
  onDataSynced: (result: SyncWorkspaceResult) => Promise<void> | void;
  onSettingsPulled: (nextSettings: AppSettings) => void;
}

export function useCloudSync({
  userId,
  mode,
  authenticated,
  settings,
  authMeta,
  onDataSynced,
  onSettingsPulled,
}: UseCloudSyncOptions): CloudSyncStatus {
  const isCloudActive =
    authenticated && mode === 'supabase' && userId !== 'local-challenger';

  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LOCAL_LAST_SYNCED_AT_KEY);
    } catch {
      return null;
    }
  });
  const [syncError, setSyncError] = useState<string | null>(null);
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const authMetaRef = useRef(authMeta);
  authMetaRef.current = authMeta;
  const onDataSyncedRef = useRef(onDataSynced);
  onDataSyncedRef.current = onDataSynced;
  const onSettingsPulledRef = useRef(onSettingsPulled);
  onSettingsPulledRef.current = onSettingsPulled;

  const inFlightRef = useRef(false);
  const queuedForceRef = useRef(false);
  const lastSyncRunRef = useRef(0);
  const lastPushStampRef = useRef(0);
  const initialSyncedUserRef = useRef<string | null>(null);

  const triggerSync = useCallback(
    async (force = false) => {
      if (!isCloudActive) return;
      if (inFlightRef.current) {
        if (force) queuedForceRef.current = true;
        return;
      }
      const now = Date.now();
      if (!force && now - lastSyncRunRef.current < 1500) return;

      inFlightRef.current = true;
      lastSyncRunRef.current = now;
      setSyncing(true);
      setSyncError(null);

      try {
        const result = await syncWorkspaceWithCloud(
          userId,
          settingsRef.current,
          authMetaRef.current
        );
        if (result) {
          if (result.pushedCount > 0) {
            lastPushStampRef.current = Date.now();
          }
          setLastSyncedAt(result.pulledAt);
          if (result.syncedSettings) {
            onSettingsPulledRef.current(result.syncedSettings);
          }
          await onDataSyncedRef.current(result);
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to sync with Supabase';
        setSyncError(msg);
      } finally {
        inFlightRef.current = false;
        setSyncing(false);
        if (queuedForceRef.current) {
          queuedForceRef.current = false;
          void triggerSync(true);
        }
      }
    },
    [isCloudActive, userId]
  );

  // Track browser online/offline state and auto-sync when reconnecting
  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      if (isCloudActive) {
        void triggerSync(true);
      }
    };
    const handleOffline = () => {
      setOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isCloudActive, triggerSync]);

  // Initial sync upon entering cloud session
  useEffect(() => {
    if (!isCloudActive) {
      initialSyncedUserRef.current = null;
      setLastSyncedAt(null);
      setSyncError(null);
      return;
    }
    if (initialSyncedUserRef.current !== userId) {
      initialSyncedUserRef.current = userId;
      void triggerSync(true);
    }
  }, [isCloudActive, userId, triggerSync]);

  // Auto-sync when window/tab regains focus (throttled to >= 15s)
  useEffect(() => {
    if (!isCloudActive) return;
    let lastFocusSync = Date.now();

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastFocusSync < 15000) return;
      lastFocusSync = now;
      void triggerSync(false);
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [isCloudActive, triggerSync]);

  // Realtime postgres_changes listener for instant multi-device sync
  useEffect(() => {
    if (!isCloudActive) return;
    return subscribeToCloudChanges(userId, () => {
      // Skip immediate echo from our own push
      if (Date.now() - lastPushStampRef.current < 1500) return;
      void triggerSync(true);
    });
  }, [isCloudActive, userId, triggerSync]);

  return {
    syncing,
    lastSyncedAt,
    syncError,
    online,
    isCloudActive,
    triggerSync,
  };
}
