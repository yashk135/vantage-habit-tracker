import { getPlatformKind, type AppPlatformKind } from './nativeAuth';

export type WebEntryView = 'landing' | 'app';

export interface RouteResolveInput {
  platform?: AppPlatformKind;
  authenticated: boolean;
  pathname?: string;
  search?: string;
  hash?: string;
}

export function hasAuthCallbackParams(search = '', hash = ''): boolean {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const h = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);

  return Boolean(
    q.get('code') ||
      q.get('error') ||
      q.get('error_description') ||
      h.get('access_token') ||
      h.get('refresh_token') ||
      h.get('error')
  );
}

export function normalizePathname(pathname = '/'): string {
  const cleaned = pathname.trim().toLowerCase().replace(/\/+$/, '');
  return cleaned || '/';
}

export function isExplicitWebAppPath(pathname = '/'): boolean {
  const p = normalizePathname(pathname);
  return p === '/app' || p === '/login' || p === '/workspace';
}

export function isExplicitLandingPath(pathname = '/'): boolean {
  const p = normalizePathname(pathname);
  return p === '/home' || p === '/download' || p === '/downloads' || p === '/site';
}

export function resolveInitialWebView(input: RouteResolveInput): WebEntryView {
  const platform = input.platform ?? getPlatformKind();
  if (platform !== 'web') {
    return 'app';
  }

  if (hasAuthCallbackParams(input.search, input.hash)) {
    return 'app';
  }

  if (isExplicitLandingPath(input.pathname)) {
    return 'landing';
  }

  if (input.authenticated || isExplicitWebAppPath(input.pathname)) {
    return 'app';
  }

  return 'landing';
}

export function syncBrowserPath(view: WebEntryView, options?: { replace?: boolean }): void {
  if (typeof window === 'undefined' || getPlatformKind() !== 'web') return;
  const current = normalizePathname(window.location.pathname);
  const target = view === 'landing' ? '/' : '/app';
  if (current === target) return;
  const method = options?.replace ? 'replaceState' : 'pushState';
  window.history[method](null, '', target);
}
