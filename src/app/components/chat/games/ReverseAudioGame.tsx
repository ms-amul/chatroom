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
      const context = audioContextRef.current || new AudioContext();
      audioContextRef.current = context;
      await context.resume();
      const responseBytes =
        typeof source === 'string'
          ? await (async () => {
              const response = await fetch(source);
              if (!response.ok) throw new Error('Voice clue could not be loaded.');
              return response.arrayBuffer();
            })()
          : await source.arrayBuffer();
      const original = await context.decodeAudioData(responseBytes.slice(0));
      const reversed = context.createBuffer(original.numberOfChannels, original.length, original.sampleRate);
      for (let channel = 0; channel < original.numberOfChannels; channel += 1) {
        const from = original.getChannelData(channel);
        const to = reversed.getChannelData(channel);
        for (let index = 0; index < from.length; index += 1) {
          to[index] = from[from.length - index - 1];
        }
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
    ? `${game.winnerName || 'A player'} wins`
    : game.guessText
      ? 'Waiting for creator'
      : 'Listen, then guess';

  return (
    <div
      onClick={event => event.stopPropagation()}
      className="game-card-surface mt-1 w-full max-w-[320px] overflow-hidden rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)]"
    >
      <div className="bg-[linear-gradient(120deg,var(--accent-soft-2),transparent_72%)] px-3.5 pb-3 pt-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--gz-accent-border)] bg-[var(--gz-surface)] text-[var(--gz-accent-3)]">
              <AudioLines className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-bold text-[var(--text-primary)]">Reverse &amp; Guess</p>
              <p className="text-[9px] text-[var(--text-secondary)]">{status}</p>
            </div>
          </div>
          {game.revealed && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--gz-accent-border)] bg-[var(--gz-surface)] px-2 py-1 text-[9px] font-semibold text-[var(--gz-accent-3)]">
              <Trophy className="h-3 w-3" /> Round over
            </span>
          )}
        </div>
      </div>

      <div className="space-y-3 px-3.5 pb-3.5">
        <div className="rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-semibold text-[var(--text-primary)]">The voice clue</p>
              <p className="mt-0.5 text-[9px] text-[var(--text-secondary)]">Playback is reversed in your browser</p>
            </div>
            <button
              type="button"
              disabled={audioBusy || !game.sourceAudio?.url || game.revealed}
              onClick={() => (playing ? stopPlayback() : game.sourceAudio?.url && void playReversed(game.sourceAudio.url))}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] px-2.5 text-[10px] font-semibold text-[var(--gz-accent-3)] disabled:opacity-45"
            >
              {audioBusy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : playing ? <Square className="h-3 w-3 fill-current" /> : <RotateCcw className="h-3.5 w-3.5" />}
              {audioBusy ? 'Loading' : playing ? 'Stop' : 'Play reversed'}
            </button>
          </div>
          {!game.sourceAudio?.url && (
            <p className="mt-2 text-[10px] text-[var(--danger)]">This voice clue has expired.</p>
          )}
        </div>

        {!game.revealed && isGuesser && !game.guessText && (
          <div className="space-y-2.5">
            <div className="rounded-lg border border-dashed border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold text-[var(--text-primary)]">Try saying what you heard</p>
                  <p className="mt-0.5 text-[9px] text-[var(--text-secondary)]">Record locally, then hear your take backwards</p>
                </div>
                {recording ? (
                  <button type="button" onClick={stopTakeRecording} aria-label="Stop recording your take" className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--danger)] text-white">
                    <Square className="h-3 w-3 fill-current" />
                  </button>
                ) : (
                  <button type="button" onClick={() => void startTakeRecording()} className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] text-[var(--gz-accent-3)]" aria-label="Record your take">
                    <Mic className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {recording && <p className="mt-2 animate-pulse text-[9px] font-medium text-[var(--danger)]">Recording · stops after 8 seconds</p>}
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
