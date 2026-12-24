'use client';

import '@/app/styles/games.css';
import { useEffect, useRef, useState } from 'react';
import { AudioLines, Check, LoaderCircle, Mic, RotateCcw, Send, Square, Trophy, X } from 'lucide-react';
import type { ChatGameState } from '@/lib/games';

interface ReverseAudioGameProps {
  game: ChatGameState;
  currentUserId: string;
  busy: boolean;
  sendMove: (move: Record<string, unknown>) => Promise<void>;
}

export default function ReverseAudioGame({ game, currentUserId, busy, sendMove }: ReverseAudioGameProps) {
  const [guessDraft, setGuessDraft] = useState('');
  const [playing, setPlaying] = useState(false);
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [recording, setRecording] = useState(false);
  const [takeBlob, setTakeBlob] = useState<Blob | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const reversedClueCacheRef = useRef<Map<string, AudioBuffer>>(new Map());
  const reversedTakeCacheRef = useRef<WeakMap<Blob, AudioBuffer>>(new WeakMap());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingTimeoutRef = useRef<number | null>(null);

  const isCreator = currentUserId === game.xUserId;
  const isGuesser = currentUserId === game.oUserId;

  useEffect(() => () => {
    if (recordingTimeoutRef.current !== null) window.clearTimeout(recordingTimeoutRef.current);
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    streamRef.current?.getTracks().forEach(track => track.stop());
    sourceRef.current?.stop();
    void audioContextRef.current?.close();
  }, []);

  const playReversed = async (source: string | Blob) => {
    setAudioError('');
    setAudioBusy(true);
    try {
      sourceRef.current?.stop();
      if (!window.AudioContext) throw new Error('Reverse audio is not supported in this browser.');
      const context = audioContextRef.current || new AudioContext();
      audioContextRef.current = context;
      await context.resume();
      let reversed =
        typeof source === 'string'
          ? reversedClueCacheRef.current.get(source)
          : reversedTakeCacheRef.current.get(source);
      if (!reversed) {
        const responseBytes =
          typeof source === 'string'
            ? await (async () => {
                const response = await fetch(source);
                if (!response.ok) throw new Error('Voice clue could not be loaded.');
                return response.arrayBuffer();
              })()
            : await source.arrayBuffer();
        const original = await context.decodeAudioData(responseBytes.slice(0));
        reversed = context.createBuffer(original.numberOfChannels, original.length, original.sampleRate);
        for (let channel = 0; channel < original.numberOfChannels; channel += 1) {
          const from = original.getChannelData(channel);
          const to = reversed.getChannelData(channel);
          for (let index = 0; index < from.length; index += 1) {
            to[index] = from[from.length - index - 1];
          }
        }
        if (typeof source === 'string') reversedClueCacheRef.current.set(source, reversed);
        else reversedTakeCacheRef.current.set(source, reversed);
      }
      const player = context.createBufferSource();
      player.buffer = reversed;
      player.connect(context.destination);
      player.onended = () => {
        if (sourceRef.current === player) {
          sourceRef.current = null;
          setPlaying(false);
        }
      };
      sourceRef.current = player;
      player.start();
      setPlaying(true);
    } catch (error) {
      setAudioError(error instanceof Error ? error.message : 'Unable to play reversed audio.');
      setPlaying(false);
    } finally {
      setAudioBusy(false);
    }
  };

  const stopPlayback = () => {
    sourceRef.current?.stop();
    sourceRef.current = null;
    setPlaying(false);
  };

  const startTakeRecording = async () => {
    setAudioError('');
    setTakeBlob(null);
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
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size) setTakeBlob(blob);
        stream.getTracks().forEach(track => track.stop());
        if (streamRef.current === stream) streamRef.current = null;
        setRecording(false);
      };
      recorder.start();
      setRecording(true);
      recordingTimeoutRef.current = window.setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, 8_000);
    } catch {
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setAudioError('Microphone permission is needed to record your take.');
    }
  };

  const stopTakeRecording = () => {
    if (recordingTimeoutRef.current !== null) {
      window.clearTimeout(recordingTimeoutRef.current);
      recordingTimeoutRef.current = null;
    }
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  const submitGuess = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const guess = guessDraft.trim();
    if (!guess || busy) return;
    await sendMove({ guess });
    setGuessDraft('');
  };

  const status = game.revealed
    ? 'Round complete'
    : game.guessText
      ? 'Creator reviewing'
      : isCreator
        ? 'Waiting for a guess'
        : 'Your turn to guess';

  return (
    <div
      onClick={event => event.stopPropagation()}
      className="game-card-surface mt-1 w-full max-w-[320px] overflow-hidden rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--gz-border)] bg-[var(--gz-surface)] px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] text-[var(--gz-accent-3)]">
            <AudioLines className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.01em] text-[var(--text-primary)]">Reverse &amp; Guess</p>
            <p className="mt-0.5 truncate text-[9px] text-[var(--text-secondary)]">
              {isCreator ? 'Your clue · ' : 'Voice challenge · '}{status}
            </p>
          </div>
        </div>
        {game.revealed && (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] text-[var(--gz-accent-3)]" title="Round complete">
            <Trophy className="h-3.5 w-3.5" />
          </span>
        )}
      </div>

      <div className="space-y-3 p-3.5">
        <div className="rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--gz-accent-soft)] text-[var(--gz-accent-3)]">
                <AudioLines className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-[var(--text-primary)]">Voice clue</p>
                <p className="mt-0.5 text-[9px] text-[var(--text-secondary)]">Reversed playback</p>
              </div>
            </div>
            <button
              type="button"
              disabled={audioBusy || !game.sourceAudio?.url || game.revealed}
              onClick={() => (playing ? stopPlayback() : game.sourceAudio?.url && void playReversed(game.sourceAudio.url))}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 text-[10px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--gz-accent-border)] hover:text-[var(--gz-accent-3)] disabled:opacity-45"
            >
              {audioBusy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : playing ? <Square className="h-3 w-3 fill-current" /> : <RotateCcw className="h-3.5 w-3.5" />}
              {audioBusy ? 'Preparing' : playing ? 'Stop' : 'Listen'}
            </button>
          </div>
          {!game.sourceAudio?.url && (
            <p className="mt-2 text-[10px] text-[var(--danger)]">This voice clue has expired.</p>
          )}
        </div>

        {!game.revealed && isGuesser && !game.guessText && (
          <div className="space-y-2.5">
            <div className={`rounded-xl border p-3 transition-colors ${recording ? 'border-[var(--danger)]/45 bg-[var(--danger)]/5' : 'border-[var(--gz-border)] bg-[var(--gz-surface)]'}`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold text-[var(--text-primary)]">Try it yourself</p>
                  <p className="mt-0.5 text-[9px] text-[var(--text-secondary)]">Record locally · hear your take backwards</p>
                </div>
                {recording ? (
                  <span className="relative grid h-8 w-8 shrink-0 place-items-center">
                    <span aria-hidden="true" className="game-audio-recording-ring absolute inset-0 rounded-lg bg-[var(--danger)]/15" />
                    <button type="button" onClick={stopTakeRecording} aria-label="Stop recording your take" className="relative grid h-8 w-8 place-items-center rounded-lg bg-[var(--danger)] text-white">
                      <Square className="h-3 w-3 fill-current" />
                    </button>
                  </span>
                ) : (
                  <button type="button" onClick={() => void startTakeRecording()} className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] text-[var(--gz-accent-3)]" aria-label="Record your take">
                    <Mic className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {recording && (
                <div className="mt-2 flex items-center gap-2" role="status" aria-live="polite">
                  <span className="game-audio-waveform flex h-4 items-end gap-[3px]" aria-hidden="true">
                    {[8, 13, 10, 15, 7, 12, 9].map((height, index) => (
                      <span key={index} style={{ height, animationDelay: `${index * 75}ms` }} />
                    ))}
                  </span>
                  <p className="text-[9px] font-medium text-[var(--danger)]">Recording · auto-stops at 8 sec</p>
                </div>
              )}
              {takeBlob && !recording && (
                <button
                  type="button"
                  disabled={audioBusy}
                  onClick={() => void playReversed(takeBlob)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[var(--gz-surface)] px-2.5 py-1.5 text-[9px] font-semibold text-[var(--gz-accent-3)] disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" /> Listen to my take backwards
                </button>
              )}
            </div>

            <form onSubmit={event => void submitGuess(event)} className="flex gap-2">
              <input
                value={guessDraft}
                onChange={event => setGuessDraft(event.target.value.slice(0, 80))}
                maxLength={80}
                placeholder="What word do you hear?"
                aria-label="Your guess"
                className="gz-accent-ring h-9 min-w-0 flex-1 rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] px-2.5 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
              />
              <button type="submit" disabled={busy || !guessDraft.trim()} aria-label="Submit guess" className="ios-send-btn grid h-9 w-9 shrink-0 place-items-center rounded-lg disabled:opacity-40">
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        )}

        {!game.revealed && game.guessText && (
          <div className="rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] p-3">
            {isCreator ? (
              <>
                <p className="text-[9px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">Their guess</p>
                <p className="mt-1 break-words text-sm font-bold text-[var(--text-primary)]">“{game.guessText}”</p>
                <p className="mt-2.5 text-[10px] text-[var(--text-secondary)]">Was that the word you recorded?</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={busy} onClick={() => void sendMove({ correct: true })} className="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500/15 text-[10px] font-semibold text-emerald-600 disabled:opacity-45">
                    <Check className="h-3.5 w-3.5" /> Yes, correct
                  </button>
                  <button type="button" disabled={busy} onClick={() => void sendMove({ correct: false })} className="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-rose-500/10 text-[10px] font-semibold text-rose-500 disabled:opacity-45">
                    <X className="h-3.5 w-3.5" /> No, not quite
                  </button>
                </div>
              </>
            ) : (
              <p className="text-[11px] leading-5 text-[var(--text-secondary)]">
                Your guess is in: <span className="font-semibold text-[var(--text-primary)]">“{game.guessText}”</span>. The creator is checking it.
              </p>
            )}
          </div>
        )}

        {game.revealed && (
          <p className="rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] px-3 py-2 text-center text-[11px] font-semibold text-[var(--text-primary)]">
            {game.winnerId === currentUserId ? 'You got the word!' : 'The other player wins this round.'}
          </p>
        )}

        {audioError && <p role="alert" className="text-[10px] text-[var(--danger)]">{audioError}</p>}
        {!isCreator && !isGuesser && <p className="text-[10px] text-[var(--danger)]">You are not a player in this game.</p>}
      </div>
    </div>
  );
}
