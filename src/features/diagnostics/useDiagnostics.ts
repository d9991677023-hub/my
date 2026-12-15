import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  DisplayMode,
  ServiceWorkerDiagnostics,
  StorageDiagnostics,
  UpdateCheckState,
} from '../../types/diagnostics';
import {
  checkNetworkReachability,
  detectDisplayMode,
  getServiceWorkerStatus,
  requestAndReadStorage,
} from '../../utils/diagnostics';

export function useDiagnostics() {
  const [displayMode, setDisplayMode] = useState<DisplayMode>(() => detectDisplayMode());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [swInfo, setSwInfo] = useState<ServiceWorkerDiagnostics>({
    status: 'inactive',
    detail: 'Проверка Service Worker…',
  });
  const [storage, setStorage] = useState<StorageDiagnostics>({
    persistence: 'checking',
    usageBytes: null,
    quotaBytes: null,
    availableBytes: null,
  });
  const [updateCheck, setUpdateCheck] = useState<UpdateCheckState>({
    checking: false,
    message: null,
  });
  const [updateAvailable, setUpdateAvailable] = useState(false);

  const connectivitySeqRef = useRef(0);
  const mountedRef = useRef(true);
  const hadControllerOnStartRef = useRef(
    typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker.controller),
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const verifyConnectivity = useCallback(async () => {
    const seq = ++connectivitySeqRef.current;
    const reachable = await checkNetworkReachability(2000);
    if (mountedRef.current && seq === connectivitySeqRef.current) {
      setIsOnline(reachable);
    }
    return reachable;
  }, []);

  const refreshServiceWorker = useCallback(async () => {
    const info = await getServiceWorkerStatus();
    if (mountedRef.current) {
      setSwInfo(info);
    }
  }, []);

  const refreshStorage = useCallback(async () => {
    const nextStorage = await requestAndReadStorage();
    if (mountedRef.current) {
      setStorage(nextStorage);
    }
  }, []);

  useEffect(() => {
    void verifyConnectivity();

    const handleOnline = () => {
      void verifyConnectivity();
    };
    const handleOffline = () => {
      connectivitySeqRef.current += 1;
      setIsOnline(false);
    };
    const handleFocus = () => {
      void verifyConnectivity();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void verifyConnectivity();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const handleDisplayChange = () => setDisplayMode(detectDisplayMode());

    if (mediaQuery) {
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleDisplayChange);
      } else if (typeof mediaQuery.addListener === 'function') {
        mediaQuery.addListener(handleDisplayChange);
      }
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === 'function') {
          mediaQuery.removeEventListener('change', handleDisplayChange);
        } else if (typeof mediaQuery.removeListener === 'function') {
          mediaQuery.removeListener(handleDisplayChange);
        }
      }
    };
  }, [verifyConnectivity]);

  useEffect(() => {
    let active = true;

    void requestAndReadStorage().then((result) => {
      if (active) {
        setStorage(result);
      }
    });

    void getServiceWorkerStatus().then((result) => {
      if (active) {
        setSwInfo(result);
      }
    });

    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return () => {
        active = false;
      };
    }

    const handleControllerChange = () => {
      if (active) {
        void refreshServiceWorker();
        if (hadControllerOnStartRef.current) {
          setUpdateAvailable(true);
        }
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    let cleanupRegistration: (() => void) | undefined;
    void navigator.serviceWorker
      .getRegistration()
      .then((registration) => {
        if (!active || !registration) {
          return;
        }
        if (registration.waiting) {
          setUpdateAvailable(true);
        }
        const handleUpdateFound = () => {
          void refreshServiceWorker();
          const installing = registration.installing;
          if (!installing) {
            return;
          }
          const handleStateChange = () => {
            if (!active) {
              return;
            }
            void refreshServiceWorker();
            if (
              installing.state === 'installed' &&
              hadControllerOnStartRef.current
            ) {
              setUpdateAvailable(true);
            }
          };
          installing.addEventListener('statechange', handleStateChange);
        };
        registration.addEventListener('updatefound', handleUpdateFound);
        cleanupRegistration = () => {
          registration.removeEventListener('updatefound', handleUpdateFound);
        };
      })
      .catch(() => undefined);

    return () => {
      active = false;
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      cleanupRegistration?.();
    };
  }, [refreshServiceWorker]);

  const checkForUpdates = useCallback(async () => {
    setUpdateCheck({ checking: true, message: null });

    try {
      if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
        await Promise.all([refreshStorage(), verifyConnectivity()]);
        setUpdateCheck({
          checking: false,
          message: 'Service Worker не поддерживается в этом браузере.',
        });
        return;
      }

      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        await Promise.all([
          refreshServiceWorker(),
          refreshStorage(),
          verifyConnectivity(),
        ]);
        setUpdateCheck({
          checking: false,
          message:
            'Service Worker не зарегистрирован (в dev-режиме или без HTTPS).',
        });
        return;
      }

      await registration.update();
      await Promise.all([
        refreshServiceWorker(),
        refreshStorage(),
        verifyConnectivity(),
      ]);

      if (registration.installing || registration.waiting) {
        if (registration.waiting) {
          setUpdateAvailable(true);
        }
        setUpdateCheck({
          checking: false,
          message: 'Найдено обновление — выполняется установка…',
        });
      } else {
        setUpdateCheck({
          checking: false,
          message: 'Установлена актуальная версия.',
        });
      }
    } catch {
      await Promise.all([
        refreshServiceWorker(),
        refreshStorage(),
        verifyConnectivity(),
      ]);
      setUpdateCheck({
        checking: false,
        message: 'Не удалось проверить обновление (нет сети или ошибка SW).',
      });
    }
  }, [refreshServiceWorker, refreshStorage, verifyConnectivity]);

  const applyUpdate = useCallback(async () => {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration?.waiting) {
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      } catch {
        // Reload even if registration check fails
      }
    }
    window.location.reload();
  }, []);

  const dismissUpdateBanner = useCallback(() => {
    setUpdateAvailable(false);
  }, []);

  return {
    displayMode,
    isOnline,
    swInfo,
    storage,
    updateCheck,
    updateAvailable,
    checkForUpdates,
    applyUpdate,
    dismissUpdateBanner,
    verifyConnectivity,
    refreshStorage,
  };
}

export type DiagnosticsState = ReturnType<typeof useDiagnostics>;
