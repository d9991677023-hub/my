import { useCallback, useEffect, useState } from 'react';
import type {
  DisplayMode,
  ServiceWorkerDiagnostics,
  StorageDiagnostics,
  UpdateCheckState,
} from '../../types/diagnostics';
import {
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

  const refreshServiceWorker = useCallback(async () => {
    const info = await getServiceWorkerStatus();
    setSwInfo(info);
  }, []);

  const refreshStorage = useCallback(async () => {
    const nextStorage = await requestAndReadStorage();
    setStorage(nextStorage);
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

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
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === 'function') {
          mediaQuery.removeEventListener('change', handleDisplayChange);
        } else if (typeof mediaQuery.removeListener === 'function') {
          mediaQuery.removeListener(handleDisplayChange);
        }
      }
    };
  }, []);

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
        const handleUpdateFound = () => {
          void refreshServiceWorker();
          const installing = registration.installing;
          if (!installing) {
            return;
          }
          const handleStateChange = () => {
            if (active) {
              void refreshServiceWorker();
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
        await refreshStorage();
        setUpdateCheck({
          checking: false,
          message: 'Service Worker не поддерживается в этом браузере.',
        });
        return;
      }

      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        await Promise.all([refreshServiceWorker(), refreshStorage()]);
        setUpdateCheck({
          checking: false,
          message:
            'Service Worker не зарегистрирован (в dev-режиме или без HTTPS).',
        });
        return;
      }

      await registration.update();
      await Promise.all([refreshServiceWorker(), refreshStorage()]);

      if (registration.installing || registration.waiting) {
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
      await Promise.all([refreshServiceWorker(), refreshStorage()]);
      setUpdateCheck({
        checking: false,
        message: 'Не удалось проверить обновление (нет сети или ошибка SW).',
      });
    }
  }, [refreshServiceWorker, refreshStorage]);

  return {
    displayMode,
    isOnline,
    swInfo,
    storage,
    updateCheck,
    checkForUpdates,
  };
}
