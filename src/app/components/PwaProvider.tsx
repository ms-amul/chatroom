'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PwaPlatform = 'ios' | 'android' | 'desktop';

interface PwaContextValue {
  canInstall: boolean;
  hasNativePrompt: boolean;
  isInstalled: boolean;
  isIos: boolean;
  platform: PwaPlatform;
  installing: boolean;
  iosHintOpen: boolean;
  setIosHintOpen: (open: boolean) => void;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'ios' | 'unavailable'>;
  clearOfflineData: () => Promise<boolean>;
}

const PwaContext = createContext<PwaContextValue>({
  canInstall: false,
  hasNativePrompt: false,
  isInstalled: false,
  isIos: false,
  platform: 'desktop',
  installing: false,
  iosHintOpen: false,
  setIosHintOpen: () => {},
  promptInstall: async () => 'unavailable',
  clearOfflineData: async () => false,
});

const PWA_INSTALLED_KEY = 'goszip-pwa-installed';

export function PwaProvider({ children }: { children: ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [platform, setPlatform] = useState<PwaPlatform>('desktop');
  const [installing, setInstalling] = useState(false);
  const [iosHintOpen, setIosHintOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standaloneMedia = window.matchMedia('(display-mode: standalone)');
    const checkInstalled = () => {
      const navStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      let storedInstalled = false;
      try {
        storedInstalled = localStorage.getItem(PWA_INSTALLED_KEY) === '1';
      } catch {
        storedInstalled = false;
      }
      setIsInstalled(Boolean(standaloneMedia.matches || navStandalone || storedInstalled));
    };

    const ua = window.navigator.userAgent || '';
    const iosDevice = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    const androidDevice = /Android/i.test(ua);
    const nextPlatform: PwaPlatform = iosDevice ? 'ios' : androidDevice ? 'android' : 'desktop';

    queueMicrotask(() => {
      checkInstalled();
      setIsIos(iosDevice);
      setPlatform(nextPlatform);
    });

    if ('caches' in window && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      void caches
        .keys()
        .then(keys =>
          Promise.all(
            keys
              .filter(key => key.startsWith('goszip-next-chunks-') || key.startsWith('goszip-pages-'))
              .map(key => caches.delete(key))
          )
        )
        .catch(() => {});
    }

    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then(registration => {
          void registration.update().catch(() => {});
        })
        .catch(() => {});
    }

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      try {
        localStorage.removeItem(PWA_INSTALLED_KEY);
      } catch {
        // Ignore storage restrictions.
      }
      const navStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!standaloneMedia.matches && !navStandalone) {
        setIsInstalled(false);
      }
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      try {
        localStorage.setItem(PWA_INSTALLED_KEY, '1');
      } catch {
        // Ignore storage restrictions.
      }
      setDeferredPrompt(null);
      setIsInstalled(true);
      setIosHintOpen(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    standaloneMedia.addEventListener('change', checkInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      standaloneMedia.removeEventListener('change', checkInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (isInstalled) return 'accepted';
    if (deferredPrompt) {
      setInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          try {
            localStorage.setItem(PWA_INSTALLED_KEY, '1');
          } catch {
            // Ignore storage restrictions.
          }
          setDeferredPrompt(null);
          setIsInstalled(true);
        }
        return choice.outcome;
      } catch {
        return 'unavailable';
      } finally {
        setInstalling(false);
      }
    }
    if (isIos) {
      setIosHintOpen(true);
      return 'ios';
    }
    return 'unavailable';
  }, [deferredPrompt, isInstalled, isIos]);

  const clearOfflineData = useCallback(async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter(key => key.startsWith('goszip-')).map(key => caches.delete(key)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(reg => reg.unregister()));
      }
      try {
        localStorage.removeItem(PWA_INSTALLED_KEY);
      } catch {
        // Ignore storage restrictions.
      }
      const standaloneMedia = window.matchMedia('(display-mode: standalone)');
      const navStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!standaloneMedia.matches && !navStandalone) {
        setIsInstalled(false);
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  const hasNativePrompt = Boolean(deferredPrompt);
  const canInstall = !isInstalled && (hasNativePrompt || isIos);

  const value = useMemo(
    () => ({
      canInstall,
      hasNativePrompt,
      isInstalled,
      isIos,
      platform,
      installing,
      iosHintOpen,
      setIosHintOpen,
      promptInstall,
      clearOfflineData,
    }),
    [
      canInstall,
      clearOfflineData,
      hasNativePrompt,
      installing,
      iosHintOpen,
      isInstalled,
      isIos,
      platform,
      promptInstall,
    ]
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

export function usePwa() {
  return useContext(PwaContext);
}
