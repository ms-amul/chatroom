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

export function useBackgroundKeepalive({
  user,
  token,
  youtubePlayer,
  onSyncPermission,
}: UseBackgroundKeepaliveOptions) {
  const notificationAudioRef = useRef<HTMLAudioElement | null>(null);
  const keepaliveAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const notifRequestedRef = useRef(false);
  const lastSoundAtRef = useRef(0);
  const hasYoutubeRef = useRef(Boolean(youtubePlayer));

  useEffect(() => {
    hasYoutubeRef.current = Boolean(youtubePlayer);
    if (hasYoutubeRef.current && keepaliveAudioRef.current && !keepaliveAudioRef.current.paused) {
      keepaliveAudioRef.current.pause();
    }
  }, [youtubePlayer]);

  const playNotificationSound = useCallback(
    (
      senderName?: string,
      messagePreview?: string,
      tag?: string,
      soundEnabled = true,
      navData?: { url?: string; chatId?: string; roomId?: string }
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
        const title = `${senderName} · GosZip`;
        const targetUrl =
          navData?.url ||
          (navData?.chatId
            ? `/chat?chat=${encodeURIComponent(navData.chatId)}`
            : navData?.roomId
              ? `/chat?room=${encodeURIComponent(navData.roomId)}`
              : '/chat');
        const options: NotificationOptions & { renotify?: boolean } = {
          body: messagePreview || 'New personal message',
          icon: '/icons/icon-192x192.png',
          badge: '/icons/badge-96x96.png',
          tag: `${tag || `msg-${senderName}`}-${now}`,
          renotify: true,
          data: {
            url: targetUrl,
            chatId: navData?.chatId,
            roomId: navData?.roomId,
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
    let keepaliveUrl = '';
    const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    const ensureKeepaliveAudio = (force = false) => {
      if (hasYoutubeRef.current) {
        if (keepaliveAudioRef.current && !keepaliveAudioRef.current.paused) {
          keepaliveAudioRef.current.pause();
        }
        return;
      }
      if (!force && !isCoarsePointer && !document.hidden) return;
      if (!keepaliveAudioRef.current) {
        const sampleRate = 8000;
        const sampleCount = 8000;
        const buffer = new ArrayBuffer(44 + sampleCount);
        const view = new DataView(buffer);
        const writeStr = (offset: number, str: string) => {
          for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
        };
        writeStr(0, 'RIFF');
        view.setUint32(4, 36 + sampleCount, true);
        writeStr(8, 'WAVE');
        writeStr(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate, true);
        view.setUint16(32, 1, true);
        view.setUint16(34, 8, true);
        writeStr(36, 'data');
        view.setUint32(40, sampleCount, true);
        for (let i = 0; i < sampleCount; i += 1) {
          view.setUint8(44 + i, 128 + Math.round(Math.sin((2 * Math.PI * 18 * i) / sampleRate) * 2));
        }
        keepaliveUrl = URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
        const audio = new Audio(keepaliveUrl);
        audio.loop = true;
        audio.volume = 0.002;
        keepaliveAudioRef.current = audio;
      }
      if (keepaliveAudioRef.current.paused) {
        void keepaliveAudioRef.current
          .play()
          .then(() => {
            if (!hasYoutubeRef.current && 'mediaSession' in navigator) {
              try {
                navigator.mediaSession.metadata = new MediaMetadata({
                  title: 'GosZip',
                  artist: 'Live Chat Active',
                  artwork: [
                    { src: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
                    { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
                  ],
                });
                navigator.mediaSession.playbackState = 'playing';
              } catch {
                // Ignore MediaSession errors.
              }
            }
          })
          .catch(() => {});
      }
    };
    const unlockBackgroundAudio = () => {
      try {
        if (!notificationAudioRef.current) {
          const audio = new Audio('/notification.mp3');
          audio.volume = 0.72;
          audio.preload = 'auto';
          notificationAudioRef.current = audio;
          audio.load();
        }
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctx && !audioCtxRef.current) {
          audioCtxRef.current = new Ctx();
        }
        if (audioCtxRef.current?.state === 'suspended') {
          void audioCtxRef.current.resume().catch(() => {});
        }
        ensureKeepaliveAudio(isCoarsePointer);
        if (!notifRequestedRef.current && 'Notification' in window && Notification.permission === 'default') {
          notifRequestedRef.current = true;
          void Notification.requestPermission().then(next => onSyncPermission(next)).catch(() => {});
        }
      } catch {
        // Audio unlock will retry on next user gesture.
      }
    };
    const onVisibilityKeepalive = () => {
      if ('Notification' in window) onSyncPermission(Notification.permission);
      if (hasYoutubeRef.current) {
        if (keepaliveAudioRef.current && !keepaliveAudioRef.current.paused) {
          keepaliveAudioRef.current.pause();
        }
        return;
      }
      if (document.hidden || isCoarsePointer) {
        ensureKeepaliveAudio(true);
      } else if (keepaliveAudioRef.current && !keepaliveAudioRef.current.paused && !isCoarsePointer) {
        keepaliveAudioRef.current.pause();
      }
    };
    const onFocusSync = () => {
      if ('Notification' in window) onSyncPermission(Notification.permission);
    };
    let permStatus: PermissionStatus | null = null;
    if ('permissions' in navigator && typeof navigator.permissions?.query === 'function') {
      void navigator.permissions
        .query({ name: 'notifications' as PermissionName })
        .then(status => {
          permStatus = status;
          status.onchange = () => {
            if ('Notification' in window) onSyncPermission(Notification.permission);
          };
        })
        .catch(() => {});
    }
    window.addEventListener('pointerup', unlockBackgroundAudio, { passive: true });
    window.addEventListener('keydown', unlockBackgroundAudio, { passive: true });
    window.addEventListener('focus', onFocusSync);
    document.addEventListener('visibilitychange', onVisibilityKeepalive);
    return () => {
      window.removeEventListener('pointerup', unlockBackgroundAudio);
      window.removeEventListener('keydown', unlockBackgroundAudio);
      window.removeEventListener('focus', onFocusSync);
      document.removeEventListener('visibilitychange', onVisibilityKeepalive);
      if (permStatus) permStatus.onchange = null;
      if (keepaliveAudioRef.current) {
        keepaliveAudioRef.current.pause();
        keepaliveAudioRef.current = null;
      }
      if (keepaliveUrl) URL.revokeObjectURL(keepaliveUrl);
    };
  }, [user, token, onSyncPermission]);

  useEffect(() => {
    if (!youtubePlayer) return;
    let wakeLockSentinel: { release: () => Promise<void> } | null = null;
    const requestWakeLock = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } };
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
