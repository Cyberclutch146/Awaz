import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

/** Android stops timers behind another app. One that ends this late says nothing about the person. */
const LATE_MS = 3000;

/**
 * Calls `onSilent` once nobody has touched the incident for `seconds`. `until` is when that will be. A new `sign` starts
 * it over, and so does coming back to the app. While `busy`, in a phone call, nobody counts as silent.
 */
export function useSilence(on: boolean, seconds: number, sign: unknown, busy: () => boolean, onSilent: () => void) {
  const [until, setUntil] = useState<number | null>(null);
  const silent = useRef(onSilent);
  const talking = useRef(busy);
  useEffect(() => {
    silent.current = onSilent;
    talking.current = busy;
  });

  const stillHere = useCallback(() => setUntil(on ? Date.now() + seconds * 1000 : null), [on, seconds]);
  useEffect(() => {
    // The countdown starts when the incident does, and again with every sign of life.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    stillHere();
  }, [stillHere, sign]);
  useEffect(() => {
    let away = false;
    const change = AppState.addEventListener('change', (state) => {
      if (state === 'active' && away) stillHere();
      away = state === 'background';
    });
    return () => change.remove();
  }, [stillHere]);

  useEffect(() => {
    if (until === null) return;
    const id = setTimeout(() => {
      if (talking.current() || Date.now() - until > LATE_MS) return stillHere();
      setUntil(null);
      silent.current();
    }, until - Date.now());
    return () => clearTimeout(id);
  }, [until, stillHere]);

  return { until, stillHere };
}
