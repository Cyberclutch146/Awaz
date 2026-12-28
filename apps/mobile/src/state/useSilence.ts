import { useCallback, useEffect, useRef, useState } from 'react';

/** Calls `onSilent` once nobody has touched the incident for `seconds`. `until` is when that will be. A new `sign` starts it over. */
export function useSilence(on: boolean, seconds: number, sign: unknown, onSilent: () => void) {
  const [until, setUntil] = useState<number | null>(null);
  const silent = useRef(onSilent);
  useEffect(() => {
    silent.current = onSilent;
  });

  const stillHere = useCallback(() => setUntil(on ? Date.now() + seconds * 1000 : null), [on, seconds]);
  useEffect(() => {
    // The countdown starts when the incident does, and again with every sign of life.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    stillHere();
  }, [stillHere, sign]);

  useEffect(() => {
    if (until === null) return;
    const id = setTimeout(() => {
      setUntil(null);
      silent.current();
    }, until - Date.now());
    return () => clearTimeout(id);
  }, [until]);

  return { until, stillHere };
}
