'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  Camera,
  CameraOff,
  Check,
  MessageCircle,
  Mic,
  MicOff,
  MonitorUp,
  PenTool,
  Send,
  Settings,
  Share2,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import UserAvatar from '@/app/components/UserAvatar';
import CollaborativeWhiteboard, { type WhiteboardEvent } from './CollaborativeWhiteboard';
import { youtubeVideoId, type ChatRoomInfo, type Contact } from './types';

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
  ],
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
  | { type: 'wb:event'; roomId: string; fromUserId: string; event: WhiteboardEvent };

interface LiveRoomWorkspaceProps {
  room: ChatRoomInfo;
  user: ChatroomUser;
  contacts: Contact[];
  socket: WebSocket | null;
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
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
  }, [stream]);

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
  }, [stream]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
});

export default function LiveRoomWorkspace({
  room,
  user,
  contacts,
  socket,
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
  const [watchStatusNote, setWatchStatusNote] = useState('');

  const [bubbleDraft, setBubbleDraft] = useState('');
  const [bubbles, setBubbles] = useState<LiveBubbleItem[]>([]);
  const [spotlightEffect, setSpotlightEffect] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState('');

  const pcMapRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const selfSocketIdRef = useRef<string | null>(null);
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
      let data: { event?: string; info?: { currentTime?: number } } | null = null;
      try {
        data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (!data) return;
      if (data.event === 'infoDelivery' && typeof data.info?.currentTime === 'number') {
        watchTimeRef.current = data.info.currentTime;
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
    },
    [socket]
  );

  const pushEphemeralBubble = useCallback((bubble: LiveBubbleItem) => {
    setBubbles(current => [...current.slice(-10), bubble]);
    window.setTimeout(() => {
      setBubbles(current => current.filter(item => item.id !== bubble.id));
    }, 5200);
  }, []);

  const replaceOutgoingTracks = useCallback(
    (nextStream: MediaStream | null) => {
      const audioTrack = nextStream?.getAudioTracks()[0] || null;
      const videoTrack = screenStreamRef.current?.getVideoTracks()[0] || nextStream?.getVideoTracks()[0] || null;

      for (const [remoteSocketId, pc] of pcMapRef.current.entries()) {
        const senders = pc.getSenders();
        const audioSender = senders.find(s => s.track?.kind === 'audio');
        const videoSender = senders.find(s => s.track?.kind === 'video');
        let needsOffer = false;

        if (audioSender) {
          void audioSender.replaceTrack(audioTrack);
        } else if (audioTrack && nextStream) {
          pc.addTrack(audioTrack, nextStream);
          needsOffer = true;
        }
        if (videoSender) {
          void videoSender.replaceTrack(videoTrack);
        } else if (videoTrack && (screenStreamRef.current || nextStream)) {
          pc.addTrack(videoTrack, (screenStreamRef.current || nextStream)!);
          needsOffer = true;
        }

        if (needsOffer) {
          void (async () => {
            try {
              if (pc.signalingState !== 'stable') return;
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              sendWs({
                type: 'rtc:signal',
                roomId: room.id,
                targetSocketId: remoteSocketId,
                signal: { type: 'offer', sdp: pc.localDescription! },
              });
            } catch {
              // Ignore transient negotiation race.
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
    (remoteSocketId: string, shouldOffer: boolean) => {
      const existing = pcMapRef.current.get(remoteSocketId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_ICE_SERVERS);
      pcMapRef.current.set(remoteSocketId, pc);

      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach(track => pc.addTrack(track, stream));
      }
      const screen = screenStreamRef.current;
      if (screen) {
        const screenTrack = screen.getVideoTracks()[0];
        if (screenTrack) {
          const videoSender = pc.getSenders().find(s => s.track?.kind === 'video');
          if (videoSender) void videoSender.replaceTrack(screenTrack);
          else pc.addTrack(screenTrack, screen);
        }
      }

      pc.onicecandidate = event => {
        if (event.candidate) {
          sendWs({
            type: 'rtc:signal',
            roomId: room.id,
            targetSocketId: remoteSocketId,
            signal: { type: 'ice', candidate: event.candidate.toJSON() },
          });
        }
      };

      pc.ontrack = event => {
        const inbound = event.streams[0];
        if (inbound) {
          setRemoteStreams(current => ({ ...current, [remoteSocketId]: inbound }));
          return;
        }
        setRemoteStreams(current => {
          const existingStream = current[remoteSocketId] || new MediaStream();
          if (!existingStream.getTracks().some(t => t.id === event.track.id)) {
            existingStream.addTrack(event.track);
          }
          return { ...current, [remoteSocketId]: existingStream };
        });
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          pcMapRef.current.delete(remoteSocketId);
          setRemoteStreams(current => {
            const copy = { ...current };
            delete copy[remoteSocketId];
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
              targetSocketId: remoteSocketId,
              signal: { type: 'offer', sdp: pc.localDescription! },
            });
          } catch {
            // Ignore negotiation race; peer will retry if needed.
          }
        })();
      }

      return pc;
    },
    [room.id, sendWs]
  );

  // Join / leave live signaling room
  useEffect(() => {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    sendWs({
      type: 'live:join',
      roomId: room.id,
      audio: micOn,
      video: camOn,
      screen: screenOn,
    });
    const pcMap = pcMapRef.current;
    return () => {
      sendWs({ type: 'live:leave', roomId: room.id });
      for (const pc of pcMap.values()) pc.close();
      pcMap.clear();
      setPeers([]);
      setRemoteStreams({});
    };
    // Only re-join when room.id or socket instance changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id, socket]);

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
          const shouldOffer = evt.selfSocketId < peer.socketId;
          createPeerConnection(peer.socketId, shouldOffer);
        }
        return;
      }

      if (evt.type === 'live:peer-joined') {
        setPeers(current => (current.some(p => p.socketId === evt.peer.socketId) ? current : [...current, evt.peer]));
        const mySocket = selfSocketIdRef.current;
        const shouldOffer = Boolean(mySocket && mySocket < evt.peer.socketId);
        createPeerConnection(evt.peer.socketId, shouldOffer);
        return;
      }

      if (evt.type === 'live:peer-left') {
        setPeers(current => current.filter(p => p.socketId !== evt.socketId));
        const pc = pcMapRef.current.get(evt.socketId);
        if (pc) {
          pc.close();
          pcMapRef.current.delete(evt.socketId);
        }
        setRemoteStreams(current => {
          const copy = { ...current };
          delete copy[evt.socketId];
          return copy;
        });
        return;
      }

      if (evt.type === 'live:state') {
        setPeers(current => current.map(p => (p.socketId === evt.peer.socketId ? evt.peer : p)));
        return;
      }

      if (evt.type === 'rtc:signal') {
        const pc = createPeerConnection(evt.fromSocketId, false);
        void (async () => {
          try {
            if (evt.signal.type === 'offer' && evt.signal.sdp) {
              if (pc.signalingState !== 'stable') {
                await pc.setLocalDescription({ type: 'rollback' });
              }
              await pc.setRemoteDescription(new RTCSessionDescription(evt.signal.sdp));
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              sendWs({
                type: 'rtc:signal',
                roomId: room.id,
                targetSocketId: evt.fromSocketId,
                signal: { type: 'answer', sdp: pc.localDescription! },
              });
            } else if (evt.signal.type === 'answer' && evt.signal.sdp) {
              if (pc.signalingState === 'have-local-offer') {
                await pc.setRemoteDescription(new RTCSessionDescription(evt.signal.sdp));
              }
            } else if (evt.signal.type === 'ice' && evt.signal.candidate) {
              await pc.addIceCandidate(new RTCIceCandidate(evt.signal.candidate));
            }
          } catch {
            // Ignore transient ICE/SDP races.
          }
        })();
        return;
      }

      if (evt.type === 'watch:sync') {
        const shouldPlay = evt.sync.action !== 'pause';
        const syncedTime =
          typeof evt.sync.time === 'number'
            ? shouldPlay
              ? evt.sync.time + Math.min(2, Math.max(0, (Date.now() - evt.sync.updatedAt) / 1000))
              : evt.sync.time
            : undefined;
        if (evt.sync.videoId !== watchVideoIdRef.current) {
          pendingSyncRef.current = { playing: shouldPlay, time: syncedTime };
          watchTimeRef.current = syncedTime ?? 0;
          setWatchVideoId(evt.sync.videoId);
        } else {
          if (typeof syncedTime === 'number') {
            watchTimeRef.current = syncedTime;
            sendYtCommand('seekTo', [syncedTime, true]);
          }
          sendYtCommand(shouldPlay ? 'playVideo' : 'pauseVideo');
        }
        setWatchPlaying(shouldPlay);
        setWatchStatusNote(`${evt.fromUsername} ${evt.sync.action === 'pause' ? 'paused' : 'synced'} video`);
        window.setTimeout(() => setWatchStatusNote(''), 3000);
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
      }
    };

    socket.addEventListener('message', onMessage);
    return () => {
      socket.removeEventListener('message', onMessage);
    };
  }, [createPeerConnection, pushEphemeralBubble, room.id, sendWs, sendYtCommand, socket]);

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
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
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
    } catch {
      // User cancelled screen share picker.
    }
  };

  const sendBubble = (text: string, emoji?: string) => {
    const clean = text.trim();
    if (!clean && !emoji) return;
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
    watchTimeRef.current = 0;
    pendingSyncRef.current = { playing: true, time: 0 };
    setWatchVideoId(id);
    setWatchPlaying(true);
    setYoutubeUrlInput('');
    sendWs({
      type: 'watch:sync',
      roomId: room.id,
      sync: { action: 'load', videoId: id, time: 0, updatedAt: Date.now() },
    });
  };

  const activeScreenPeer = peers.find(p => p.screen && remoteStreams[p.socketId]);
  const totalParticipants = 1 + peers.length;
  const isTwoPersonSpotlight = room.roomType === 'video' && totalParticipants === 2 && !whiteboardOpen;

  const participantTiles = [
    {
      key: selfSocketId || 'self',
      userId: user.id,
      username: `${user.username} (You)`,
      isSelf: true,
      audio: micOn,
      video: camOn,
      stream: localStream,
    },
    ...peers.map(p => ({
      key: p.socketId,
      userId: p.userId,
      username: p.username,
      isSelf: false,
      audio: p.audio,
      video: p.video,
      stream: remoteStreams[p.socketId] || null,
    })),
  ];

  return (
    <section className="relative flex flex-1 flex-col overflow-hidden bg-[var(--background)]">
      {/* Minimal Top-Left Gear Control */}
      <div className="pointer-events-none absolute left-2.5 top-2.5 z-30 flex items-center gap-2 sm:left-3.5 sm:top-3">
        <div className="pointer-events-auto relative">
          <button
            type="button"
            onClick={() => setGearMenuOpen(open => !open)}
            aria-label="Room menu"
            aria-expanded={gearMenuOpen}
            title="Room controls, joined users & navigation"
            className="ios-glass-pill grid h-9 w-9 place-items-center rounded-full text-[var(--foreground)] transition-colors hover:text-[var(--gz-accent-3)]"
          >
            <Settings className={`h-4 w-4 transition-transform duration-200 ${gearMenuOpen ? 'rotate-45 text-[var(--gz-accent-3)]' : ''}`} />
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
                className="ios-glass-popover absolute left-0 top-11 z-30 w-64 space-y-3 rounded-2xl p-3 shadow-2xl"
              >
                {/* Joined Users */}
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                    <Users className="h-3 w-3" />
                    Joined ({participantTiles.length})
                  </p>
                  <div className="max-h-28 space-y-1 overflow-y-auto pr-0.5">
                    {participantTiles.map(tile => {
                      const contact = contactById.get(tile.userId);
                      return (
                        <div
                          key={tile.key}
                          className="flex items-center gap-2 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--foreground)]"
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

                {/* Aspect Ratio */}
                {!isVoiceOnly && (
                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--gz-muted)]">
                      Aspect ratio
                    </p>
                    <div className="grid grid-cols-4 gap-1 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-1" role="group" aria-label="Video aspect ratio">
                      {(['16:9', '4:3', '1:1', '9:16'] as const).map(ratio => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => setAspectRatio(ratio)}
                          className={`rounded-lg py-1 text-[10px] font-semibold transition-colors ${
                            aspectRatio === ratio
                              ? 'ios-send-btn text-white'
                              : 'text-[var(--gz-muted)] hover:text-[var(--foreground)]'
                          }`}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quick Actions */}
                <div className="space-y-1.5 border-t border-[var(--gz-border)] pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setWhiteboardOpen(current => !current);
                      setGearMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors ${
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
                      className="flex w-full items-center gap-2 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]"
                    >
                      {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />}
                      <span>{copiedLink ? 'Link copied' : 'Share room link'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setGearMenuOpen(false);
                      onOpenSidebar();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)] lg:hidden"
                  >
                    <UserPlus className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
                    <span>Invite people</span>
                  </button>

                  <Link
                    href="/chat"
                    onClick={() => setGearMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]"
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
                      className="flex w-full items-center gap-2 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]"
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
                      className="flex w-full items-center gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-2.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete / Leave room</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {watchStatusNote && (
          <span className="ios-glass-pill rounded-full px-2.5 py-1 text-[10px] font-medium text-[var(--gz-muted)]">
            {watchStatusNote}
          </span>
        )}
      </div>

      {mediaError && (
        <div className="border-b border-rose-500/20 bg-rose-500/10 px-4 py-1.5 pl-14 text-[11px] text-rose-200">
          {mediaError}
        </div>
      )}

      {/* Main Live Stage */}
      <div className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-3 pt-14 sm:px-4 sm:pb-4">
        {/* Floating Ephemeral Reaction/Chat Bubbles Overlay */}
        <div className="pointer-events-none fixed bottom-24 right-4 z-30 flex max-w-[260px] flex-col items-end gap-2 sm:right-6">
          {bubbles.map(bubble => (
            <div
              key={bubble.id}
              className="live-ephemeral-bubble rounded-2xl border border-[var(--gz-accent-border)] bg-[var(--gz-surface)] px-3 py-1.5 text-xs text-[var(--foreground)] shadow-lg"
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
            <div className="flex flex-col overflow-hidden rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface)]">
              <div className="flex items-center gap-1.5 border-b border-[var(--gz-border)] px-2.5 py-2">
                <form onSubmit={handleLoadYoutube} className="flex min-w-0 flex-1 items-center gap-1.5">
                  <input
                    value={youtubeUrlInput}
                    onChange={e => setYoutubeUrlInput(e.target.value)}
                    placeholder="Paste YouTube link…"
                    className="no-inner-focus gz-accent-ring h-8 min-w-0 flex-1 rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 text-xs text-[var(--foreground)] outline-none placeholder:text-[var(--gz-muted)]"
                  />
                  <button
                    type="submit"
                    className="ios-send-btn h-8 shrink-0 rounded-lg px-2.5 text-[11px] font-semibold text-white"
                  >
                    Sync
                  </button>
                </form>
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
                  className="h-8 shrink-0 rounded-lg border border-[var(--gz-border-strong)] bg-[var(--gz-surface-2)] px-2.5 text-[11px] font-semibold text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]"
                >
                  {watchPlaying ? 'Pause' : 'Play'}
                </button>
              </div>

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
                    onClose={() => setWhiteboardOpen(false)}
                  />
                ) : screenStream || activeScreenPeer ? (
                  <VideoStreamView
                    stream={screenStream || (activeScreenPeer ? remoteStreams[activeScreenPeer.socketId] : null)}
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
              onClose={() => setWhiteboardOpen(false)}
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
                    className="flex flex-col items-center gap-3 rounded-3xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-5 text-center"
                  >
                    <div className={`rounded-full p-1 ${tile.audio ? 'ring-2 ring-[var(--gz-accent-1)]' : 'opacity-65'}`}>
                      <UserAvatar
                        username={tile.username}
                        src={tile.isSelf ? user.profileImage : contact?.profileImage}
                        gender={tile.isSelf ? user.gender : contact?.gender}
                        size="lg"
                      />
                    </div>
                    {!tile.isSelf && tile.stream && (
                      <audio
                        autoPlay
                        ref={el => {
                          if (el && el.srcObject !== tile.stream) el.srcObject = tile.stream;
                        }}
                      />
                    )}
                    <div>
                      <p className="text-xs font-semibold text-[#f3edf8]">{tile.username}</p>
                      <p className="mt-0.5 text-[10px] text-[#a79ab6]">{tile.audio ? 'Speaking / Live' : 'Muted'}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Video Room (2-Person Spotlight or Adaptive Grid) */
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
                  className={`relative overflow-hidden rounded-3xl border ${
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
        )}
      </div>

      {/* Compact Live Controls & Ephemeral Bubble Input */}
      <footer className="flex items-center justify-between gap-2 border-t border-[var(--gz-border)] bg-[var(--gz-surface)] px-2.5 py-2 sm:px-4">
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleMic}
            aria-label={micOn ? 'Mute mic' : 'Unmute mic'}
            className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold transition-colors ${
              micOn
                ? 'border-white/15 bg-white/[.06] text-[#eceff8]'
                : 'border-rose-500/45 bg-rose-500/20 text-rose-300'
            }`}
          >
            {micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">{micOn ? 'Mic' : 'Muted'}</span>
          </button>

          {!isVoiceOnly && (
            <>
              <button
                type="button"
                onClick={() => void toggleCam()}
                aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
                className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold transition-colors ${
                  camOn
                    ? 'border-[var(--gz-border-strong)] bg-[var(--gz-surface-2)] text-[var(--foreground)]'
                    : 'border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] text-[var(--gz-accent-3)]'
                }`}
              >
                {camOn ? <Camera className="h-3.5 w-3.5" /> : <CameraOff className="h-3.5 w-3.5" />}
                <span className="hidden md:inline">{camOn ? 'Cam' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => void toggleScreenShare()}
                aria-label={screenOn ? 'Stop screen share' : 'Share screen'}
                className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold transition-colors ${
                  screenOn
                    ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]'
                    : 'border-[var(--gz-border-strong)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)]'
                }`}
              >
                <MonitorUp className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{screenOn ? 'Stop' : 'Screen'}</span>
              </button>
            </>
          )}
        </div>

        {/* Ephemeral Reaction & Bubble Message Input */}
        <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
          <div className="hidden items-center gap-1 lg:flex">
            {REACTION_EMOJIS.map(emoji => (
              <button
                key={emoji}
                type="button"
                onClick={() => sendBubble(emoji, emoji)}
                className="grid h-8 w-8 place-items-center rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-xs transition-colors hover:border-[var(--gz-accent-border)] hover:bg-[var(--gz-accent-soft)]"
                title={`Send ${emoji} reaction`}
              >
                {emoji}
              </button>
            ))}
          </div>

          <form
            onSubmit={e => {
              e.preventDefault();
              sendBubble(bubbleDraft);
            }}
            className="gz-accent-ring flex h-8 min-w-0 max-w-[260px] flex-1 items-center gap-1.5 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 transition-colors"
          >
            <input
              value={bubbleDraft}
              onChange={e => setBubbleDraft(e.target.value)}
              placeholder="Say something…"
              maxLength={120}
              className="no-inner-focus min-w-0 flex-1 !bg-transparent text-xs text-[var(--foreground)] outline-none placeholder:text-[var(--gz-muted)]"
            />
            <button
              type="submit"
              disabled={!bubbleDraft.trim()}
              className="ios-send-btn grid h-6 w-6 shrink-0 place-items-center rounded-lg text-white disabled:opacity-40"
              aria-label="Send live bubble"
            >
              <Send className="h-3 w-3" />
            </button>
          </form>
        </div>
      </footer>
    </section>
  );
}
