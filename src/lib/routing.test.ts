import { describe, expect, it } from 'vitest';
import { detectVisitorPlatform, PLATFORM_DOWNLOADS } from './downloads';
import { hasAuthCallbackParams, resolveInitialWebView } from './routing';

describe('Web landing routing and platform isolation', () => {
  it('always boots Electron desktop and Android APK directly into the app', () => {
    expect(
      resolveInitialWebView({
        platform: 'electron',
        authenticated: false,
        pathname: '/',
      })
    ).toBe('app');

    expect(
      resolveInitialWebView({
        platform: 'capacitor',
        authenticated: false,
        pathname: '/download',
      })
    ).toBe('app');
  });

  it('bypasses landing page on web whenever Supabase OAuth callback params exist', () => {
    expect(hasAuthCallbackParams('?code=abc-123', '')).toBe(true);
    expect(hasAuthCallbackParams('', '#access_token=jwt_123&refresh_token=rt_1')).toBe(true);

    expect(
      resolveInitialWebView({
        platform: 'web',
        authenticated: false,
        pathname: '/',
        search: '?code=pkce-xyz',
      })
    ).toBe('app');

    expect(
      resolveInitialWebView({
        platform: 'web',
        authenticated: false,
        pathname: '/',
        hash: '#access_token=token&refresh_token=ref',
      })
    ).toBe('app');
  });

  it('shows the launch website on / for unauthenticated web visitors and routes /app directly to Sign In', () => {
    expect(
      resolveInitialWebView({
        platform: 'web',
        authenticated: false,
        pathname: '/',
      })
    ).toBe('landing');

    expect(
      resolveInitialWebView({
        platform: 'web',
        authenticated: false,
        pathname: '/app',
      })
    ).toBe('app');

    expect(
      resolveInitialWebView({
        platform: 'web',
        authenticated: true,
        pathname: '/',
      })
    ).toBe('app');

    expect(
      resolveInitialWebView({
        platform: 'web',
        authenticated: true,
        pathname: '/download',
      })
    ).toBe('landing');
  });
});

describe('Platform download links and UA detection', () => {
  it('provides non-empty Windows installer and direct APK download targets', () => {
    expect(PLATFORM_DOWNLOADS.windows.buttonText).toBe('Download for Windows');
    expect(PLATFORM_DOWNLOADS.windows.url).toMatch(/\.exe$/);
    expect(PLATFORM_DOWNLOADS.android.buttonText).toBe('Download APK');
    expect(PLATFORM_DOWNLOADS.android.url).toBe('/downloads/VANTAGE-v1.1.1.apk');
  });

  it('detects Windows and Android visitors cleanly', () => {
    expect(
      detectVisitorPlatform(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0'
      )
    ).toBe('windows');
    expect(
      detectVisitorPlatform(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile'
      )
    ).toBe('android');
    expect(
      detectVisitorPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15')
    ).toBe('other');
  });
});
