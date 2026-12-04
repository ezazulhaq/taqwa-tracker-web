import { ErrorHandler, Injectable, inject } from '@angular/core';
import { NavigationError, RedirectCommand, Router } from '@angular/router';
import { ToastService } from '../shared/toast/toast.service';

const CHUNK_RELOAD_STORAGE_KEY = 'taqwa_chunk_reload_ts';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';

  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading chunk [\w-]+ failed/i.test(
    message
  );
}

function isViewTransitionAbortError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';
  return /Transition was (aborted|skipped)|Document hidden/i.test(message);
}

export function recoverFromChunkError(targetUrl?: string): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }

  const now = Date.now();
  try {
    const lastReloadRaw = sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY);
    const lastReload = lastReloadRaw ? Number(lastReloadRaw) : 0;
    if (Number.isFinite(lastReload) && now - lastReload < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
  } catch {
    // Ignore storage access errors in restricted contexts
  }

  if (targetUrl && targetUrl.startsWith('/') && !targetUrl.startsWith('//')) {
    window.location.assign(targetUrl);
  } else {
    window.location.reload();
  }
  return true;
}

export function handleRouterNavigationError(
  navigationError: NavigationError
): RedirectCommand | void {
  if (!isChunkLoadError(navigationError.error)) {
    return;
  }

  const router = inject(Router);
  const toastService = inject(ToastService);

  const recovered = recoverFromChunkError(navigationError.url);
  if (!recovered) {
    toastService.show(
      'Unable to load this page. Please refresh or check your connection.',
      'error'
    );
  }

  const fallbackUrl = router.url && router.url !== navigationError.url ? router.url : '/home';
  return new RedirectCommand(router.parseUrl(fallbackUrl), {
    skipLocationChange: true,
  });
}

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly toastService = inject(ToastService);

  handleError(error: unknown): void {
    const unwrapped =
      error && typeof error === 'object' && 'rejection' in error
        ? (error as { rejection: unknown }).rejection
        : error;

    if (isViewTransitionAbortError(unwrapped)) {
      return;
    }

    if (isChunkLoadError(unwrapped)) {
      const recovered = recoverFromChunkError();
      if (!recovered) {
        this.toastService.show(
          'A new app version is available. Please refresh the page.',
          'error'
        );
      }
      return;
    }

    console.error('ERROR', error);
  }
}
