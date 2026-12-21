import { APP_VERSION } from './version';
import {
  getDesktopBridge,
  getPlatformKind,
  PUBLIC_WEB_ORIGIN,
  type AppPlatformKind,
} from './nativeAuth';
import { isSafeHttpUrl, isSafeRecordObject, sanitizeISODate, sanitizeText } from './validation';

const LAST_CHECKED_KEY = 'vantage_update_last_checked_v1';
const DISMISSED_VERSION_KEY = 'vantage_update_dismissed_version_v1';
const AUTO_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

export interface RemoteVersionManifest {
  version: string;
  releaseDate: string;
  notes: string;
  windowsUrl: string;
  androidUrl: string;
  webUrl: string;
}

export interface AvailableAppUpdate {
  version: string;
  notes: string;
  releaseDate: string;
  downloadUrl: string;
  platform: AppPlatformKind;
  isServiceWorkerRefresh?: boolean;
}

export function parseSemver(raw: string): [number, number, number] | null {
  if (typeof raw !== 'string') return null;
  const m = /^v?(\d{1,5})\.(\d{1,5})\.(\d{1,5})$/.exec(raw.trim());
  if (!m) return null;
  return [
    Number.parseInt(m[1], 10),
    Number.parseInt(m[2], 10),
    Number.parseInt(m[3], 10),
  ];
}

/** Return > 0 if `a > b`, < 0 if `a < b`, 0 if equal. Invalid versions return 0. */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

/** Enforce strict origin allowlist so updates can only open official VANTAGE downloads. */
export function isTrustedUpdateDownloadUrl(rawUrl: string): boolean {
  if (!isSafeHttpUrl(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname === 'vantage-habit-tracker.vercel.app') {
      return true;
    }
    if (
      parsed.hostname === 'github.com' &&
      parsed.pathname.startsWith('/yashk135/vantage-habit-tracker/releases')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function parseRemoteVersionManifest(
  raw: unknown
): RemoteVersionManifest | null {
  if (!isSafeRecordObject(raw)) return null;
  const rawVer = typeof raw.version === 'string' ? raw.version.trim().replace(/^v/, '') : '';
  if (!parseSemver(rawVer)) return null;

  const fallbackWindows = `https://github.com/yashk135/vantage-habit-tracker/releases/download/v${rawVer}/VANTAGE.Setup.${rawVer}.exe`;
  const fallbackAndroid = `${PUBLIC_WEB_ORIGIN}/downloads/VANTAGE-v${rawVer}.apk`;
  const fallbackWeb = `${PUBLIC_WEB_ORIGIN}/app`;

  const winCandidate = typeof raw.windowsUrl === 'string' ? raw.windowsUrl.trim() : '';
  const androidCandidate = typeof raw.androidUrl === 'string' ? raw.androidUrl.trim() : '';
  const webCandidate = typeof raw.webUrl === 'string' ? raw.webUrl.trim() : '';

  return {
    version: rawVer,
    releaseDate: sanitizeISODate(raw.releaseDate, ''),
    notes: sanitizeText(raw.notes, 240, 'New improvements and fixes are ready.'),
    windowsUrl: isTrustedUpdateDownloadUrl(winCandidate) ? winCandidate : fallbackWindows,
    androidUrl: isTrustedUpdateDownloadUrl(androidCandidate) ? androidCandidate : fallbackAndroid,
    webUrl: isTrustedUpdateDownloadUrl(webCandidate) ? webCandidate : fallbackWeb,
  };
}

export function getUpdateFeedUrl(platform = getPlatformKind()): string {
  if (platform === 'web' && typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    return '/version.json';
  }
  return `${PUBLIC_WEB_ORIGIN}/version.json`;
}

export function getDismissedUpdateVersion(): string | null {
  try {
    return localStorage.getItem(DISMISSED_VERSION_KEY);
  } catch {
    return null;
  }
}

export function dismissUpdateVersion(version: string): void {
  try {
    localStorage.setItem(DISMISSED_VERSION_KEY, version);
  } catch {
    // Ignore storage unavailability
  }
}

export function shouldAutoCheckUpdate(now = Date.now()): boolean {
  try {
    const raw = localStorage.getItem(LAST_CHECKED_KEY);
    if (!raw) return true;
    const prev = Number(raw);
    if (!Number.isFinite(prev)) return true;
    return now - prev >= AUTO_CHECK_INTERVAL_MS;
  } catch {
    return true;
  }
}

export async function checkForAppUpdate(options?: {
  force?: boolean;
  currentVersion?: string;
  platform?: AppPlatformKind;
  fetchImpl?: typeof fetch;
}): Promise<{
  status: 'update_available' | 'up_to_date' | 'skipped' | 'offline' | 'error';
  update?: AvailableAppUpdate;
  error?: string;
}> {
  const platform = options?.platform ?? getPlatformKind();
  const currentVersion = options?.currentVersion ?? APP_VERSION;

  if (!options?.force && !shouldAutoCheckUpdate()) {
    return { status: 'skipped' };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline' };
  }

  const fetchFn =
    options?.fetchImpl ??
    (typeof globalThis.fetch === 'function' ? globalThis.fetch : undefined);
  if (!fetchFn) {
    return { status: 'error', error: 'Network unavailable.' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetchFn(getUpdateFeedUrl(platform), {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      return { status: 'error', error: 'Could not reach update service.' };
    }
    const json = await res.json();
    const manifest = parseRemoteVersionManifest(json);
    if (!manifest) {
      return { status: 'error', error: 'Invalid update manifest.' };
    }

    try {
      localStorage.setItem(LAST_CHECKED_KEY, String(Date.now()));
    } catch {
      // Ignore quota failures
    }

    if (compareSemver(manifest.version, currentVersion) > 0) {
      const downloadUrl =
        platform === 'electron'
          ? manifest.windowsUrl
          : platform === 'capacitor'
            ? manifest.androidUrl
            : manifest.webUrl;

      return {
        status: 'update_available',
        update: {
          version: manifest.version,
          notes: manifest.notes,
          releaseDate: manifest.releaseDate,
          downloadUrl,
          platform,
        },
      };
    }

    return { status: 'up_to_date' };
  } catch (err) {
    return {
      status: 'error',
      error: err instanceof Error ? err.message : 'Update check failed.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function applyAppUpdate(update: AvailableAppUpdate): Promise<boolean> {
  if (update.platform === 'web' || update.isServiceWorkerRefresh) {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg?.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    } catch {
      // Proceed to clean reload
    }
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
    return true;
  }

  if (!isTrustedUpdateDownloadUrl(update.downloadUrl)) {
    return false;
  }

  if (update.platform === 'electron') {
    const bridge = getDesktopBridge();
    if (bridge) {
      await bridge.openExternal(update.downloadUrl);
      return true;
    }
  }

  if (update.platform === 'capacitor') {
    try {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url: update.downloadUrl });
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof window !== 'undefined') {
    window.open(update.downloadUrl, '_blank', 'noopener,noreferrer');
    return true;
  }
  return false;
}
