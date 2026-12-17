'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Camera,
  CameraOff,
  Check,
  MessageCircle,
  Mic,
  MicOff,
  MonitorUp,
  Pause,
  PenTool,
  Play,
  Send,
  Settings,
  Share2,
  SkipForward,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import UserAvatar from '@/app/components/UserAvatar';
import type { WhiteboardEvent } from './CollaborativeWhiteboard';
import { youtubeVideoId, type ChatRoomInfo, type Contact } from './types';

const CollaborativeWhiteboard = dynamic(() => import('./CollaborativeWhiteboard'), { loading: () => null });

type AspectPreset = '16:9' | '4:3' | '1:1' | '9:16';

const ASPECT_CLASSES: Record<AspectPreset, string> = {
  '16:9': 'aspect-video',
  '4:3': 'aspect-[4/3]',
  '1:1': 'aspect-square',
  '9:16': 'aspect-[9/16]',
};

const REACTION_EMOJIS = ['❤️', '🔥', '😂', '👏', '🤯'] as const;

const RTC_ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    ...(process.env.NEXT_PUBLIC_TURN_URL
      ? [
          {
            urls: process.env.NEXT_PUBLIC_TURN_URL,
            username: process.env.NEXT_PUBLIC_TURN_USERNAME || undefined,
            credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || undefined,
          },
        ]
      : []),
  ],
  iceCandidatePoolSize: 4,
};

export interface LivePeerInfo {
  socketId: string;
  userId: string;
  username: string;
  audio: boolean;
  video: boolean;
  screen: boolean;
}

export interface LiveBubbleItem {
  id: string;
  senderUsername: string;
  text: string;
  emoji?: string;
}

export interface WatchSyncPayload {
  action: 'load' | 'play' | 'pause';
  videoId: string;
  time?: number;
  updatedAt: number;
}

export type LiveSignalEnvelope =
  | { type: 'live:peers'; roomId: string; selfSocketId: string; peers: LivePeerInfo[] }
  | { type: 'live:peer-joined'; roomId: string; peer: LivePeerInfo }
  | { type: 'live:peer-left'; roomId: string; socketId: string; userId: string }
  | { type: 'live:state'; roomId: string; peer: LivePeerInfo }
  | {
      type: 'rtc:signal';
      roomId: string;
      fromSocketId: string;
      fromUserId: string;
      fromUsername: string;
      signal: { type: 'offer' | 'answer' | 'ice'; sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
    }
  | { type: 'watch:sync'; roomId: string; fromUserId: string; fromUsername: string; sync: WatchSyncPayload }
  | { type: 'live:bubble'; roomId: string; bubble: LiveBubbleItem }
  | { type: 'wb:event'; roomId: string; fromUserId: string; event: WhiteboardEvent }
  | { type: 'wb:toggle'; roomId: string; fromUserId: string; open: boolean };

interface LiveRoomWorkspaceProps {
  room: ChatRoomInfo;
  user: ChatroomUser;
  contacts: Contact[];
  socket: WebSocket | null;
  token?: string | null;
  onOpenSidebar: () => void;
  onOpenSettings: () => void;
  onShareRoom?: () => void;
  copiedLink?: boolean;
  onDeleteRoom?: () => void;
}

const VideoStreamView = memo(function VideoStreamView({
  stream,
  muted = false,
  mirror = false,
  className = '',
}: {
  stream: MediaStream | null;
  muted?: boolean;
  mirror?: boolean;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = muted;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream) {
      const tryPlay = () => {
        void el.play().catch(() => {});
      };
      tryPlay();
      const tracks = stream.getTracks();
      tracks.forEach(t => t.addEventListener('unmute', tryPlay));
      const onInteraction = () => tryPlay();
      window.addEventListener('pointerdown', onInteraction, { once: true });
      return () => {
        tracks.forEach(t => t.removeEventListener('unmute', tryPlay));
        window.removeEventListener('pointerdown', onInteraction);
      };
    }
  }, [muted, stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted={muted}
      className={`h-full w-full object-cover ${mirror ? '-scale-x-100' : ''} ${className}`}
    />
  );
});

const AudioStreamView = memo(function AudioStreamView({ stream }: { stream: MediaStream | null }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream) {
      const tryPlay = () => {
        void el.play().catch(() => {});
      };
      tryPlay();
      const tracks = stream.getTracks();
      tracks.forEach(t => t.addEventListener('unmute', tryPlay));
      const onInteraction = () => tryPlay();
      window.addEventListener('pointerdown', onInteraction, { once: true });
      return () => {
        tracks.forEach(t => t.removeEventListener('unmute', tryPlay));
        window.removeEventListener('pointerdown', onInteraction);
      };
    }
  }, [stream]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
});

