import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Vibration } from 'react-native';
import * as Haptics from 'expo-haptics';

export interface RestTimerState {
  active: boolean;
  paused: boolean;
  finished: boolean;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  endTime: number | null;
}

const INITIAL_STATE: RestTimerState = {
  active: false,
  paused: false,
  finished: false,
  label: '',
  totalSeconds: 0,
  remainingSeconds: 0,
  endTime: null,
};

export function useRestTimer(soundEnabled: boolean) {
  const [state, setState] = useState<RestTimerState>(INITIAL_STATE);
  const stateRef = useRef<RestTimerState>(INITIAL_STATE);
  const soundRef = useRef<boolean>(soundEnabled);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  soundRef.current = soundEnabled;
  stateRef.current = state;

  const clearTick = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const notifyComplete = useCallback(() => {
    if (!soundRef.current) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    try {
      Vibration.vibrate([0, 180, 90, 180]);
    } catch {
      // ignore vibration errors
    }
  }, []);

  const evaluateTick = useCallback(() => {
    const cur = stateRef.current;
    if (!cur.active || cur.paused || cur.finished || cur.endTime === null) return;
    const msLeft = cur.endTime - Date.now();
    if (msLeft <= 0) {
      clearTick();
      const finished: RestTimerState = {
        ...cur,
        remainingSeconds: 0,
        finished: true,
        endTime: null,
      };
      stateRef.current = finished;
      setState(finished);
      notifyComplete();
      return;
    }
    const secLeft = Math.ceil(msLeft / 1000);
    if (secLeft !== cur.remainingSeconds) {
      const next: RestTimerState = { ...cur, remainingSeconds: secLeft };
      stateRef.current = next;
      setState(next);
    }
  }, [clearTick, notifyComplete]);

  const startInterval = useCallback(() => {
    clearTick();
    intervalRef.current = setInterval(evaluateTick, 250);
  }, [clearTick, evaluateTick]);

  const start = useCallback(
    (seconds: number, label = 'Przerwa') => {
      const secs = Math.max(1, Math.round(Number(seconds) || 60));
      const next: RestTimerState = {
        active: true,
        paused: false,
        finished: false,
        label,
        totalSeconds: secs,
        remainingSeconds: secs,
        endTime: Date.now() + secs * 1000,
      };
      stateRef.current = next;
      setState(next);
      startInterval();
    },
    [startInterval]
  );

  const adjust = useCallback(
    (deltaSeconds: number) => {
      const cur = stateRef.current;
      if (!cur.active) return;
      const delta = Math.round(Number(deltaSeconds) || 0);
      if (cur.finished) {
        if (delta > 0) start(delta, cur.label || 'Przerwa');
        return;
      }
      if (cur.paused) {
        const nextRemaining = Math.max(1, cur.remainingSeconds + delta);
        const next: RestTimerState = {
          ...cur,
          remainingSeconds: nextRemaining,
          totalSeconds: Math.max(cur.totalSeconds, nextRemaining),
        };
        stateRef.current = next;
        setState(next);
        return;
      }
      const remaining = cur.endTime ? Math.max(0, (cur.endTime - Date.now()) / 1000) : cur.remainingSeconds;
      const nextRemaining = Math.max(1, Math.ceil(remaining + delta));
      const next: RestTimerState = {
        ...cur,
        endTime: Date.now() + nextRemaining * 1000,
        remainingSeconds: nextRemaining,
        totalSeconds: Math.max(cur.totalSeconds, nextRemaining),
      };
      stateRef.current = next;
      setState(next);
    },
    [start]
  );

  const togglePause = useCallback(() => {
    const cur = stateRef.current;
    if (!cur.active || cur.finished) return;
    if (cur.paused) {
      const next: RestTimerState = {
        ...cur,
        paused: false,
        endTime: Date.now() + cur.remainingSeconds * 1000,
      };
      stateRef.current = next;
      setState(next);
      startInterval();
    } else {
      const remaining = cur.endTime
        ? Math.max(0, Math.ceil((cur.endTime - Date.now()) / 1000))
        : cur.remainingSeconds;
      clearTick();
      const next: RestTimerState = {
        ...cur,
        paused: true,
        remainingSeconds: remaining,
        endTime: null,
      };
      stateRef.current = next;
      setState(next);
    }
  }, [clearTick, startInterval]);

  const stop = useCallback(() => {
    clearTick();
    stateRef.current = INITIAL_STATE;
    setState(INITIAL_STATE);
  }, [clearTick]);

  // Re-sync countdown when app resumes from background / locked screen.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        evaluateTick();
      }
    });
    return () => {
      sub.remove();
      clearTick();
    };
  }, [clearTick, evaluateTick]);

  return {
    timer: state,
    start,
    adjust,
    togglePause,
    stop,
  };
}
