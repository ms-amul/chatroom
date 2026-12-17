'use client';

import { Crown, Dices, Flame, Layers, Minus, Play, Plus, Rocket, Settings2, Share2, Sparkles, UserPlus, Users } from 'lucide-react';
import UserAvatar from '@/app/components/UserAvatar';
import { UNO_PRESETS, normalizeUnoMaxPlayers, type UnoModeConfig, type UnoPreset } from '@/lib/liveGameInit';
import type { LiveGameMode } from '../LiveGameWorkspace';

export interface LobbyPlayer {
  userId: string;
  username: string;
  profileImage?: string | null;
  gender?: string | null;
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
    subtitle: '2–12 players · Classic, No Mercy stacking & custom chaos powers',
    maxPlayers: 12,
    Icon: Layers,
    accentClass: 'text-rose-400 bg-rose-500/15 border-rose-400/30',
    ruleNote: 'Host picks player cap (2–12), mode & powers below before starting.',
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

const UNO_MODE_DETAILS: Record<UnoPreset, { label: string; summary: string }> = {
  classic: {
    label: 'Classic UNO',
    summary: 'Standard 7-card deal. Match color or number/action, +1 draw on miss, no penalty stacking.',
  },
  no_mercy: {
    label: 'Show ’Em No Mercy',
    summary: 'Stack +2/+4/+6/+10 penalties onto rivals, 25-card knockout, 7 swaps hands & 0 rotates all hands.',
  },
  chaos: {
    label: 'Chaos Speed',
    summary: 'Fast 5-card rush: draw until playable, 20-card knockout, heavy stacking & all power cards active.',
  },
};

export default function LiveGameLobby({
  gameMode,
  players,
  currentUserId,
  hostUserId,
  unoConfig,
  onChangeUnoConfig,
  onStartMatch,
  onOpenInvite,
  onShareRoom,
}: {
  gameMode: LiveGameMode;
  players: LobbyPlayer[];
  currentUserId: string;
  hostUserId: string;
  unoConfig?: UnoModeConfig;
  onChangeUnoConfig?: (next: UnoModeConfig) => void;
  onStartMatch: () => void;
  onOpenInvite: () => void;
  onShareRoom: () => void;
}) {
  const meta = GAME_LOBBY_META[gameMode];
  const { Icon } = meta;
  const activeUno = unoConfig || UNO_PRESETS.classic;
  const effectiveMaxPlayers = gameMode === 'uno' ? normalizeUnoMaxPlayers(activeUno.maxPlayers) : meta.maxPlayers;
  const visiblePlayers = players.slice(0, effectiveMaxPlayers);
  const spectatorCount = Math.max(0, players.length - visiblePlayers.length);
  const isHost = hostUserId === currentUserId;
  const hostName = players.find(p => p.userId === hostUserId)?.username || 'Host';
  const canStart = visiblePlayers.length >= 2;
  const openSlots = Math.max(0, Math.min(effectiveMaxPlayers, 2) - visiblePlayers.length);

  const setPreset = (preset: UnoPreset) => {
    onChangeUnoConfig?.({ ...UNO_PRESETS[preset], maxPlayers: effectiveMaxPlayers });
  };

  const setUnoMaxPlayers = (nextMax: number) => {
    onChangeUnoConfig?.({ ...activeUno, maxPlayers: normalizeUnoMaxPlayers(nextMax) });
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-2.5 sm:p-5">
      <div className="ios-glass-panel w-full max-w-lg rounded-[10px] p-3.5 sm:p-5">
        {/* Header */}
        <div className="flex items-start gap-3">
          <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-[8px] border ${meta.accentClass}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold tracking-tight text-[var(--foreground)]">{meta.title}</h2>
              <span className="ios-glass-chip rounded-[6px] px-2 py-0.5 text-[10px] font-semibold">
                {visiblePlayers.length}/{effectiveMaxPlayers} Joined
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--gz-muted)]">{meta.subtitle}</p>
          </div>
        </div>
        {spectatorCount > 0 && (
          <p className="mt-2 rounded-[6px] border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-2.5 py-1 text-[10.5px] font-medium text-[var(--warning)]">
            +{spectatorCount} extra joined user{spectatorCount > 1 ? 's' : ''} will watch as spectator
            {spectatorCount > 1 ? 's' : ''} (table capped at {effectiveMaxPlayers} players).
          </p>
        )}

        {/* Rule Strip */}
        {gameMode !== 'uno' && (
          <div className="mt-3 flex items-center gap-2.5 rounded-[8px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 py-2">
            <p className="text-[11px] leading-relaxed text-[var(--gz-muted)]">{meta.ruleNote}</p>
          </div>
        )}

