'use client';

import '@/app/styles/games.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  Brain,
  Check,
  CircleDot,
  Coins,
  Crown,
  Dices,
  Gamepad2,
  Grid3x3,
  Hand,
  Hash,
  Layers,
  LoaderCircle,
  Mic,
  MessageSquareQuote,
  Spade,
  Sparkles,
  Square,
  Vote,
  X,
} from 'lucide-react';
import type { ChatGameKind } from '@/lib/games';

interface GamePickerModalProps {
  mode: 'dm' | 'room';
  onStartGame: (
    kind: ChatGameKind,
    custom?: { question?: string; options?: string[]; statements?: string[]; lieIndex?: number; mediaId?: string }
  ) => void;
  onUploadGameAudio: (file: File) => Promise<string>;
  onClose: () => void;
}

type GameOption = { kind: ChatGameKind; label: string; desc: string; Icon: typeof Grid3x3 };

const DM_SECTIONS: ReadonlyArray<{ title: string; items: GameOption[] }> = [
  {
    title: 'Quick Duels',
    items: [
      { kind: 'tictactoe', label: 'Tic-Tac-Toe', desc: 'Classic 3×3', Icon: Grid3x3 },
      { kind: 'rps', label: 'Rock Paper Scissors', desc: 'Secret reveal', Icon: Hand },
      { kind: 'dice', label: 'Roll a Die', desc: 'Animated 1–6', Icon: Dices },
      { kind: 'coin', label: 'Coin Flip', desc: '3D coin toss', Icon: Coins },
    ],
  },
  {
    title: 'Card & Party',
    items: [
      { kind: 'blackjack', label: 'Blackjack 21', desc: 'Head-to-head ♠️', Icon: Spade },
      { kind: 'uno', label: 'Uno Lite', desc: '+2 & Skip chaos', Icon: Layers },
      { kind: 'twotruths', label: '2 Truths 1 Lie', desc: 'Spot the bluff', Icon: MessageSquareQuote },
      { kind: 'bingo', label: 'Bingo 5×5', desc: 'First to 5 lines', Icon: Hash },
    ],
  },
  {
    title: 'Listening Games',
    items: [
      { kind: 'reverseaudio', label: 'Reverse & Guess', desc: 'Hear a reversed voice clue', Icon: AudioLines },
    ],
  },
  {
    title: 'Board Arcade',
    items: [
      { kind: 'ludo', label: 'Quick Ludo', desc: 'Dice & captures', Icon: Dices },
      { kind: 'checkers', label: 'Checkers 6×6', desc: 'Jumps & Kings', Icon: Crown },
      { kind: 'connect4', label: 'Connect 4', desc: 'Drop 4 in a row', Icon: CircleDot },
      { kind: 'memory', label: 'Memory Match', desc: 'Flip 2 per turn', Icon: Brain },
    ],
  },
];

