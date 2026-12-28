// Whether the server will take a report from this phone, found out before it matters.
import { ApiError, createApi } from '@awaz/shared';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { API_URL } from '../lib/config';
import { load, save } from '../lib/db';

/** Null: not known yet, for want of internet. Then a code is tried, and without one no page is promised. */
export type CodeWorks = 'yes' | 'no' | null;
const api = API_URL ? createApi(API_URL) : null;

const look = (code: string): Promise<CodeWorks> =>
  api
    ? api.checkCode(code).then(
        () => 'yes' as const,
        (error: unknown) => (error instanceof ApiError && error.trouble === 'refused' ? ('no' as const) : null),
      )
    : Promise.resolve(null);

export function useCode(code: string) {
  // Kept between runs: a phone that starts without internet still knows what it was told last.
  const [known, setKnown] = useState(() => load<{ code: string; works: CodeWorks }>('code') ?? { code, works: null });

  /** Asks again. What was known stays when there is no internet. */
  const check = useCallback(
    (typed: string) =>
      look(typed).then((works) => {
        setKnown((before) => (works === null && before.code === typed ? before : { code: typed, works }));
        if (works !== null) save('code', { code: typed, works });
        return works;
      }),
    [],
  );
  useEffect(() => {
    check(code);
    const listener = AppState.addEventListener('change', (state) => state === 'active' && check(code));
    return () => listener.remove();
  }, [check, code]);

  const works = known.code === code ? known.works : null;
  return { codeWorks: works, checkCode: check, /** A link in the SMS that leads nowhere is worse than none. */ hasPage: !!api && works !== 'no' && (works === 'yes' || code !== '') };
}
