import { APP_VERSION } from './version';

export type VisitorPlatform = 'windows' | 'android' | 'other';

export interface PlatformDownloadSpec {
  id: 'windows' | 'android';
  label: string;
  buttonText: string;
  version: string;
  fileSize: string;
  requirement: string;
  filename: string;
  url: string;
  secondaryLabel?: string;
  secondaryUrl?: string;
  installNote: string;
}

export const GITHUB_REPO_URL = 'https://github.com/yashk135/vantage-habit-tracker';
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases`;
export const GITHUB_LATEST_RELEASE_URL = `${GITHUB_RELEASES_URL}/latest`;

const RELEASE_DOWNLOAD_BASE = `${GITHUB_RELEASES_URL}/download/v${APP_VERSION}`;

export const WINDOWS_INSTALLER_FILENAME = `VANTAGE.Setup.${APP_VERSION}.exe`;
export const WINDOWS_PORTABLE_FILENAME = `VANTAGE.${APP_VERSION}.exe`;
export const ANDROID_APK_FILENAME = `VANTAGE-v${APP_VERSION}.apk`;

export const PLATFORM_DOWNLOADS: Record<'windows' | 'android', PlatformDownloadSpec> = {
  windows: {
    id: 'windows',
    label: 'Windows Desktop',
    buttonText: 'Download for Windows',
    version: `v${APP_VERSION}`,
    fileSize: '128 MB',
    requirement: 'Windows 10 / 11 (64-bit)',
    filename: WINDOWS_INSTALLER_FILENAME,
    url: `${RELEASE_DOWNLOAD_BASE}/${WINDOWS_INSTALLER_FILENAME}`,
    secondaryLabel: `Portable .exe (112 MB)`,
    secondaryUrl: `${RELEASE_DOWNLOAD_BASE}/${WINDOWS_PORTABLE_FILENAME}`,
    installNote:
      'Self-signed installer: if Windows SmartScreen prompts, select More info then Run anyway.',
  },
  android: {
    id: 'android',
    label: 'Android APK',
    buttonText: 'Download APK',
    version: `v${APP_VERSION}`,
    fileSize: '1.33 MB',
    requirement: 'Android 8.0 or later',
    filename: ANDROID_APK_FILENAME,
    url: `/downloads/${ANDROID_APK_FILENAME}`,
    secondaryLabel: 'All GitHub Releases',
    secondaryUrl: GITHUB_RELEASES_URL,
    installNote:
      'Direct Android package: allow installing unknown apps from your browser when prompted.',
  },
};

export function detectVisitorPlatform(
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : ''
): VisitorPlatform {
  const ua = userAgent.toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('windows') || ua.includes('win64') || ua.includes('win32')) return 'windows';
  return 'other';
}