export default function LiveRoomWorkspace({
  room,
  user,
  contacts,
  socket,
  token,
  onOpenSidebar,
  onOpenSettings,
  onShareRoom,
  copiedLink,
  onDeleteRoom,
}: LiveRoomWorkspaceProps) {
  const isVoiceOnly = room.roomType === 'voice';
  const isWatchParty = room.roomType === 'watch';
  const [gearMenuOpen, setGearMenuOpen] = useState(false);

  const [selfSocketId, setSelfSocketId] = useState<string | null>(null);
  const [peers, setPeers] = useState<LivePeerInfo[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(room.roomType === 'video');
  const [screenOn, setScreenOn] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<AspectPreset>('16:9');
  const [whiteboardOpen, setWhiteboardOpen] = useState(false);
  const [wbEvents, setWbEvents] = useState<WhiteboardEvent[]>([]);

  const [youtubeUrlInput, setYoutubeUrlInput] = useState('');
  const [watchVideoId, setWatchVideoId] = useState('jfKfPfyJRdk');
  const [watchPlaying, setWatchPlaying] = useState(true);
  const [watchTime, setWatchTime] = useState(0);
  const [watchDuration, setWatchDuration] = useState(0);
  const [watchStatusNote, setWatchStatusNote] = useState('');

  const [bubbleDraft, setBubbleDraft] = useState('');
  const [bubbles, setBubbles] = useState<LiveBubbleItem[]>([]);
  const [spotlightEffect, setSpotlightEffect] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState('');
  const [peerIceStates, setPeerIceStates] = useState<Record<string, RTCIceConnectionState>>({});

  const pcMapRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingNegotiateRef = useRef<Set<string>>(new Set());
  const iceQueueRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const iceOutboxRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const iceOutboxTimersRef = useRef<Map<string, number>>(new Map());
  const rtcConfigRef = useRef<RTCConfiguration>(RTC_ICE_SERVERS);
  const hasTurnRef = useRef<boolean>(Boolean(process.env.NEXT_PUBLIC_TURN_URL));
  const screenOnRef = useRef<boolean>(screenOn);
  useEffect(() => {
    screenOnRef.current = screenOn;
  }, [screenOn]);
  const peerSocketIdRef = useRef<Map<string, string>>(new Map());
  const signalChainRef = useRef<Map<string, Promise<void>>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const selfSocketIdRef = useRef<string | null>(null);
  const httpClientIdRef = useRef<string>('');
  const httpSinceRef = useRef<string>('');
  const httpSeenIdsRef = useRef<Set<string>>(new Set());
  const bubbleCounterRef = useRef(0);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  const watchTimeRef = useRef<number>(0);
  const watchVideoIdRef = useRef<string>(watchVideoId);
  const pendingSyncRef = useRef<{ playing: boolean; time?: number } | null>(null);

  useEffect(() => {
    watchVideoIdRef.current = watchVideoId;
  }, [watchVideoId]);

  const sendYtCommand = useCallback((func: 'playVideo' | 'pauseVideo' | 'seekTo', args: unknown[] = []) => {
    const win = ytIframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  }, []);

  useEffect(() => {
    const onWindowMessage = (event: MessageEvent) => {
      if (!String(event.origin).includes('youtube.com')) return;
      let data: { event?: string; info?: { currentTime?: number; duration?: number } } | null = null;
      try {
        data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (!data) return;
      if (data.event === 'infoDelivery' && data.info) {
        if (typeof data.info.currentTime === 'number') {
          watchTimeRef.current = data.info.currentTime;
          setWatchTime(data.info.currentTime);
        }
        if (typeof data.info.duration === 'number' && data.info.duration > 0) {
          setWatchDuration(data.info.duration);
        }
      }
      if (data.event === 'onReady' && pendingSyncRef.current) {
        const pending = pendingSyncRef.current;
        pendingSyncRef.current = null;
        if (typeof pending.time === 'number' && pending.time > 0) {
          watchTimeRef.current = pending.time;
          sendYtCommand('seekTo', [pending.time, true]);
        }
        sendYtCommand(pending.playing ? 'playVideo' : 'pauseVideo');
      }
    };
    window.addEventListener('message', onWindowMessage);
    return () => window.removeEventListener('message', onWindowMessage);
  }, [sendYtCommand]);

  const contactById = useMemo(() => {
    const map = new Map<string, Contact>();
    for (const c of contacts) map.set(c.id, c);
    return map;
  }, [contacts]);

  const sendWs = useCallback(
    (payload: Record<string, unknown>) => {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(payload));
      }
      if (!token || !httpClientIdRef.current) return;
      const type = String(payload.type || '');
      const clientId = httpClientIdRef.current;
      if (type === 'live:join' || type === 'live:state') {
        void fetch('/api/live/signal', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: type === 'live:join' ? 'join' : 'state',
            roomId: room.id,
            socketId: clientId,
            audio: payload.audio,
            video: payload.video,
            screen: payload.screen,
          }),
        });
      } else if (type === 'live:leave') {
        void fetch('/api/live/signal', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'leave', roomId: room.id, socketId: clientId }),
        });
      } else if (type === 'rtc:signal') {
        void fetch('/api/live/signal', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'rtc:signal',
            roomId: room.id,
            socketId: clientId,
            targetSocketId: payload.targetSocketId,
            payload: payload.signal,
          }),
        });
      } else if (type === 'watch:sync' || type === 'live:bubble' || type === 'wb:event' || type === 'wb:toggle') {
        const bodyPayload =
          type === 'watch:sync'
            ? payload.sync
            : type === 'live:bubble'
              ? payload.bubble
              : type === 'wb:event'
                ? payload.event
                : { open: Boolean(payload.open) };
        void fetch('/api/live/signal', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: type,
            roomId: room.id,
            socketId: clientId,
            payload: bodyPayload,
          }),
        });
      }
    },
    [room.id, socket, token]
  );

  const sendWsRef = useRef(sendWs);
  useEffect(() => {
    sendWsRef.current = sendWs;
  }, [sendWs]);

  const pushEphemeralBubble = useCallback((bubble: LiveBubbleItem) => {
    setBubbles(current => [...current.slice(-10), bubble]);
    window.setTimeout(() => {
      setBubbles(current => current.filter(item => item.id !== bubble.id));
    }, 5200);
  }, []);

  const replaceOutgoingTracks = useCallback(
    (nextStream: MediaStream | null) => {
      const micAudioTrack = nextStream?.getAudioTracks()[0] || null;
      const screenAudioTrack = screenStreamRef.current?.getAudioTracks()[0] || null;
      let audioTrack = micAudioTrack || screenAudioTrack;

      if (micAudioTrack && screenAudioTrack && typeof window !== 'undefined' && typeof AudioContext !== 'undefined') {
        try {
          const ctx = new AudioContext();
          if (ctx.state === 'suspended') void ctx.resume();
          const dest = ctx.createMediaStreamDestination();
          ctx.createMediaStreamSource(new MediaStream([micAudioTrack])).connect(dest);
          ctx.createMediaStreamSource(new MediaStream([screenAudioTrack])).connect(dest);
          audioTrack = dest.stream.getAudioTracks()[0] || micAudioTrack;
        } catch {
          audioTrack = screenAudioTrack;
        }
      }

      const videoTrack = screenStreamRef.current?.getVideoTracks()[0] || nextStream?.getVideoTracks()[0] || null;

      for (const [remoteUserId, pc] of pcMapRef.current.entries()) {
        const senders = pc.getSenders();
        const transceivers = pc.getTransceivers();
        const audioSender =
          transceivers.find(t => t.mid !== null && t.receiver?.track?.kind === 'audio')?.sender ||
          senders.find(s => s.track?.kind === 'audio') ||
          transceivers.find(t => t.receiver?.track?.kind === 'audio')?.sender;
        const videoSender =
          transceivers.find(t => t.mid !== null && t.receiver?.track?.kind === 'video')?.sender ||
          senders.find(s => s.track?.kind === 'video') ||
          transceivers.find(t => t.receiver?.track?.kind === 'video')?.sender;
        let needsOffer = false;

        if (audioSender) {
          void audioSender.replaceTrack(audioTrack);
        } else if (audioTrack) {
          pc.addTrack(audioTrack, nextStream || screenStreamRef.current || new MediaStream([audioTrack]));
          needsOffer = true;
        }
        if (videoSender) {
          void videoSender.replaceTrack(videoTrack);
        } else if (videoTrack) {
          pc.addTrack(videoTrack, screenStreamRef.current || nextStream || new MediaStream([videoTrack]));
          needsOffer = true;
        }

        if (needsOffer) {
          if (pc.signalingState !== 'stable') {
            pendingNegotiateRef.current.add(remoteUserId);
            continue;
          }
          void (async () => {
            try {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              sendWs({
                type: 'rtc:signal',
                roomId: room.id,
                targetSocketId: remoteUserId,
                signal: { type: 'offer', sdp: pc.localDescription! },
              });
            } catch {
              pendingNegotiateRef.current.add(remoteUserId);
            }
          })();
        }
      }
    },
    [room.id, sendWs]
  );

  // Initialize lightweight local media on room entry
  useEffect(() => {
    let active = true;
    const startMedia = async () => {
      try {
        setMediaError('');
        const wantVideo = room.roomType === 'video';
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: wantVideo ? { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } } : false,
        });
        if (!active) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        localStreamRef.current = stream;
        setLocalStream(stream);
        replaceOutgoingTracks(stream);
      } catch {
        if (!active) return;
        setMicOn(false);
        setCamOn(false);
        setMediaError('Mic/camera permission unavailable — you can still watch, listen, and send live reactions.');
        sendWsRef.current({ type: 'live:state', roomId: room.id, audio: false, video: false, screen: screenOnRef.current });
      }
    };
    void startMedia();
    return () => {
      active = false;
      localStreamRef.current?.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
      screenStreamRef.current?.getTracks().forEach(track => track.stop());
      screenStreamRef.current = null;
      setLocalStream(null);
      setScreenStream(null);
    };
  }, [replaceOutgoingTracks, room.id, room.roomType]);

  const createPeerConnection = useCallback(
    (remoteUserId: string, shouldOffer: boolean) => {
      const existing = pcMapRef.current.get(remoteUserId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(rtcConfigRef.current);
      pcMapRef.current.set(remoteUserId, pc);
      setPeerIceStates(current => ({ ...current, [remoteUserId]: pc.iceConnectionState }));

      // Only the offerer pre-allocates sendrecv transceivers before creating the offer.
      // The answerer binds transceivers in setRemoteDescription(offer) and attaches tracks before createAnswer().
      if (shouldOffer) {
        const audioTransceiver = pc.addTransceiver('audio', { direction: 'sendrecv' });
        const videoTransceiver = pc.addTransceiver('video', { direction: 'sendrecv' });
        const stream = localStreamRef.current;
        const localAudio = stream?.getAudioTracks()[0] || null;
        const screen = screenStreamRef.current;
        const activeVideo = screen?.getVideoTracks()[0] || stream?.getVideoTracks()[0] || null;
        if (localAudio) {
          void audioTransceiver.sender.replaceTrack(localAudio);
        }
        if (activeVideo) {
          void videoTransceiver.sender.replaceTrack(activeVideo);
        }
      }

      pc.onicecandidate = event => {
        if (event.candidate) {
          const candidateJson = event.candidate.toJSON();
          const queued = iceOutboxRef.current.get(remoteUserId) ?? [];
          queued.push(candidateJson);
          iceOutboxRef.current.set(remoteUserId, queued);

          if (!iceOutboxTimersRef.current.has(remoteUserId)) {
            const timer = window.setTimeout(() => {
              iceOutboxTimersRef.current.delete(remoteUserId);
              const batch = iceOutboxRef.current.get(remoteUserId);
              if (!batch?.length) return;
              iceOutboxRef.current.delete(remoteUserId);
              sendWs({
                type: 'rtc:signal',
                roomId: room.id,
                targetSocketId: remoteUserId,
                signal: { type: 'ice-batch', candidates: batch },
              });
            }, 120);
            iceOutboxTimersRef.current.set(remoteUserId, timer);
          }
        }
      };

      pc.ontrack = event => {
        const inbound = event.streams[0];
        setRemoteStreams(current => {
          const prev = current[remoteUserId];
          const tracks = new Map<string, MediaStreamTrack>();
          if (prev) {
            for (const t of prev.getTracks()) {
              if (t.readyState !== 'ended') tracks.set(t.id, t);
            }
          }
          if (inbound) {
            for (const t of inbound.getTracks()) {
              if (t.readyState !== 'ended') tracks.set(t.id, t);
            }
          }
          tracks.set(event.track.id, event.track);
          return { ...current, [remoteUserId]: new MediaStream([...tracks.values()]) };
        });
      };

      pc.onsignalingstatechange = () => {
        if (pc.signalingState === 'stable' && pendingNegotiateRef.current.has(remoteUserId)) {
          pendingNegotiateRef.current.delete(remoteUserId);
          void (async () => {
            try {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              sendWs({
                type: 'rtc:signal',
                roomId: room.id,
                targetSocketId: remoteUserId,
                signal: { type: 'offer', sdp: pc.localDescription! },
              });
            } catch {
              // Ignore transient negotiation race.
            }
          })();
        }
      };

      pc.oniceconnectionstatechange = () => {
        const nextIceState = pc.iceConnectionState;
        setPeerIceStates(current => ({ ...current, [remoteUserId]: nextIceState }));
        if (nextIceState === 'connected' || nextIceState === 'completed') {
          setMediaError(prev => (prev.includes('P2P') ? '' : prev));
        }
        if (nextIceState === 'checking' && !hasTurnRef.current) {
          window.setTimeout(() => {
            if (pcMapRef.current.get(remoteUserId) === pc && pc.iceConnectionState === 'checking') {
              setMediaError(
                'Direct P2P ICE checking is blocked across networks/NAT. Add TURN credentials (CLOUDFLARE_TURN_*, METERED_TURN_*, or TURN_URL) in env.'
              );
            }
          }, 7000);
        }
        if (nextIceState === 'failed') {
          if (!hasTurnRef.current) {
            setMediaError(
              'P2P connection blocked by network/NAT. Configure TURN (CLOUDFLARE_TURN_*, METERED_TURN_*, or TURN_URL) in env for cross-network calls.'
            );
          }
          if (shouldOffer && pc.signalingState === 'stable') {
            try {
              pc.restartIce();
              void (async () => {
                const offer = await pc.createOffer({ iceRestart: true });
                await pc.setLocalDescription(offer);
                sendWs({
                  type: 'rtc:signal',
                  roomId: room.id,
                  targetSocketId: remoteUserId,
                  signal: { type: 'offer', sdp: pc.localDescription! },
                });
              })();
            } catch {
              // Ignore transient ICE restart error.
            }
          }
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          pcMapRef.current.delete(remoteUserId);
          pendingNegotiateRef.current.delete(remoteUserId);
          iceQueueRef.current.delete(remoteUserId);
          setRemoteStreams(current => {
            const copy = { ...current };
            delete copy[remoteUserId];
            return copy;
          });
        }
      };

      if (shouldOffer) {
        void (async () => {
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendWs({
              type: 'rtc:signal',
              roomId: room.id,
              targetSocketId: remoteUserId,
              signal: { type: 'offer', sdp: pc.localDescription! },
            });
          } catch {
            // Ignore negotiation race; peer will retry if needed.
          }
        })();
      } else {
        // If no offer arrives within 2.5s (e.g. one-sided reconnect), ask offerer to send a fresh offer.
        window.setTimeout(() => {
          if (
            pcMapRef.current.get(remoteUserId) === pc &&
            pc.signalingState === 'stable' &&
            !pc.remoteDescription
          ) {
            sendWs({
              type: 'rtc:signal',
              roomId: room.id,
              targetSocketId: remoteUserId,
              signal: { type: 'renegotiate' },
            });
          }
        }, 2500);
      }

      return pc;
    },
    [room.id, sendWs]
  );

  const applyWatchSync = useCallback(
    (sync: WatchSyncPayload, fromUsername: string) => {
      const shouldPlay = sync.action !== 'pause';
      const syncedTime =
        typeof sync.time === 'number'
          ? shouldPlay
            ? sync.time + Math.min(2, Math.max(0, (Date.now() - sync.updatedAt) / 1000))
            : sync.time
          : undefined;
      if (sync.videoId !== watchVideoIdRef.current) {
        pendingSyncRef.current = { playing: shouldPlay, time: syncedTime };
        watchTimeRef.current = syncedTime ?? 0;
        setWatchTime(syncedTime ?? 0);
        setWatchVideoId(sync.videoId);
      } else {
        if (typeof syncedTime === 'number') {
          watchTimeRef.current = syncedTime;
          setWatchTime(syncedTime);
          sendYtCommand('seekTo', [syncedTime, true]);
        }
        sendYtCommand(shouldPlay ? 'playVideo' : 'pauseVideo');
      }
      setWatchPlaying(shouldPlay);
      setWatchStatusNote(`${fromUsername} ${sync.action === 'pause' ? 'paused' : 'synced'} video`);
      window.setTimeout(() => setWatchStatusNote(''), 3000);
    },
    [sendYtCommand]
  );

  const handleRtcSignal = useCallback(
    (
      fromUserId: string,
      signal: {
        type: 'offer' | 'answer' | 'ice' | 'ice-batch' | 'renegotiate';
        sdp?: RTCSessionDescriptionInit;
        candidate?: RTCIceCandidateInit;
        candidates?: RTCIceCandidateInit[];
      }
    ) => {
      const pc = createPeerConnection(fromUserId, false);
      const prevChain = signalChainRef.current.get(fromUserId) ?? Promise.resolve();
      const nextChain = prevChain
        .then(async () => {
          const flushIceQueue = async () => {
            const queued = iceQueueRef.current.get(fromUserId);
            if (!queued?.length) return;
            iceQueueRef.current.delete(fromUserId);
            for (const candidate of queued) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
              } catch {
                // Ignore stale ICE candidates.
              }
            }
          };

          try {
            if (signal.type === 'renegotiate' && user.id < fromUserId) {
              if (pc.signalingState !== 'stable') {
                await pc.setLocalDescription({ type: 'rollback' });
              }
              const offer = await pc.createOffer({ iceRestart: Boolean(pc.remoteDescription) });
              await pc.setLocalDescription(offer);
              sendWs({
                type: 'rtc:signal',
                roomId: room.id,
                targetSocketId: fromUserId,
                signal: { type: 'offer', sdp: pc.localDescription! },
              });
            } else if (signal.type === 'offer' && signal.sdp) {
              if (pc.signalingState !== 'stable') {
                await pc.setLocalDescription({ type: 'rollback' });
              }
              await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));

              // Ensure answerer transceivers are sendrecv and carry current local audio/video tracks
              const stream = localStreamRef.current;
              const localAudio = stream?.getAudioTracks()[0] || null;
              const activeVideo = screenStreamRef.current?.getVideoTracks()[0] || stream?.getVideoTracks()[0] || null;
              for (const transceiver of pc.getTransceivers()) {
                if (transceiver.direction !== 'sendrecv') {
                  transceiver.direction = 'sendrecv';
                }
                const kind = transceiver.receiver?.track?.kind;
                if (kind === 'audio' && localAudio) {
                  await transceiver.sender.replaceTrack(localAudio);
                } else if (kind === 'video' && activeVideo) {
                  await transceiver.sender.replaceTrack(activeVideo);
                }
              }

              await flushIceQueue();
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              sendWs({
                type: 'rtc:signal',
                roomId: room.id,
                targetSocketId: fromUserId,
                signal: { type: 'answer', sdp: pc.localDescription! },
              });
            } else if (signal.type === 'answer' && signal.sdp) {
              if (pc.signalingState === 'have-local-offer') {
                await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
                await flushIceQueue();
              }
            } else if (signal.type === 'ice' && signal.candidate) {
              if (!pc.remoteDescription) {
                const queue = iceQueueRef.current.get(fromUserId) ?? [];
                queue.push(signal.candidate);
                iceQueueRef.current.set(fromUserId, queue);
              } else {
                await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
              }
            } else if (signal.type === 'ice-batch' && Array.isArray(signal.candidates)) {
              if (!pc.remoteDescription) {
                const queue = iceQueueRef.current.get(fromUserId) ?? [];
                queue.push(...signal.candidates);
                iceQueueRef.current.set(fromUserId, queue);
              } else {
                for (const candidate of signal.candidates) {
                  try {
                    await pc.addIceCandidate(new RTCIceCandidate(candidate));
                  } catch {
                    // Ignore stale ICE candidates.
                  }
                }
              }
            }
          } catch {
            // Ignore transient ICE/SDP races.
          }
        })
        .catch(() => {});
      signalChainRef.current.set(fromUserId, nextChain);
    },
    [createPeerConnection, room.id, sendWs, user.id]
  );

  // Cross-instance HTTP live signaling (guarantees peers, WebRTC, YT sync & whiteboard across serverless instances)
  useEffect(() => {
    if (!token) return;
    if (!httpClientIdRef.current) {
      httpClientIdRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `live-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }
    const clientId = httpClientIdRef.current;
    let active = true;
    let pollTimer: number | undefined;

    const pollOnce = async () => {
      if (!active) return;
      try {
        const res = await fetch(
          `/api/live/signal?roomId=${encodeURIComponent(room.id)}&socketId=${encodeURIComponent(clientId)}&since=${encodeURIComponent(httpSinceRef.current)}`,
          { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          peers?: LivePeerInfo[];
          events?: Array<{
            id: string;
            type: string;
            fromSocketId: string;
            fromUserId: string;
            fromUsername: string;
            payload: unknown;
          }>;
          serverTime?: string;
        };
        if (data.serverTime) httpSinceRef.current = data.serverTime;

        if (Array.isArray(data.peers)) {
          setPeers(data.peers);
          const activePeerIds = new Set(data.peers.map(p => p.userId));
          for (const [existingUserId, existingPc] of pcMapRef.current.entries()) {
            if (!activePeerIds.has(existingUserId)) {
              existingPc.close();
              pcMapRef.current.delete(existingUserId);
              peerSocketIdRef.current.delete(existingUserId);
              iceQueueRef.current.delete(existingUserId);
              setRemoteStreams(current => {
                if (!current[existingUserId]) return current;
                const copy = { ...current };
                delete copy[existingUserId];
                return copy;
              });
            }
          }
          for (const peer of data.peers) {
            const prevSocketId = peerSocketIdRef.current.get(peer.userId);
            if (prevSocketId && prevSocketId !== peer.socketId) {
              const stalePc = pcMapRef.current.get(peer.userId);
              if (stalePc) {
                stalePc.close();
                pcMapRef.current.delete(peer.userId);
              }
              iceQueueRef.current.delete(peer.userId);
              signalChainRef.current.delete(peer.userId);
              setRemoteStreams(current => {
                if (!current[peer.userId]) return current;
                const copy = { ...current };
                delete copy[peer.userId];
                return copy;
              });
            }
            peerSocketIdRef.current.set(peer.userId, peer.socketId);
            if (!pcMapRef.current.has(peer.userId)) {
              const shouldOffer = user.id < peer.userId;
              createPeerConnection(peer.userId, shouldOffer);
            }
          }
        }

        if (Array.isArray(data.events)) {
          for (const ev of data.events) {
            if (httpSeenIdsRef.current.has(ev.id)) continue;
            httpSeenIdsRef.current.add(ev.id);
            if (ev.type === 'rtc:signal' && ev.payload) {
              handleRtcSignal(
                ev.fromUserId,
                ev.payload as {
                  type: 'offer' | 'answer' | 'ice' | 'ice-batch' | 'renegotiate';
                  sdp?: RTCSessionDescriptionInit;
                  candidate?: RTCIceCandidateInit;
                  candidates?: RTCIceCandidateInit[];
                }
              );
            } else if (ev.type === 'watch:sync' && ev.payload) {
              applyWatchSync(ev.payload as WatchSyncPayload, ev.fromUsername);
            } else if (ev.type === 'live:bubble' && ev.payload) {
              const bubble = ev.payload as LiveBubbleItem;
              pushEphemeralBubble(bubble);
              if (bubble.emoji) {
                setSpotlightEffect(bubble.emoji);
                window.setTimeout(() => setSpotlightEffect(null), 1800);
              }
            } else if (ev.type === 'wb:event' && ev.payload) {
              setWhiteboardOpen(true);
              setWbEvents(cur => [...cur, ev.payload as WhiteboardEvent]);
            } else if (ev.type === 'wb:toggle' && ev.payload) {
              setWhiteboardOpen(Boolean((ev.payload as { open?: boolean }).open));
            }
          }
        }
      } catch {
        // Ignore transient poll errors.
      }
    };

    void (async () => {
      // Load ICE/TURN config and register peer before creating the first RTCPeerConnection.
      const iceAbort = new AbortController();
      const iceTimeout = window.setTimeout(() => iceAbort.abort(), 1500);
      await Promise.all([
        fetch('/api/live/ice', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
          signal: iceAbort.signal,
        })
          .then(async res => {
            if (!res.ok || !active) return;
            const data = (await res.json()) as { iceServers?: RTCIceServer[]; hasTurn?: boolean };
            if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
              rtcConfigRef.current = { iceServers: data.iceServers, iceCandidatePoolSize: 4 };
              hasTurnRef.current = Boolean(data.hasTurn);
            }
          })
          .catch(() => {})
          .finally(() => window.clearTimeout(iceTimeout)),
        fetch('/api/live/signal', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'join',
            roomId: room.id,
            socketId: clientId,
            audio: micOn,
            video: camOn,
            screen: screenOn,
          }),
        }).catch(() => {}),
      ]);
      if (!active) return;
      const schedulePoll = async () => {
        await pollOnce();
        if (!active) return;
        const delay = socket && socket.readyState === WebSocket.OPEN ? 1400 : 550;
        pollTimer = window.setTimeout(() => void schedulePoll(), delay);
      };
      void schedulePoll();
    })();

    const onPageHide = () => {
      void fetch('/api/live/signal', {
        method: 'POST',
        keepalive: true,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leave', roomId: room.id, socketId: clientId }),
      });
    };
    window.addEventListener('pagehide', onPageHide);

    return () => {
      active = false;
      if (pollTimer !== undefined) window.clearTimeout(pollTimer);
      window.removeEventListener('pagehide', onPageHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id, token]);

  // Process incoming live signaling events directly from WebSocket listener
  useEffect(() => {
    if (!socket) return;
    const onMessage = (rawEvent: MessageEvent) => {
      let evt: LiveSignalEnvelope;
      try {
        evt = JSON.parse(String(rawEvent.data)) as LiveSignalEnvelope;
      } catch {
        return;
      }
      if (!evt || !('roomId' in evt) || evt.roomId !== room.id) return;

      if (evt.type === 'live:peers') {
        selfSocketIdRef.current = evt.selfSocketId;
        setSelfSocketId(evt.selfSocketId);
        setPeers(evt.peers);
        for (const peer of evt.peers) {
          const shouldOffer = user.id < peer.userId;
          createPeerConnection(peer.userId, shouldOffer);
        }
        return;
      }

      if (evt.type === 'live:peer-joined') {
        setPeers(current => {
          const filtered = current.filter(p => p.userId !== evt.peer.userId);
          return [...filtered, evt.peer];
        });
        const shouldOffer = user.id < evt.peer.userId;
        createPeerConnection(evt.peer.userId, shouldOffer);
        return;
      }

      if (evt.type === 'live:peer-left') {
        setPeers(current => current.filter(p => p.userId !== evt.userId));
        const pc = pcMapRef.current.get(evt.userId);
        if (pc) {
          pc.close();
          pcMapRef.current.delete(evt.userId);
        }
        setRemoteStreams(current => {
          const copy = { ...current };
          delete copy[evt.userId];
          return copy;
        });
        return;
      }

      if (evt.type === 'live:state') {
        setPeers(current => current.map(p => (p.userId === evt.peer.userId ? evt.peer : p)));
        return;
      }

      if (evt.type === 'rtc:signal') {
        handleRtcSignal(evt.fromUserId, evt.signal);
        return;
      }

      if (evt.type === 'watch:sync') {
        applyWatchSync(evt.sync, evt.fromUsername);
        return;
      }

      if (evt.type === 'live:bubble') {
        pushEphemeralBubble(evt.bubble);
        if (evt.bubble.emoji) {
          setSpotlightEffect(evt.bubble.emoji);
          window.setTimeout(() => setSpotlightEffect(null), 1800);
        }
        return;
      }

      if (evt.type === 'wb:event') {
        setWhiteboardOpen(true);
        setWbEvents(current => [...current, evt.event]);
        return;
      }

      if (evt.type === 'wb:toggle') {
        setWhiteboardOpen(Boolean(evt.open));
      }
    };

    socket.addEventListener('message', onMessage);
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(
        JSON.stringify({
          type: 'live:join',
          roomId: room.id,
          audio: micOn,
          video: camOn,
          screen: screenOn,
        })
      );
    }

    const pcMap = pcMapRef.current;
    return () => {
      socket.removeEventListener('message', onMessage);
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'live:leave', roomId: room.id }));
      }
      for (const pc of pcMap.values()) pc.close();
      pcMap.clear();
      setRemoteStreams({});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id, socket]);

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    localStreamRef.current?.getAudioTracks().forEach(t => {
      t.enabled = next;
    });
    sendWs({ type: 'live:state', roomId: room.id, audio: next, video: camOn, screen: screenOn });
  };

  const toggleCam = async () => {
    if (isVoiceOnly) return;
    const next = !camOn;
    if (next) {
      try {
        const videoStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } },
        });
        const newVideoTrack = videoStream.getVideoTracks()[0];
        if (newVideoTrack) {
          const base = localStreamRef.current || new MediaStream();
          base.getVideoTracks().forEach(t => {
            t.stop();
            base.removeTrack(t);
          });
          base.addTrack(newVideoTrack);
          localStreamRef.current = base;
          setLocalStream(new MediaStream(base.getTracks()));
          replaceOutgoingTracks(base);
        }
        setCamOn(true);
        sendWs({ type: 'live:state', roomId: room.id, audio: micOn, video: true, screen: screenOn });
      } catch {
        setMediaError('Camera access was denied.');
      }
    } else {
      localStreamRef.current?.getVideoTracks().forEach(t => {
        t.stop();
        localStreamRef.current?.removeTrack(t);
      });
      if (localStreamRef.current) {
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      }
      setCamOn(false);
      replaceOutgoingTracks(localStreamRef.current);
      sendWs({ type: 'live:state', roomId: room.id, audio: micOn, video: false, screen: screenOn });
    }
  };

  const toggleScreenShare = async () => {
    if (screenOn) {
      screenStreamRef.current?.getTracks().forEach(t => t.stop());
      screenStreamRef.current = null;
      setScreenStream(null);
      setScreenOn(false);
      replaceOutgoingTracks(localStreamRef.current);
      sendWs({ type: 'live:state', roomId: room.id, audio: micOn, video: camOn, screen: false });
      return;
    }
    if (typeof navigator === 'undefined' || typeof navigator.mediaDevices?.getDisplayMedia !== 'function') {
      setMediaError('Screen sharing is not supported by this mobile browser.');
      return;
    }
    try {
      setMediaError('');
      let display: MediaStream;
      try {
        display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      } catch (innerErr) {
        const errName = (innerErr as Error)?.name;
        if (errName === 'AbortError' || errName === 'NotAllowedError') throw innerErr;
        display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      }
      const track = display.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          screenStreamRef.current = null;
          setScreenStream(null);
          setScreenOn(false);
          replaceOutgoingTracks(localStreamRef.current);
          sendWs({ type: 'live:state', roomId: room.id, audio: micOn, video: camOn, screen: false });
        };
      }
      screenStreamRef.current = display;
      setScreenStream(display);
      setScreenOn(true);
      replaceOutgoingTracks(localStreamRef.current);
      sendWs({ type: 'live:state', roomId: room.id, audio: micOn, video: camOn, screen: true });
    } catch (err) {
      const errName = (err as Error)?.name;
      if (errName !== 'AbortError' && errName !== 'NotAllowedError') {
        setMediaError('Screen sharing is unavailable on this browser or device.');
      }
    }
  };

  const toggleWhiteboard = (nextOpen: boolean) => {
    setWhiteboardOpen(nextOpen);
    sendWs({ type: 'wb:toggle', roomId: room.id, open: nextOpen });
  };

  const loadYoutubeId = (id: string) => {
    watchTimeRef.current = 0;
    setWatchTime(0);
    pendingSyncRef.current = { playing: true, time: 0 };
    setWatchVideoId(id);
    setWatchPlaying(true);
    setWhiteboardOpen(false);
    sendWs({
      type: 'watch:sync',
      roomId: room.id,
      sync: { action: 'load', videoId: id, time: 0, updatedAt: Date.now() },
    });
  };

  const sendBubble = (text: string, emoji?: string) => {
    const clean = text.trim();
    if (!clean && !emoji) return;
    if (!emoji && isWatchParty) {
      const ytId = youtubeVideoId(clean);
      if (ytId) {
        loadYoutubeId(ytId);
      }
    }
    bubbleCounterRef.current += 1;
    const bubble: LiveBubbleItem = {
      id: `b-${bubbleCounterRef.current}-${user.id}`,
      senderUsername: user.username,
      text: clean || emoji || '',
      ...(emoji ? { emoji } : {}),
    };
    pushEphemeralBubble(bubble);
    if (emoji) {
      setSpotlightEffect(emoji);
      window.setTimeout(() => setSpotlightEffect(null), 1800);
    }
    sendWs({ type: 'live:bubble', roomId: room.id, bubble });
    setBubbleDraft('');
  };

  const handleLoadYoutube = (event: FormEvent) => {
    event.preventDefault();
    const id = youtubeVideoId(youtubeUrlInput);
    if (!id) return;
    setYoutubeUrlInput('');
    loadYoutubeId(id);
  };

  const activeScreenPeer = peers.find(
    p => p.screen && remoteStreams[p.userId]?.getVideoTracks().some(t => t.readyState === 'live')
  );
  const totalParticipants = 1 + peers.length;
  const isTwoPersonSpotlight = room.roomType === 'video' && totalParticipants === 2 && !whiteboardOpen;

  const participantTiles = [
    {
      key: selfSocketId || user.id,
      userId: user.id,
      username: `${user.username} (You)`,
      isSelf: true,
      audio: micOn,
      video: camOn,
      stream: localStream,
    },
    ...peers.map(p => ({
      key: p.userId,
      userId: p.userId,
      username: p.username,
      isSelf: false,
      audio: p.audio,
      video: p.video,
      stream: remoteStreams[p.userId] || null,
    })),
  ];

  return (
    <section className="relative flex flex-1 flex-col overflow-hidden bg-[var(--background)]">
      {watchStatusNote && (
        <div className="pointer-events-none absolute right-3 top-2.5 z-20">
          <span className="ios-glass-pill rounded-[8px] px-2.5 py-1 text-[10px] font-medium text-[var(--gz-muted)]">
            {watchStatusNote}
          </span>
        </div>
      )}

      {mediaError && (
        <div className="border-b border-[var(--danger)]/25 bg-[var(--danger)]/10 px-4 py-1.5 text-[11px] text-[var(--danger)]">
          {mediaError}
        </div>
      )}

      {/* Main Live Stage */}
      <div className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4">
        {/* Floating Ephemeral Reaction/Chat Bubbles Overlay */}
        <div className="pointer-events-none fixed bottom-24 right-4 z-30 flex max-w-[260px] flex-col items-end gap-2 sm:right-6">
          {bubbles.map(bubble => (
            <div
              key={bubble.id}
              className="live-ephemeral-bubble rounded-[10px] border border-[var(--gz-accent-border)] bg-[var(--gz-surface)] px-3 py-1.5 text-xs text-[var(--foreground)] shadow-lg"
            >
              <span className="mr-1.5 text-[10px] font-semibold text-[var(--gz-accent-3)]">{bubble.senderUsername}:</span>
              <span>{bubble.text}</span>
            </div>
          ))}
        </div>

        {/* 2-Person Spotlight Effect Pulse */}
        {spotlightEffect && (
          <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
            <span className="animate-ping text-5xl opacity-80">{spotlightEffect}</span>
          </div>
        )}

        {isWatchParty ? (
          <div className="grid items-start gap-3 lg:grid-cols-[1fr_240px]">
            {/* 16:9 Stage: Screen Share / Whiteboard / Synced YouTube */}
            <div className="flex flex-col overflow-hidden rounded-[12px] border border-[var(--gz-border)] bg-[var(--gz-surface)]">
              <form onSubmit={handleLoadYoutube} className="border-b border-[var(--gz-border)] px-2.5 py-2">
                <input
                  value={youtubeUrlInput}
                  onChange={e => {
                    const val = e.target.value;
                    const parsedId = youtubeVideoId(val);
                    if (parsedId) {
                      setYoutubeUrlInput('');
                      loadYoutubeId(parsedId);
                    } else {
                      setYoutubeUrlInput(val);
                    }
                  }}
                  placeholder="Paste YouTube link to auto-sync…"
                  className="no-inner-focus gz-accent-ring h-8 w-full rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 text-xs text-[var(--foreground)] outline-none placeholder:text-[var(--gz-muted)]"
                />
              </form>

              <div className="relative aspect-video w-full bg-black">
                {whiteboardOpen ? (
                  <CollaborativeWhiteboard
                    incomingEvents={wbEvents}
                    participants={participantTiles.map(tile => {
                      const contact = contactById.get(tile.userId);
                      return {
                        id: tile.key,
                        username: tile.username,
                        profileImage: tile.isSelf ? user.profileImage : contact?.profileImage,
                        gender: tile.isSelf ? user.gender : contact?.gender,
                      };
                    })}
                    onEmitEvent={evt => {
                      sendWs({ type: 'wb:event', roomId: room.id, event: evt });
                    }}
                    onClose={() => toggleWhiteboard(false)}
                  />
                ) : screenStream || activeScreenPeer ? (
                  <VideoStreamView
                    stream={screenStream || (activeScreenPeer ? remoteStreams[activeScreenPeer.userId] : null)}
                    muted={Boolean(screenStream)}
                    className="object-contain bg-black"
                  />
                ) : (
                  <iframe
                    ref={ytIframeRef}
                    title="Watch Party Synchronized YouTube"
                    src={`https://www.youtube.com/embed/${watchVideoId}?enablejsapi=1&autoplay=1&controls=0&disablekb=1&modestbranding=1&rel=0&playsinline=1`}
                    onLoad={() => {
                      ytIframeRef.current?.contentWindow?.postMessage(
                        JSON.stringify({ event: 'listening', id: 'goszip-watch' }),
                        '*'
                      );
                    }}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    className="pointer-events-none absolute inset-0 h-full w-full border-0"
                  />
                )}
              </div>

              {!whiteboardOpen && !screenStream && !activeScreenPeer && (
                <div className="flex items-center gap-2 border-t border-[var(--gz-border)] bg-[var(--gz-surface)] px-2.5 py-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextPlaying = !watchPlaying;
                      const currentTime = watchTimeRef.current;
                      setWatchPlaying(nextPlaying);
                      if (nextPlaying) {
                        if (currentTime > 0) sendYtCommand('seekTo', [currentTime, true]);
                        sendYtCommand('playVideo');
                      } else {
                        sendYtCommand('pauseVideo');
                      }
                      sendWs({
                        type: 'watch:sync',
                        roomId: room.id,
                        sync: {
                          action: nextPlaying ? 'play' : 'pause',
                          videoId: watchVideoId,
                          time: currentTime,
                          updatedAt: Date.now(),
                        },
                      });
                    }}
                    aria-label={watchPlaying ? 'Pause video' : 'Play video'}
                    title={watchPlaying ? 'Pause for everyone' : 'Play for everyone'}
                    className="ios-send-btn grid h-7 w-7 shrink-0 place-items-center rounded-lg"
                  >
                    {watchPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextTime = Math.min(watchDuration || watchTimeRef.current + 15, watchTimeRef.current + 15);
                      watchTimeRef.current = nextTime;
                      setWatchTime(nextTime);
                      sendYtCommand('seekTo', [nextTime, true]);
                      sendYtCommand('playVideo');
                      setWatchPlaying(true);
                      sendWs({
                        type: 'watch:sync',
                        roomId: room.id,
                        sync: {
                          action: 'play',
                          videoId: watchVideoId,
                          time: nextTime,
                          updatedAt: Date.now(),
                        },
                      });
                    }}
                    aria-label="Skip forward 15 seconds"
                    title="Skip +15s for everyone"
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                  </button>

                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, Math.floor(watchDuration || 100))}
                    value={Math.min(Math.floor(watchTime), Math.max(1, Math.floor(watchDuration || 100)))}
                    onChange={e => {
                      const nextTime = Number(e.target.value);
                      watchTimeRef.current = nextTime;
                      setWatchTime(nextTime);
                      sendYtCommand('seekTo', [nextTime, true]);
                      sendWs({
                        type: 'watch:sync',
                        roomId: room.id,
                        sync: {
                          action: watchPlaying ? 'play' : 'pause',
                          videoId: watchVideoId,
                          time: nextTime,
                          updatedAt: Date.now(),
                        },
                      });
                    }}
                    aria-label="Video progress"
                    className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--gz-accent-1)]"
                  />

                  <span className="shrink-0 text-[10px] tabular-nums text-[var(--gz-muted)]">
                    {`${Math.floor(watchTime / 60)}:${String(Math.floor(watchTime % 60)).padStart(2, '0')}`}
                    {watchDuration > 0
                      ? ` / ${Math.floor(watchDuration / 60)}:${String(Math.floor(watchDuration % 60)).padStart(2, '0')}`
                      : ''}
                  </span>
                </div>
              )}
            </div>

            {/* Participant Tiles Column */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1 lg:content-start">
              {participantTiles.map(tile => {
                const contact = contactById.get(tile.userId);
                return (
                  <div
                    key={tile.key}
                    className={`relative overflow-hidden rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] ${ASPECT_CLASSES[aspectRatio]}`}
                  >
                    {tile.video && tile.stream ? (
                      <VideoStreamView stream={tile.stream} muted={tile.isSelf} mirror={tile.isSelf} />
                    ) : (
                      <>
                        {!tile.isSelf && tile.stream && <AudioStreamView stream={tile.stream} />}
                        <div className="grid h-full w-full place-items-center bg-[var(--gz-surface-2)]">
                          <UserAvatar
                            username={tile.username}
                            src={tile.isSelf ? user.profileImage : contact?.profileImage}
                            gender={tile.isSelf ? user.gender : contact?.gender}
                            size="md"
                          />
                        </div>
                      </>
                    )}
                    <div className="absolute inset-x-2 bottom-2 flex items-center justify-between rounded-lg bg-black/60 px-2 py-1 text-[10px] text-white">
                      <span className="truncate font-medium">{tile.username}</span>
                      {!tile.audio && <MicOff className="h-3 w-3 text-rose-400" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : whiteboardOpen ? (
          <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_280px]">
            <CollaborativeWhiteboard
              incomingEvents={wbEvents}
              participants={participantTiles.map(tile => {
                const contact = contactById.get(tile.userId);
                return {
                  id: tile.key,
                  username: tile.username,
                  profileImage: tile.isSelf ? user.profileImage : contact?.profileImage,
                  gender: tile.isSelf ? user.gender : contact?.gender,
                };
              })}
              onEmitEvent={evt => {
                sendWs({ type: 'wb:event', roomId: room.id, event: evt });
              }}
              onClose={() => toggleWhiteboard(false)}
            />
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1 lg:content-start">
              {participantTiles.map(tile => {
                const contact = contactById.get(tile.userId);
                return (
                  <div
                    key={tile.key}
                    className={`relative overflow-hidden rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] ${
                      isVoiceOnly ? 'aspect-[4/3]' : ASPECT_CLASSES[aspectRatio]
                    }`}
                  >
                    {!isVoiceOnly && tile.video && tile.stream ? (
                      <VideoStreamView stream={tile.stream} muted={tile.isSelf} mirror={tile.isSelf} />
                    ) : (
                      <>
                        {!tile.isSelf && tile.stream && <AudioStreamView stream={tile.stream} />}
                        <div className="grid h-full w-full place-items-center">
                          <UserAvatar
                            username={tile.username}
                            src={tile.isSelf ? user.profileImage : contact?.profileImage}
                            gender={tile.isSelf ? user.gender : contact?.gender}
                            size="md"
                          />
                        </div>
                      </>
                    )}
                    <div className="absolute inset-x-2 bottom-2 flex items-center justify-between rounded-lg bg-black/60 px-2 py-1 text-[10px] text-white">
                      <span className="truncate font-medium">{tile.username}</span>
                      {!tile.audio && <MicOff className="h-3 w-3 text-rose-400" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : isVoiceOnly ? (
          <div className="grid flex-1 place-items-center">
            <div className="grid w-full max-w-2xl grid-cols-2 gap-4 sm:grid-cols-3">
              {participantTiles.map(tile => {
                const contact = contactById.get(tile.userId);
                return (
                  <div
                    key={tile.key}
                    className="flex flex-col items-center gap-3 rounded-[12px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-5 text-center"
                  >
                    <div className={`rounded-full p-1 ${tile.audio ? 'ring-2 ring-[var(--gz-accent-1)]' : 'opacity-65'}`}>
                      <UserAvatar
                        username={tile.username}
                        src={tile.isSelf ? user.profileImage : contact?.profileImage}
                        gender={tile.isSelf ? user.gender : contact?.gender}
                        size="lg"
                      />
                    </div>
                    {!tile.isSelf && tile.stream && <AudioStreamView stream={tile.stream} />}
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">{tile.username}</p>
                      <p className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                        {!tile.isSelf && peerIceStates[tile.userId] === 'new'
                          ? 'Signaling…'
                          : !tile.isSelf && peerIceStates[tile.userId] === 'checking'
                            ? 'ICE checking…'
                            : !tile.isSelf && peerIceStates[tile.userId] === 'failed'
                              ? 'NAT blocked'
                              : tile.audio
                                ? 'Speaking / Live'
                                : 'Muted'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Video Room (Screen Share Stage + 2-Person Spotlight or Adaptive Grid) */
          <div className="flex flex-1 flex-col gap-3">
            {(screenStream || activeScreenPeer) && (
              <div className="relative aspect-video w-full overflow-hidden rounded-[12px] border border-[var(--gz-accent-border)] bg-black">
                <VideoStreamView
                  stream={screenStream || (activeScreenPeer ? remoteStreams[activeScreenPeer.userId] : null)}
                  muted={Boolean(screenStream)}
                  className="object-contain bg-black"
                />
              </div>
            )}
            <div
              className={`grid flex-1 gap-3 ${
                isTwoPersonSpotlight
                  ? 'grid-cols-1 items-center sm:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {participantTiles.map(tile => {
                const contact = contactById.get(tile.userId);
                return (
                  <div
                    key={tile.key}
                    className={`relative overflow-hidden rounded-[12px] border ${
                      isTwoPersonSpotlight
                        ? 'border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] shadow-[0_0_24px_var(--gz-accent-glow)]'
                        : 'border-[var(--gz-border)] bg-[var(--gz-surface)]'
                    } ${ASPECT_CLASSES[aspectRatio]}`}
                  >
                    {tile.video && tile.stream ? (
                      <VideoStreamView stream={tile.stream} muted={tile.isSelf} mirror={tile.isSelf} />
                    ) : (
                      <>
                        {!tile.isSelf && tile.stream && <AudioStreamView stream={tile.stream} />}
                        <div className="grid h-full w-full place-items-center bg-[var(--gz-surface-2)]">
                          <UserAvatar
                            username={tile.username}
                            src={tile.isSelf ? user.profileImage : contact?.profileImage}
                            gender={tile.isSelf ? user.gender : contact?.gender}
                            size="lg"
                          />
                        </div>
                      </>
                    )}
                    <div className="absolute inset-x-3 bottom-3 flex items-center justify-between rounded-xl bg-black/65 px-3 py-1.5 text-xs text-white">
                      <span className="flex items-center gap-1.5 truncate font-medium">
                        <Users className="h-3 w-3 text-[var(--gz-accent-3)]" />
                        {tile.username}
                        {!tile.isSelf && peerIceStates[tile.userId] === 'new' && (
                          <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] text-white/85">Signaling…</span>
                        )}
                        {!tile.isSelf && peerIceStates[tile.userId] === 'checking' && (
                          <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] text-white/85">ICE checking…</span>
                        )}
                        {!tile.isSelf && peerIceStates[tile.userId] === 'failed' && (
                          <span className="rounded bg-rose-500/30 px-1.5 py-0.5 text-[9px] text-rose-200">NAT blocked</span>
                        )}
                      </span>
                      <span className="flex items-center gap-1.5">
                        {!tile.audio && <MicOff className="h-3.5 w-3.5 text-rose-400" />}
                        {!tile.video && <CameraOff className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Compact Live Controls (Gear + Mic + Cam) & Full-Width Message Input */}
      <footer className="chat-footer-dock relative flex items-center gap-2 px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 sm:px-4 sm:pb-2">
        <div className="relative flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGearMenuOpen(open => !open)}
            aria-label="Room menu"
            aria-expanded={gearMenuOpen}
            title="Room controls, joined users & navigation"
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border transition-colors ${
              gearMenuOpen
                ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]'
                : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]'
            }`}
          >
            <Settings className={`h-4 w-4 transition-transform duration-200 ${gearMenuOpen ? 'rotate-45' : ''}`} />
          </button>

          {gearMenuOpen && (
            <>
              <button
                type="button"
                aria-label="Close room menu"
                onClick={() => setGearMenuOpen(false)}
                className="fixed inset-0 z-20 cursor-default bg-transparent"
              />
              <div
                role="menu"
                aria-label="Room controls"
                className="ios-glass-popover absolute bottom-12 left-0 z-30 w-64 space-y-3 rounded-[11px] p-2.5 shadow-2xl"
              >
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--success)]">
                    <Users className="h-3 w-3" />
                    Joined ({participantTiles.length})
                  </p>
                  <div className="max-h-28 space-y-1 overflow-y-auto pr-0.5">
                    {participantTiles.map(tile => {
                      const contact = contactById.get(tile.userId);
                      return (
                        <div
                          key={tile.key}
                          className="flex items-center gap-2 rounded-[8px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--foreground)]"
                        >
                          <UserAvatar
                            username={tile.username}
                            src={tile.isSelf ? user.profileImage : contact?.profileImage}
                            gender={tile.isSelf ? user.gender : contact?.gender}
                            size="xxs"
                          />
                          <span className="min-w-0 flex-1 truncate">{tile.username}</span>
                          {!tile.audio && <MicOff className="h-3 w-3 shrink-0 text-rose-400" />}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {!isVoiceOnly && (
                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--gz-muted)]">
                      Aspect ratio
                    </p>
                    <div className="grid grid-cols-4 gap-1 rounded-[9px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-1" role="group" aria-label="Video aspect ratio">
                      {(['16:9', '4:3', '1:1', '9:16'] as const).map(ratio => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => setAspectRatio(ratio)}
                          className={`rounded-[6px] py-1 text-[10px] font-semibold transition-colors ${
                            aspectRatio === ratio
                              ? 'ios-send-btn'
                              : 'text-[var(--gz-muted)] hover:text-[var(--foreground)]'
                          }`}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 border-t border-[var(--gz-border)] pt-2.5">
                  {!isVoiceOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setGearMenuOpen(false);
                        void toggleScreenShare();
                      }}
                      className={`flex w-full items-center gap-2 rounded-[8px] border px-2.5 py-2 text-xs font-medium transition-colors ${
                        screenOn
                          ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]'
                          : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]'
                      }`}
                    >
                      <MonitorUp className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
                      <span>{screenOn ? 'Stop screen share' : 'Share screen'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      toggleWhiteboard(!whiteboardOpen);
                      setGearMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-[8px] border px-2.5 py-2 text-xs font-medium transition-colors ${
                      whiteboardOpen
                        ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]'
                        : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]'
                    }`}
                  >
                    <PenTool className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
                    <span>{whiteboardOpen ? 'Hide Whiteboard' : 'Open Whiteboard'}</span>
                  </button>

                  {onShareRoom && (
                    <button
                      type="button"
                      onClick={() => {
                        onShareRoom();
                        setGearMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-[8px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]"
                    >
                      {copiedLink ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Share2 className="h-3.5 w-3.5 text-[var(--accent-text)]" />}
                      <span>{copiedLink ? 'Link copied' : 'Share room link'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setGearMenuOpen(false);
                      onOpenSidebar();
                    }}
                    className="flex w-full items-center gap-2 rounded-[8px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)] lg:hidden"
                  >
                    <UserPlus className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
                    <span>Invite people</span>
                  </button>

                  <Link
                    href="/chat"
                    onClick={() => setGearMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-[8px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
                    <span>Chat page</span>
                  </Link>

                  {room.canManage && (
                    <button
                      type="button"
                      onClick={() => {
                        setGearMenuOpen(false);
                        onOpenSettings();
                      }}
                      className="flex w-full items-center gap-2 rounded-[8px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]"
                    >
                      <Settings className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
                      <span>Room settings</span>
                    </button>
                  )}

                  {onDeleteRoom && (
                    <button
                      type="button"
                      onClick={() => {
                        setGearMenuOpen(false);
                        sendWs({ type: 'live:leave', roomId: room.id });
                        onDeleteRoom();
                      }}
                      className="flex w-full items-center gap-2 rounded-[8px] border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-2.5 py-2 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger)]/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete / Leave room</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={toggleMic}
            aria-label={micOn ? 'Mute mic' : 'Unmute mic'}
            title={micOn ? 'Mute mic' : 'Unmute mic'}
            className={`grid h-9 w-9 place-items-center rounded-[9px] border transition-colors ${
              micOn
                ? 'border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]'
                : 'border-[var(--danger)]/45 bg-[var(--danger)]/15 text-[var(--danger)]'
            }`}
          >
            {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          </button>

          {!isVoiceOnly && (
            <button
              type="button"
              onClick={() => void toggleCam()}
              aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
              title={camOn ? 'Turn camera off' : 'Turn camera on'}
              className={`grid h-9 w-9 place-items-center rounded-[9px] border transition-colors ${
                camOn
                  ? 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]'
                  : 'border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] text-[var(--gz-accent-3)]'
              }`}
            >
              {camOn ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4" />}
            </button>
          )}
        </div>

        {/* Full-Width Ephemeral Bubble Message Input */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <form
            onSubmit={e => {
              e.preventDefault();
              sendBubble(bubbleDraft);
            }}
            className="gz-accent-ring flex h-9 min-w-0 flex-1 items-center gap-1.5 rounded-[9px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 transition-colors"
          >
            <input
              value={bubbleDraft}
              onChange={e => setBubbleDraft(e.target.value)}
              placeholder={isWatchParty ? 'Message or paste YouTube link…' : 'Say something…'}
              maxLength={200}
              className="no-inner-focus min-w-0 flex-1 !bg-transparent text-xs text-[var(--foreground)] outline-none placeholder:text-[var(--gz-muted)]"
            />
            <button
              type="submit"
              disabled={!bubbleDraft.trim()}
              className="ios-send-btn grid h-7 w-7 shrink-0 place-items-center rounded-[7px] disabled:opacity-40"
              aria-label="Send live bubble"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>

          <div className="hidden items-center gap-1 xl:flex">
            {REACTION_EMOJIS.map(emoji => (
              <button
                key={emoji}
                type="button"
                onClick={() => sendBubble(emoji, emoji)}
                className="grid h-9 w-9 place-items-center rounded-[9px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-xs transition-colors hover:border-[var(--gz-accent-border)] hover:bg-[var(--gz-accent-soft)]"
                title={`Send ${emoji} reaction`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </section>
  );
}
