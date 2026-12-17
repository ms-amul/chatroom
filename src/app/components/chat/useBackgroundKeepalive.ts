'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import type { SharedYouTube } from './types';

interface UseBackgroundKeepaliveOptions {
  user: ChatroomUser | null;
  token: string | null;
  youtubePlayer: SharedYouTube | null;
  onSyncPermission: (permission: 'default' | 'granted' | 'denied' | 'unsupported') => void;
}

export interface NotificationNavData {
  url?: string;
  chatId?: string;
  roomId?: string;
}

function safeLocalIconUrl(iconUrl?: string | null): string {
  if (!iconUrl) return '/icons/icon-192x192.png';
  if (iconUrl.startsWith('/pfp/') || iconUrl.startsWith('/icons/') || iconUrl.startsWith('/roles/')) {
    return iconUrl;
  }
  return '/icons/icon-192x192.png';
}

export function useBackgroundKeepalive({
  user,
  token,
  youtubePlayer,
  onSyncPermission,
}: UseBackgroundKeepaliveOptions) {
  const notificationAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastSoundAtRef = useRef(0);

  const playNotificationSound = useCallback(
    (
      senderName?: string,
      messagePreview?: string,
      tag?: string,
      soundEnabled = true,
      navData?: NotificationNavData,
      iconUrl?: string | null
    ) => {
      const now = Date.now();
      if (soundEnabled && now - lastSoundAtRef.current >= 450) {
        lastSoundAtRef.current = now;
        try {
          if (!notificationAudioRef.current) {
            const audio = new Audio('/notification.mp3');
            audio.volume = 0.72;
            notificationAudioRef.current = audio;
          }
          if (audioCtxRef.current?.state === 'suspended') {
            void audioCtxRef.current.resume().catch(() => {});
          }
          notificationAudioRef.current.currentTime = 0;
          void notificationAudioRef.current.play().catch(() => {
            const Ctx =
              window.AudioContext ||
              (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!audioCtxRef.current && Ctx) {
              audioCtxRef.current = new Ctx();
            }
            const ctx = audioCtxRef.current;
            if (!ctx) return;
            try {
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(880, ctx.currentTime);
              osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.09);
              gain.gain.setValueAtTime(0.08, ctx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.36);
            } catch {
              // Ignore audio synth errors.
            }
          });
        } catch {
          // Ignore audio playback errors when blocked before user interaction.
        }
      }

      const shouldShowDeviceNotif =
        Boolean(senderName) &&
        typeof document !== 'undefined' &&
        (document.hidden || !document.hasFocus()) &&
        'Notification' in window &&
        Notification.permission === 'granted';
      if (shouldShowDeviceNotif && senderName) {
        const title = senderName.includes('· GosZip') ? senderName : `${senderName} · GosZip`;
        const targetUrl =
          navData?.url ||
          (navData?.chatId
            ? `/chat?chat=${encodeURIComponent(navData.chatId)}`
            : navData?.roomId
              ? `/chat?room=${encodeURIComponent(navData.roomId)}`
              : '/chat');
        const resolvedTag = tag || `msg-${senderName}`;
        const options: NotificationOptions & { renotify?: boolean; timestamp?: number; vibrate?: number[] } = {
          body: messagePreview || 'New message',
          icon: safeLocalIconUrl(iconUrl),
          badge: '/icons/badge-96x96.png',
          tag: resolvedTag,
          renotify: true,
          timestamp: now,
          vibrate: [120, 60, 120],
          data: {
            url: targetUrl,
            chatId: navData?.chatId,
            roomId: navData?.roomId,
            tag: resolvedTag,
          },
        };
        const showFallback = () => {
          try {
            const notice = new Notification(title, options);
            notice.onclick = () => {
              window.focus();
              notice.close();
            };
          } catch {
            // Ignore where direct Notification constructor is disallowed (e.g. Android Chrome).
          }
        };
        try {
          if ('serviceWorker' in navigator) {
            void navigator.serviceWorker
              .getRegistration('/sw.js')
              .then(reg => reg || navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }))
              .then(() => navigator.serviceWorker.ready)
              .then(registration => registration.showNotification(title, options))
              .catch(() => showFallback());
          } else {
            showFallback();
          }
        } catch {
          showFallback();
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!user || !token) return;
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});
    }
    const syncPermission = () => {
      if ('Notification' in window) onSyncPermission(Notification.permission);
    };
    syncPermission();

    let permStatus: PermissionStatus | null = null;
    if ('permissions' in navigator && typeof navigator.permissions?.query === 'function') {
      void navigator.permissions
        .query({ name: 'notifications' as PermissionName })
        .then(status => {
          permStatus = status;
          status.onchange = syncPermission;
        })
        .catch(() => {});
    }
    window.addEventListener('focus', syncPermission);
    document.addEventListener('visibilitychange', syncPermission);
    return () => {
      window.removeEventListener('focus', syncPermission);
      document.removeEventListener('visibilitychange', syncPermission);
      if (permStatus) permStatus.onchange = null;
    };
  }, [user, token, onSyncPermission]);

  useEffect(() => {
    if (!youtubePlayer) return;
    let wakeLockSentinel: { release: () => Promise<void> } | null = null;
    const requestWakeLock = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock && !wakeLockSentinel) {
          wakeLockSentinel = await nav.wakeLock.request('screen');
        }
      } catch {
        // Wake lock is optional and may not be supported in all browsers.
      }
    };
    void requestWakeLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void requestWakeLock();
      } else {
        wakeLockSentinel = null;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (wakeLockSentinel) void wakeLockSentinel.release().catch(() => {});
    };
  }, [youtubePlayer]);

  return { playNotificationSound };
}