export default function GamePickerModal({ mode, onStartGame, onUploadGameAudio, onClose }: GamePickerModalProps) {
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [truthsOpen, setTruthsOpen] = useState(false);
  const [statements, setStatements] = useState(['', '', '']);
  const [lieIndex, setLieIndex] = useState<number>(2);
  const [audioGameOpen, setAudioGameOpen] = useState(false);
  const [audioClip, setAudioClip] = useState<File | null>(null);
  const [recordingAudio, setRecordingAudio] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [audioError, setAudioError] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingTimeoutRef = useRef<number | null>(null);
  const previewUrl = useMemo(() => (audioClip ? URL.createObjectURL(audioClip) : ''), [audioClip]);

  useEffect(() => () => {
    if (recordingTimeoutRef.current !== null) window.clearTimeout(recordingTimeoutRef.current);
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    streamRef.current?.getTracks().forEach(track => track.stop());
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const stopAudioRecording = () => {
    if (recordingTimeoutRef.current !== null) {
      window.clearTimeout(recordingTimeoutRef.current);
      recordingTimeoutRef.current = null;
    }
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setRecordingAudio(false);
  };

  const startAudioRecording = async () => {
    setAudioError('');
    setAudioClip(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setAudioError('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = event => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const type = recorder.mimeType || chunksRef.current[0]?.type || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        if (blob.size) setAudioClip(new File([blob], `reverse-guess-clue.${type.split(';')[0].split('/')[1] || 'webm'}`, { type }));
        stream.getTracks().forEach(track => track.stop());
        if (streamRef.current === stream) streamRef.current = null;
      };
      recorder.start();
      setRecordingAudio(true);
      recordingTimeoutRef.current = window.setTimeout(stopAudioRecording, 8_000);
    } catch {
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setAudioError('Microphone permission is needed to record a clue.');
    }
  };

  const submitAudioGame = async () => {
    if (!audioClip || uploadingAudio) return;
    setUploadingAudio(true);
    setAudioError('');
    try {
      const mediaId = await onUploadGameAudio(audioClip);
      onStartGame('reverseaudio', { mediaId });
    } catch (error) {
      setAudioError(error instanceof Error ? error.message : 'Unable to send the voice clue.');
    } finally {
      setUploadingAudio(false);
    }
  };

  const roomGames: GameOption[] = [
    { kind: 'scramble', label: 'Word Scramble', desc: 'First member to unscramble wins', Icon: Sparkles },
    { kind: 'dice', label: 'Roll a Die', desc: 'Group 1–6 dice roll-off', Icon: Dices },
    { kind: 'poll', label: 'Quick Group Poll', desc: 'Create a 2–4 option live vote', Icon: Vote },
  ];

  const renderTile = ({ kind, label, desc, Icon }: GameOption) => (
    <button
      key={kind}
      type="button"
      onClick={() => {
        if (kind === 'poll') {
          setPollOpen(true);
          return;
        }
        if (kind === 'twotruths') {
          setTruthsOpen(true);
          return;
        }
        if (kind === 'reverseaudio') {
          setAudioGameOpen(true);
          return;
        }
        onStartGame(kind);
      }}
      className="game-picker-tile group touch-manipulation flex items-center gap-3 rounded-[10px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3.5 py-3 text-left transition-colors hover:border-[var(--gz-accent-border)] hover:bg-[var(--gz-accent-soft)]"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border border-[var(--gz-border)] bg-[var(--gz-surface)] text-[var(--gz-accent-3)] transition-colors group-hover:border-[var(--gz-accent-border)] group-hover:bg-[var(--gz-accent-soft-2)]">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold text-[var(--foreground)]">{label}</span>
        <span className="mt-0.5 block truncate text-[10px] text-[var(--gz-muted)]">{desc}</span>
      </span>
    </button>
  );

  return (
    <div
      className="profile-overlay fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-picker-title"
        className="profile-panel ios-glass-panel max-h-[86dvh] w-full overflow-y-auto rounded-t-[16px] sm:max-w-lg sm:rounded-[14px]"
      >
        <header className="ios-glass-panel-header sticky top-0 z-10 flex items-center justify-between gap-3 bg-[var(--surface-primary)] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="gz-accent-soft grid h-10 w-10 place-items-center rounded-[10px] border">
              <Gamepad2 className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-text)]">
                {mode === 'dm' ? 'Personal chat arcade' : 'Room group games'}
              </p>
              <h2 id="game-picker-title" className="text-sm font-semibold text-[var(--text-primary)]">
                {audioGameOpen ? 'Record a voice clue' : truthsOpen ? 'Two Truths & a Lie' : pollOpen ? 'Create group poll' : 'Pick a live game'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close games"
            className="rounded-xl border border-[var(--glass-border)] p-2 text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="p-5 sm:p-6">

        {!pollOpen && !truthsOpen && !audioGameOpen ? (
          mode === 'dm' ? (
            <div className="space-y-4">
              {DM_SECTIONS.map(section => (
                <div key={section.title}>
                  <p className="mb-2 px-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--gz-muted)]">
                    {section.title}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {section.items.map(renderTile)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-2.5">{roomGames.map(renderTile)}</div>
          )
        ) : audioGameOpen ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] p-4">
              <div className="flex items-start gap-3">
                <span className="gz-accent-soft grid h-10 w-10 shrink-0 place-items-center rounded-xl border">
                  <AudioLines className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">Hide a word in reverse</p>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--text-secondary)]">
                    Say one short word or phrase. Your friend hears it backwards, guesses, and you confirm the answer.
                  </p>
                </div>
              </div>
            </div>
            <div className="space-y-3 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-3.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={recordingAudio || uploadingAudio}
                  onClick={() => void startAudioRecording()}
                  className="ios-send-btn inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                >
                  <Mic className="h-4 w-4" />
                  Record clue · max 8 sec
                </button>
                {recordingAudio && (
                  <button
                    type="button"
                    onClick={stopAudioRecording}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]"
                    aria-label="Stop recording"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </button>
                )}
              </div>
              {recordingAudio && (
                <p className="flex items-center gap-2 text-[10px] font-medium text-[var(--danger)]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--danger)]" />
                  Recording… tap stop when you’re done
                </p>
              )}
              {audioClip && !recordingAudio && (
                <div className="space-y-3 rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] p-3">
                  <p className="flex items-center gap-1.5 text-[10px] font-medium text-[var(--success)]">
                    <Check className="h-3.5 w-3.5" /> Clue ready · {(audioClip.size / 1024).toFixed(0)} KB
                  </p>
                  <audio controls preload="metadata" src={previewUrl} className="h-9 w-full" />
                </div>
              )}
              {audioError && <p role="alert" className="text-[11px] text-[var(--danger)]">{audioError}</p>}
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  if (recordingAudio) stopAudioRecording();
                  setAudioGameOpen(false);
                  setAudioClip(null);
                  setAudioError('');
                }}
                className="rounded-xl border border-[var(--gz-border)] px-3.5 py-2 text-xs text-[var(--gz-muted)] hover:text-[var(--foreground)]"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!audioClip || recordingAudio || uploadingAudio}
                onClick={() => void submitAudioGame()}
                className="ios-send-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-45"
              >
                {uploadingAudio && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                {uploadingAudio ? 'Sending clue…' : 'Send game'}
              </button>
            </div>
          </div>
        ) : truthsOpen ? (
          <form
            onSubmit={event => {
              event.preventDefault();
              onStartGame('twotruths', {
                statements: statements.map(s => s.trim()),
                lieIndex,
              });
            }}
            className="space-y-3"
          >
            <p className="text-[11px] text-[var(--gz-muted)]">Write 3 statements and tap which one is the lie:</p>
            {[0, 1, 2].map(idx => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  required
                  maxLength={120}
                  value={statements[idx]}
                  onChange={e =>
                    setStatements(curr => curr.map((item, i) => (i === idx ? e.target.value : item)))
                  }
                  placeholder={`Statement ${idx + 1}`}
                  className="gz-accent-ring h-10 flex-1 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 text-xs text-[var(--foreground)] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setLieIndex(idx)}
                  className={`h-10 shrink-0 rounded-xl border px-3 text-[10px] font-semibold transition-colors ${
                    lieIndex === idx
                      ? 'border-[var(--danger)]/55 bg-[var(--danger)]/15 text-[var(--danger)]'
                      : 'border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                  }`}
                >
                  {lieIndex === idx ? 'Lie' : 'Truth'}
                </button>
              </div>
            ))}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTruthsOpen(false)}
                className="rounded-xl border border-[var(--gz-border)] px-3.5 py-2 text-xs text-[var(--gz-muted)] hover:text-[var(--foreground)]"
              >
                Back
              </button>
              <button type="submit" className="ios-send-btn rounded-xl px-4 py-2 text-xs font-semibold">
                Send game
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={event => {
              event.preventDefault();
              onStartGame('poll', {
                question: pollQuestion.trim() || 'Which one do you prefer?',
                options: pollOptions.map(o => o.trim()).filter(Boolean),
              });
            }}
            className="space-y-3"
          >
            <label className="block">
              <span className="mb-1 block text-[11px] text-[var(--gz-muted)]">Poll question</span>
              <input
                required
                maxLength={140}
                value={pollQuestion}
                onChange={event => setPollQuestion(event.target.value)}
                placeholder="Pizza or Tacos tonight?"
                className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 text-xs text-[var(--foreground)] outline-none"
              />
            </label>
            <div className="space-y-2">
              <span className="block text-[11px] text-[var(--gz-muted)]">Options (2–4)</span>
              {pollOptions.map((opt, idx) => (
                <input
                  key={idx}
                  required={idx < 2}
                  maxLength={60}
                  value={opt}
                  onChange={event =>
                    setPollOptions(curr => curr.map((item, i) => (i === idx ? event.target.value : item)))
                  }
                  placeholder={`Option ${idx + 1}`}
                  className="gz-accent-ring h-9 w-full rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 text-xs text-[var(--foreground)] outline-none"
                />
              ))}
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  onClick={() => setPollOptions(curr => [...curr, ''])}
                  className="text-[11px] font-medium text-[var(--gz-accent-3)] hover:underline"
                >
                  + Add option
                </button>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPollOpen(false)}
                className="rounded-xl border border-[var(--gz-border)] px-3.5 py-2 text-xs text-[var(--gz-muted)] hover:text-[var(--foreground)]"
              >
                Back
              </button>
              <button type="submit" className="ios-send-btn rounded-xl px-4 py-2 text-xs font-semibold">
                Send poll
              </button>
            </div>
          </form>
        )}
        </div>
      </section>
    </div>
  );
}
