import type {
  DisplayMode,
  PersistenceStatus,
  ServiceWorkerDiagnostics,
  StorageDiagnostics,
} from '../types/diagnostics';

interface IOSNavigator extends Navigator {
  standalone?: boolean;
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) {
    return '—';
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} Б`;
  }
  const units = ['КБ', 'МБ', 'ГБ', 'ТБ'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const decimals = value >= 100 ? 0 : 1;
  return `${value.toFixed(decimals)} ${units[unitIndex]}`;
}

export function detectDisplayMode(): DisplayMode {
  if (typeof window === 'undefined') {
    return 'browser';
  }
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = (navigator as IOSNavigator).standalone === true;
  return mediaStandalone || iosStandalone ? 'standalone' : 'browser';
}

export async function getServiceWorkerStatus(): Promise<ServiceWorkerDiagnostics> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return {
      status: 'unsupported',
      detail: 'API Service Worker недоступен в этом окружении',
    };
  }

  try {
    const hasController = Boolean(navigator.serviceWorker.controller);
    const registration = await navigator.serviceWorker.getRegistration();

    if (hasController || registration?.active) {
      return {
        status: 'active',
        detail: hasController
          ? 'Страница управляется активным Service Worker'
          : 'Service Worker зарегистрирован (обновите страницу для перехвата)',
      };
    }

    if (registration?.installing || registration?.waiting) {
      return {
        status: 'inactive',
        detail: 'Service Worker устанавливается или ожидает активации',
      };
    }

    return {
      status: 'inactive',
      detail: 'Service Worker ещё не зарегистрирован',
    };
  } catch {
    return {
      status: 'inactive',
      detail: 'Не удалось получить статус Service Worker',
    };
  }
}

export async function checkNetworkReachability(
  timeoutMs = 2000,
): Promise<boolean> {
  if (typeof fetch !== 'function') {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  }

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch('./manifest.webmanifest', {
      method: 'HEAD',
      cache: 'no-store',
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

export async function requestAndReadStorage(): Promise<StorageDiagnostics> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return {
      persistence: 'unsupported',
      usageBytes: null,
      quotaBytes: null,
      availableBytes: null,
    };
  }

  let persistence: PersistenceStatus = 'not-persisted';

  try {
    if (typeof navigator.storage.persist === 'function') {
      const granted = await navigator.storage.persist();
      persistence = granted ? 'persisted' : 'not-persisted';
    } else if (typeof navigator.storage.persisted === 'function') {
      const alreadyPersisted = await navigator.storage.persisted();
      persistence = alreadyPersisted ? 'persisted' : 'not-persisted';
    } else {
      persistence = 'unsupported';
    }
  } catch {
    try {
      if (typeof navigator.storage.persisted === 'function') {
        const alreadyPersisted = await navigator.storage.persisted();
        persistence = alreadyPersisted ? 'persisted' : 'not-persisted';
      }
    } catch {
      persistence = 'not-persisted';
    }
  }

  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let availableBytes: number | null = null;

  try {
    if (typeof navigator.storage.estimate === 'function') {
      const estimate = await navigator.storage.estimate();
      if (typeof estimate.usage === 'number') {
        usageBytes = estimate.usage;
      }
      if (typeof estimate.quota === 'number') {
        quotaBytes = estimate.quota;
      }
      if (quotaBytes !== null) {
        availableBytes = Math.max(0, quotaBytes - (usageBytes ?? 0));
      }
    }
  } catch {
    // Keep null metrics if StorageManager.estimate throws in restricted contexts
  }

  return {
    persistence,
    usageBytes,
    quotaBytes,
    availableBytes,
  };
}