        {/* Host UNO Mode & Power Settings */}
        {gameMode === 'uno' && (
          <div className="mt-3 space-y-2.5 rounded-[8px] border border-[var(--gz-accent-border)] bg-[var(--surface-secondary)] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent-text)]">
                <Settings2 className="h-3.5 w-3.5" />
                UNO Rules &amp; Powers
              </span>
              <span className="rounded-[5px] border border-[var(--glass-border)] bg-[var(--surface-primary)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                {activeUno.startingHandSize} cards start
              </span>
            </div>

            {/* Active Mode Banner explaining what the selected mode does */}
            <div className="rounded-[7px] border border-[var(--accent-border)] bg-[var(--surface-primary)] px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                  {activeUno.preset === 'no_mercy' && <Flame className="h-3.5 w-3.5 text-[var(--danger)]" />}
                  {UNO_MODE_DETAILS[activeUno.preset].label}
                </span>
                <span className="rounded-[5px] bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                  2–{effectiveMaxPlayers} Players
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {UNO_MODE_DETAILS[activeUno.preset].summary}
              </p>
            </div>

            {isHost && (
              <>
                {/* Preset Modes */}
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    ['classic', 'Classic'],
                    ['no_mercy', 'No Mercy'],
                    ['chaos', 'Chaos Speed'],
                  ] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPreset(key)}
                      className={`h-8 rounded-[7px] border text-[11px] font-semibold transition-colors ${
                        activeUno.preset === key
                          ? 'border-[var(--accent)] bg-[var(--cta-bg)] text-[var(--cta-text)]'
                          : 'border-[var(--glass-border)] bg-[var(--surface-primary)] text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Max Players */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-primary)] px-2.5 py-1.5">
                  <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                    Table cap <span className="font-normal text-[var(--text-muted)]">(2–12)</span>
                  </span>
                  <div className="flex items-center gap-1">
                    {([2, 4, 6, 8, 12] as const).map(presetCap => (
                      <button
                        key={presetCap}
                        type="button"
                        onClick={() => setUnoMaxPlayers(presetCap)}
                        className={`hidden h-6 min-w-[24px] rounded-[5px] px-1.5 text-[10px] font-bold transition-colors sm:inline-flex sm:items-center sm:justify-center ${
                          effectiveMaxPlayers === presetCap
                            ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]'
                            : 'border border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:border-[var(--accent-border)]'
                        }`}
                      >
                        {presetCap}
                      </button>
                    ))}
                    <div className="ml-1 flex items-center gap-1 rounded-[5px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-1 py-0.5">
                      <button
                        type="button"
                        aria-label="Decrease max players"
                        disabled={effectiveMaxPlayers <= 2}
                        onClick={() => setUnoMaxPlayers(effectiveMaxPlayers - 1)}
                        className="grid h-5 w-5 place-items-center rounded-[4px] text-[var(--text-primary)] hover:bg-[var(--surface-primary)] disabled:opacity-35"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="min-w-[28px] text-center text-[11px] font-extrabold text-[var(--accent-text)]">
                        {effectiveMaxPlayers}P
                      </span>
                      <button
                        type="button"
                        aria-label="Increase max players"
                        disabled={effectiveMaxPlayers >= 12}
                        onClick={() => setUnoMaxPlayers(effectiveMaxPlayers + 1)}
                        className="grid h-5 w-5 place-items-center rounded-[4px] text-[var(--text-primary)] hover:bg-[var(--surface-primary)] disabled:opacity-35"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Clear Rule Breakdown / Toggles */}
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {[
                {
                  key: 'stacking',
                  title: 'Draw Stacking',
                  desc: 'Pass +2/+4/+6/+10 penalties onto the next player',
                  active: activeUno.stacking,
                  onToggle: () => onChangeUnoConfig?.({ ...activeUno, stacking: !activeUno.stacking }),
                },
                {
                  key: 'mercy',
                  title: activeUno.mercyLimit > 0 ? `Mercy KO (${activeUno.mercyLimit})` : 'Mercy KO',
                  desc: activeUno.mercyLimit > 0 ? `Hold ${activeUno.mercyLimit}+ cards to get knocked out` : 'Unlimited hand size (no KO limit)',
                  active: activeUno.mercyLimit > 0,
                  onToggle: () =>
                    onChangeUnoConfig?.({
                      ...activeUno,
                      mercyLimit: activeUno.mercyLimit > 0 ? 0 : 25,
                    }),
                },
                {
                  key: 'sevenZero',
                  title: '7-Swap & 0-Rotate',
                  desc: 'Play 7 to swap hands · 0 rotates all hands',
                  active: activeUno.sevenZero,
                  onToggle: () => onChangeUnoConfig?.({ ...activeUno, sevenZero: !activeUno.sevenZero }),
                },
                {
                  key: 'powerCards',
                  title: 'Power Cards',
                  desc: 'Includes +6, +10, Skip All & Drop All',
                  active: activeUno.powerCards,
                  onToggle: () => onChangeUnoConfig?.({ ...activeUno, powerCards: !activeUno.powerCards }),
                },
                {
                  key: 'drawUntilPlayable',
                  title: 'Draw Until Playable',
                  desc: 'Keep drawing on a miss until a card fits',
                  active: activeUno.drawUntilPlayable,
                  onToggle: () =>
                    onChangeUnoConfig?.({ ...activeUno, drawUntilPlayable: !activeUno.drawUntilPlayable }),
                },
              ].map(rule => {
                const body = (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--text-primary)]">{rule.title}</span>
                      <span
                        className={`shrink-0 rounded-[4px] px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                          rule.active
                            ? 'bg-[var(--success)]/18 text-[var(--success)]'
                            : 'bg-[var(--surface-secondary)] text-[var(--text-muted)]'
                        }`}
                      >
                        {rule.active ? 'On' : 'Off'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] leading-snug text-[var(--text-muted)]">{rule.desc}</p>
                  </>
                );
                return isHost ? (
                  <button
                    key={rule.key}
                    type="button"
                    aria-pressed={rule.active}
                    onClick={rule.onToggle}
                    className={`flex flex-col rounded-[7px] border px-2.5 py-2 text-left transition-colors ${
                      rule.active
                        ? 'border-[var(--accent-border)] bg-[var(--surface-primary)]'
                        : 'border-[var(--glass-border)] bg-[var(--surface-primary)]/60 opacity-75 hover:opacity-100'
                    }`}
                  >
                    {body}
                  </button>
                ) : (
                  <div
                    key={rule.key}
                    className={`flex flex-col rounded-[7px] border px-2.5 py-2 ${
                      rule.active
                        ? 'border-[var(--accent-border)] bg-[var(--surface-primary)]'
                        : 'border-[var(--glass-border)] bg-[var(--surface-primary)]/50 opacity-65'
                    }`}
                  >
                    {body}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Joined Players Roster with compact PFPs */}
        <div className="mt-3.5">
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

          <div
            className={`grid max-h-56 gap-1.5 overflow-y-auto pr-0.5 ${
              effectiveMaxPlayers > 6 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {visiblePlayers.map(player => {
              const isPlayerHost = player.userId === hostUserId;
              const isMe = player.userId === currentUserId;
              return (
                <div
                  key={player.userId}
                  className={`flex items-center gap-2 rounded-[7px] border px-2.5 py-2 ${
                    isMe
                      ? 'border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)]'
                      : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)]'
                  }`}
                >
                  <UserAvatar
                    username={player.username}
                    src={player.profileImage}
                    gender={player.gender}
                    size="xs"
                  />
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
                className="flex items-center gap-2 rounded-[7px] border border-dashed border-[var(--gz-border)] px-2.5 py-2 opacity-65"
              >
                <div className="grid h-6 w-6 shrink-0 place-items-center rounded-[6px] border border-dashed border-[var(--gz-border)] text-[10px] text-[var(--gz-muted)]">
                  ?
                </div>
                <span className="text-xs text-[var(--gz-muted)]">Waiting for player…</span>
              </div>
            ))}
          </div>
          {spectatorCount > 0 && (
            <p className="mt-1.5 text-[10px] font-medium text-[var(--warning)]">
              +{spectatorCount} extra joined user{spectatorCount > 1 ? 's' : ''} will watch as spectator
              {spectatorCount > 1 ? 's' : ''} (table capped at {effectiveMaxPlayers} players).
            </p>
          )}
        </div>

        {/* Lobby Actions */}
        <div className="mt-4 flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenInvite}
              className="ios-glass-tile flex h-9 items-center justify-center gap-1.5 rounded-[8px] px-3 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--gz-accent-border)]"
            >
              <UserPlus className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
              Invite Friends
            </button>
            <button
              type="button"
              onClick={onShareRoom}
              className="ios-glass-tile flex h-9 items-center justify-center gap-1.5 rounded-[8px] px-3 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--gz-accent-border)]"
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
              className="ios-send-btn flex h-10 w-full items-center justify-center gap-2 rounded-[9px] px-4 text-xs font-bold transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {canStart ? `Start Match (${visiblePlayers.length} Players)` : 'Waiting for at least 2 players'}
            </button>
          ) : (
            <div className="flex h-10 items-center justify-center gap-2 rounded-[9px] border border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] px-4 text-xs font-semibold text-[var(--foreground)]">
              <span className="h-2 w-2 rounded-full bg-[var(--gz-accent-1)] animate-ping" />
              <span>Waiting for {hostName} to start the match…</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
