import { useCallback, useEffect, useRef, useState } from 'react';
import type { FocusSession, SoundscapeType, TimerMode } from '../types';

export type TimerPhase = 'idle' | 'running' | 'paused' | 'overtime' | 'completed';

interface UseTimerOptions {
  soundscape: SoundscapeType;
  bestGhostSeconds: number;
  onSessionFinished: (
    session: Omit<FocusSession, 'id' | 'user_id' | 'date' | 'created_at'>
  ) => Promise<FocusSession>;
}

export function useTimer({
  soundscape,
  bestGhostSeconds,
  onSessionFinished,
}: UseTimerOptions) {
  const [mode, setMode] = useState<TimerMode>('ghost');
  const [targetMinutes, setTargetMinutes] = useState<number>(25);
  const [selectedHabitId, setSelectedHabitId] = useState<string>('');
  const [selectedHabitName, setSelectedHabitName] = useState<string>('Deep Focus Block');
  const [phase, setPhase] = useState<TimerPhase>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseSourceRef = useRef<AudioNode | null>(null);
  const intervalRef = useRef<number | null>(null);

  const targetSeconds = targetMinutes * 60;
  const remainingSeconds = Math.max(0, targetSeconds - elapsedSeconds);
  const overtimeSeconds = Math.max(0, elapsedSeconds - targetSeconds);

  const stopSoundscape = useCallback(() => {
    try {
      if (noiseSourceRef.current) {
        noiseSourceRef.current.disconnect();
        noiseSourceRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => undefined);
        audioCtxRef.current = null;
      }
    } catch {
      // Ignore cleanup warnings
    }
  }, []);

  const startSoundscape = useCallback(
    (type: SoundscapeType) => {
      stopSoundscape();
      if (type === 'off') return;
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;

        if (type === 'brown_noise' || type === 'rain') {
          const bufferSize = ctx.sampleRate * 2;
          const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
          const data = buffer.getChannelData(0);
          let lastOut = 0;
          for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            if (type === 'brown_noise') {
              data[i] = (lastOut + 0.02 * white) / 1.02;
              lastOut = data[i];
              data[i] *= 2.4;
            } else {
              // Gentle filtered rain texture
              data[i] = white * 0.14;
            }
          }
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          src.loop = true;

          const filter = ctx.createBiquadFilter();
          filter.type = type === 'rain' ? 'bandpass' : 'lowpass';
          filter.frequency.value = type === 'rain' ? 1100 : 380;

          const gain = ctx.createGain();
          gain.gain.value = type === 'rain' ? 0.12 : 0.18;

          src.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          src.start();
          noiseSourceRef.current = gain;
        }
      } catch {
        // Browser may block autoplay before gesture
      }
    },
    [stopSoundscape]
  );

  const playChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(528, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(396, ctx.currentTime + 0.8);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.95);
      setTimeout(() => ctx.close().catch(() => undefined), 1100);
    } catch {
      // Optional sound
    }
  }, []);

  const playTick = useCallback(() => {
    if (soundscape !== 'tick') return;
    try {
      const ctx = audioCtxRef.current ?? new AudioContext();
      audioCtxRef.current = ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 900;
      gain.gain.setValueAtTime(0.025, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.045);
    } catch {
      // Ignore
    }
  }, [soundscape]);

  useEffect(() => {
    if (phase === 'running' || phase === 'overtime') {
      startSoundscape(soundscape);
    } else {
      stopSoundscape();
    }
    return () => stopSoundscape();
  }, [phase, soundscape, startSoundscape, stopSoundscape]);

  useEffect(() => {
    if (phase !== 'running' && phase !== 'overtime') {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
      return;
    }

    intervalRef.current = window.setInterval(() => {
      playTick();
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
    };
  }, [phase, playTick]);

  // Clean phase transition when targetSeconds is reached
  useEffect(() => {
    if (phase === 'running' && elapsedSeconds >= targetSeconds) {
      playChime();
      if (mode === 'overtime' || mode === 'ghost') {
        setPhase('overtime');
      } else {
        setPhase('completed');
      }
    }
  }, [phase, elapsedSeconds, targetSeconds, mode, playChime]);

  // Auto-log when reaching 'completed' cleanly
  useEffect(() => {
    if (phase === 'completed') {
      onSessionFinished({
        mode,
        habit_id: selectedHabitId || undefined,
        habit_name: selectedHabitName || 'Deep Focus Block',
        target_seconds: targetSeconds,
        actual_seconds: elapsedSeconds,
        overtime_seconds: 0,
        status: 'conquered',
      });
    }
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = useCallback(() => {
    setElapsedSeconds(0);
    setPhase('running');
  }, []);

  const pause = useCallback(() => {
    setPhase('paused');
  }, []);

  const resume = useCallback(() => {
    setPhase(elapsedSeconds >= targetSeconds ? 'overtime' : 'running');
  }, [elapsedSeconds, targetSeconds]);

  const bankOvertimeAndFinish = useCallback(async () => {
    await onSessionFinished({
      mode,
      habit_id: selectedHabitId || undefined,
      habit_name: selectedHabitName || 'Deep Focus Block',
      target_seconds: targetSeconds,
      actual_seconds: elapsedSeconds,
      overtime_seconds: Math.max(0, elapsedSeconds - targetSeconds),
      status: 'conquered',
    });
    setPhase('completed');
  }, [mode, selectedHabitId, selectedHabitName, targetSeconds, elapsedSeconds, onSessionFinished]);

  const surrender = useCallback(async () => {
    if (elapsedSeconds > 0) {
      await onSessionFinished({
        mode,
        habit_id: selectedHabitId || undefined,
        habit_name: selectedHabitName || 'Deep Focus Block',
        target_seconds: targetSeconds,
        actual_seconds: elapsedSeconds,
        overtime_seconds: 0,
        status: 'surrendered',
      });
    }
    setPhase('idle');
    setElapsedSeconds(0);
  }, [mode, selectedHabitId, selectedHabitName, targetSeconds, elapsedSeconds, onSessionFinished]);

  const reset = useCallback(() => {
    setPhase('idle');
    setElapsedSeconds(0);
  }, []);

  const progressPct =
    targetSeconds > 0
      ? Math.min(100, (elapsedSeconds / targetSeconds) * 100)
      : 0;

  const ghostDeltaSeconds =
    bestGhostSeconds > 0 ? elapsedSeconds - bestGhostSeconds : 0;

  return {
    mode,
    setMode,
    targetMinutes,
    setTargetMinutes,
    selectedHabitId,
    setSelectedHabitId,
    selectedHabitName,
    setSelectedHabitName,
    phase,
    elapsedSeconds,
    targetSeconds,
    remainingSeconds,
    overtimeSeconds,
    progressPct,
    ghostDeltaSeconds,
    start,
    pause,
    resume,
    bankOvertimeAndFinish,
    surrender,
    reset,
  };
}

export function formatClock(totalSeconds: number): string {
  const abs = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(abs / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  const secs = abs % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
