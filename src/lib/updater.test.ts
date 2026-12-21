import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkForAppUpdate,
  compareSemver,
  dismissUpdateVersion,
  getDismissedUpdateVersion,
  isTrustedUpdateDownloadUrl,
  parseRemoteVersionManifest,
  parseSemver,
} from './updater';

describe('Semver parsing & comparison', () => {
  it('parses valid semver strings and rejects malformed versions', () => {
    expect(parseSemver('1.1.1')).toEqual([1, 1, 1]);
    expect(parseSemver('v2.10.3')).toEqual([2, 10, 3]);
    expect(parseSemver('1.2')).toBeNull();
    expect(parseSemver('1.2.3-beta')).toBeNull();
    expect(parseSemver('evil/1.2.3')).toBeNull();

    expect(compareSemver('1.2.0', '1.1.1')).toBeGreaterThan(0);
    expect(compareSemver('2.0.0', '1.9.9')).toBeGreaterThan(0);
    expect(compareSemver('1.1.1', '1.1.1')).toBe(0);
    expect(compareSemver('1.1.0', '1.1.1')).toBeLessThan(0);
  });
});

describe('Update manifest security & download URL allowlist', () => {
  it('accepts only HTTPS official Vercel and GitHub release URLs', () => {
    expect(
      isTrustedUpdateDownloadUrl(
        'https://github.com/yashk135/vantage-habit-tracker/releases/download/v1.2.0/VANTAGE.Setup.1.2.0.exe'
      )
    ).toBe(true);
    expect(
      isTrustedUpdateDownloadUrl(
        'https://vantage-habit-tracker.vercel.app/downloads/VANTAGE-v1.2.0.apk'
      )
    ).toBe(true);

    expect(isTrustedUpdateDownloadUrl('https://evil.com/malware.exe')).toBe(false);
    expect(
      isTrustedUpdateDownloadUrl(
        'http://github.com/yashk135/vantage-habit-tracker/releases/latest'
      )
    ).toBe(false);
    expect(isTrustedUpdateDownloadUrl('javascript:alert(1)')).toBe(false);
  });

  it('rejects prototype-pollution manifests and falls back from untrusted download URLs', () => {
    expect(parseRemoteVersionManifest(JSON.parse('{"__proto__":{},"version":"1.2.0"}'))).toBeNull();

    const parsed = parseRemoteVersionManifest({
      version: '1.2.0',
      releaseDate: '2026-12-25',
      notes: 'Added\x00 widgets & reminders.',
      windowsUrl: 'https://attacker.com/evil.exe',
      androidUrl: 'http://attacker.com/evil.apk',
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.version).toBe('1.2.0');
    expect(parsed?.notes).toBe('Added widgets & reminders.');
    expect(parsed?.windowsUrl).toBe(
      'https://github.com/yashk135/vantage-habit-tracker/releases/download/v1.2.0/VANTAGE.Setup.1.2.0.exe'
    );
    expect(parsed?.androidUrl).toBe(
      'https://vantage-habit-tracker.vercel.app/downloads/VANTAGE-v1.2.0.apk'
    );
  });
});

describe('checkForAppUpdate across Web, Electron, and Android', () => {
  const store = new Map<string, string>();
  const prevStorage = globalThis.localStorage;

  beforeEach(() => {
    store.clear();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    });
  });

  afterEach(() => {
    if (prevStorage) {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }
    vi.restoreAllMocks();
  });

  it('detects newer version for Electron and Android and returns platform URL', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          version: '1.2.0',
          releaseDate: '2026-12-25',
          notes: 'New update ready.',
          windowsUrl:
            'https://github.com/yashk135/vantage-habit-tracker/releases/download/v1.2.0/VANTAGE.Setup.1.2.0.exe',
          androidUrl: 'https://vantage-habit-tracker.vercel.app/downloads/VANTAGE-v1.2.0.apk',
        }),
        { status: 200 }
      )
    ) as unknown as typeof fetch;

    const winRes = await checkForAppUpdate({
      force: true,
      currentVersion: '1.1.1',
      platform: 'electron',
      fetchImpl: mockFetch,
    });
    expect(winRes.status).toBe('update_available');
    expect(winRes.update?.downloadUrl).toContain('VANTAGE.Setup.1.2.0.exe');

    const androidRes = await checkForAppUpdate({
      force: true,
      currentVersion: '1.1.1',
      platform: 'capacitor',
      fetchImpl: mockFetch,
    });
    expect(androidRes.status).toBe('update_available');
    expect(androidRes.update?.downloadUrl).toContain('VANTAGE-v1.2.0.apk');

    const sameRes = await checkForAppUpdate({
      force: true,
      currentVersion: '1.2.0',
      platform: 'electron',
      fetchImpl: mockFetch,
    });
    expect(sameRes.status).toBe('up_to_date');

    dismissUpdateVersion('1.2.0');
    expect(getDismissedUpdateVersion()).toBe('1.2.0');
  });
});
