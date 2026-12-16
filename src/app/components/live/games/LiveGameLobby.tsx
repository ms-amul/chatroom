'use client';

import { Crown, Dices, Layers, Play, Rocket, Share2, Sparkles, UserPlus, Users } from 'lucide-react';
import type { LiveGameMode } from '../LiveGameWorkspace';

interface LobbyPlayer {
  userId: string;
  username: string;
}

const GAME_LOBBY_META: Record<
  LiveGameMode,
  {
    title: string;
    subtitle: string;
    maxPlayers: number;
    Icon: typeof Layers;
    accentClass: string;
    ruleNote: string;
  }
> = {
  uno: {
    title: 'Full UNO',
    subtitle: 'Wild +4, Reverse, Skip & UNO! Catch penalty',
    maxPlayers: 6,
    Icon: Layers,
    accentClass: 'text-rose-400 bg-rose-500/15 border-rose-400/30',
    ruleNote: 'Random starting color & 7 cards each are dealt automatically on start.',
  },
  ludo: {
    title: 'Classic Ludo',
    subtitle: 'Safe stars, captures & race all 4 tokens home',
    maxPlayers: 4,
    Icon: Dices,
    accentClass: 'text-emerald-400 bg-emerald-500/15 border-emerald-400/30',
    ruleNote: 'Roll 6 to unlock from yard · Safe star tiles shield your tokens.',
  },
  snakes: {
    title: 'Snakes & Ladders',
    subtitle: 'Climb ladders, dodge serpents & reach 100 exact',
    maxPlayers: 4,
    Icon: Sparkles,
    accentClass: 'text-amber-400 bg-amber-500/15 border-amber-400/30',
    ruleNote: 'Bonus roll on 6 · Land on 100 exactly to claim the crown.',
  },
  space: {
    title: 'Space Shuttle Fighter',
    subtitle: 'Real-time multi-pilot laser dogfight arena',
    maxPlayers: 4,
    Icon: Rocket,
    accentClass: 'text-sky-400 bg-sky-500/15 border-sky-400/30',
    ruleNote: 'Move, boost & fire lasers — outlast rival pilots in the arena.',
  },
};

const SEAT_AVATAR_TINTS = [
  'bg-violet-500/18 text-violet-500 border-violet-500/35',
  'bg-sky-500/18 text-sky-500 border-sky-500/35',
  'bg-emerald-500/18 text-emerald-500 border-emerald-500/35',
  'bg-rose-500/18 text-rose-500 border-rose-500/35',
  'bg-amber-500/18 text-amber-500 border-amber-500/35',
  'bg-indigo-500/18 text-indigo-500 border-indigo-500/35',
];

export default function LiveGameLobby({
  gameMode,
  players,
  currentUserId,
  hostUserId,
  onStartMatch,
  onOpenInvite,
  onShareRoom,
}: {
  gameMode: LiveGameMode;
  players: LobbyPlayer[];
  currentUserId: string;
  hostUserId: string;
  onStartMatch: () => void;
  onOpenInvite: () => void;
  onShareRoom: () => void;
}) {
  const meta = GAME_LOBBY_META[gameMode];
  const { Icon } = meta;
  const visiblePlayers = players.slice(0, meta.maxPlayers);
  const isHost = hostUserId === currentUserId;
  const hostName = players.find(p => p.userId === hostUserId)?.username || 'Host';
  const canStart = visiblePlayers.length >= 2;
  const openSlots = Math.max(0, Math.min(meta.maxPlayers, 2) - visiblePlayers.length);

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-3 sm:p-6">
      <div className="ios-glass-panel w-full max-w-md rounded-3xl p-4 sm:p-6">
        {/* Header */}
        <div className="flex items-start gap-3">
          <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl border ${meta.accentClass}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold tracking-tight text-[var(--foreground)]">{meta.title}</h2>
              <span className="ios-glass-chip rounded-full px-2 py-0.5 text-[10px] font-semibold">
                {visiblePlayers.length}/{meta.maxPlayers} Joined
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--gz-muted)]">{meta.subtitle}</p>
          </div>
        </div>

        {/* Rule / UNO Starting Color Info */}
        <div className="mt-3.5 flex items-center gap-2.5 rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 py-2">
          {gameMode === 'uno' && (
            <div className="flex shrink-0 items-center gap-1" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            </div>
          )}
          <p className="text-[11px] leading-relaxed text-[var(--gz-muted)]">{meta.ruleNote}</p>
        </div>

        {/* Joined Players Roster */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--gz-muted)]">
              <Users className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
              Players in Lobby
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--success)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)] animate-pulse" />
              Live sync
            </span>
          </div>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {visiblePlayers.map((player, idx) => {
              const isPlayerHost = player.userId === hostUserId;
              const isMe = player.userId === currentUserId;
              const tint = SEAT_AVATAR_TINTS[idx % SEAT_AVATAR_TINTS.length];
              return (
                <div
                  key={player.userId}
                  className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2 ${
                    isMe
                      ? 'border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)]'
                      : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)]'
                  }`}
                >
                  <div
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border text-xs font-bold uppercase ${tint}`}
                  >
                    {player.username.slice(0, 2)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="truncate text-xs font-semibold text-[var(--foreground)]">
                        {player.username}
                      </span>
                      {isMe && <span className="text-[10px] text-[var(--gz-muted)]">(You)</span>}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[10px] text-[var(--gz-muted)]">
                      {isPlayerHost ? (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--warning)]">
                          <Crown className="h-2.5 w-2.5" /> Host
                        </span>
                      ) : (
                        <span className="text-[var(--success)]">Joined · Ready</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {Array.from({ length: openSlots }).map((_, idx) => (
              <div
                key={`slot-${idx}`}
                className="flex items-center gap-2.5 rounded-2xl border border-dashed border-[var(--gz-border)] px-3 py-2 opacity-65"
              >
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-dashed border-[var(--gz-border)] text-[10px] text-[var(--gz-muted)]">
                  ?
                </div>
                <span className="text-xs text-[var(--gz-muted)]">Waiting for player…</span>
              </div>
            ))}
          </div>
        </div>

        {/* Lobby Actions */}
        <div className="mt-4 flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenInvite}
              className="ios-glass-tile flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--gz-accent-border)]"
            >
              <UserPlus className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
              Invite Friends
            </button>
            <button
              type="button"
              onClick={onShareRoom}
              className="ios-glass-tile flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--gz-accent-border)]"
            >
              <Share2 className="h-3.5 w-3.5 text-sky-400" />
              Share Link
            </button>
          </div>

          {isHost ? (
            <button
              type="button"
              disabled={!canStart}
              onClick={onStartMatch}
              className="ios-send-btn flex h-10 w-full items-center justify-center gap-2 rounded-2xl px-4 text-xs font-bold transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {canStart ? `Start Match (${visiblePlayers.length} Players)` : 'Waiting for at least 2 players'}
            </button>
          ) : (
            <div className="flex h-10 items-center justify-center gap-2 rounded-2xl border border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] px-4 text-xs font-semibold text-[var(--foreground)]">
              <span className="h-2 w-2 rounded-full bg-[var(--gz-accent-1)] animate-ping" />
              <span>Waiting for {hostName} to start the match…</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
