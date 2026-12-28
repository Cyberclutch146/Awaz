// The server's side of an incident, for the phone and for the web pages. See docs/api.md.
import type { Incident, Report } from '../types';

export type LiveIncident = Incident & { version: number };

/** What the phone reports about its incident. `ref` makes a repeat harmless. */
export type PhoneEvent = { ref: string } & (
  | { type: 'reply' | 'silent'; text: string }
  | { type: 'channel'; channel: 'sms112' | 'caregiverSms' | 'call112'; status: 'delivered' | 'failed'; name?: string }
  | { type: 'location'; lat: number; lon: number; accuracy_m: number | null }
  | { type: 'close' | 'falseAlarm' }
);
export type RelayCall = { token: string; name: string; phone: string; language: string; script: string; /** For the server to send when the phone cannot. */ texts?: { first: string; ok: string; falseAlarm: string } };

/** `offline` and `busy` may work a moment later; the others will not. */
export type Trouble = 'offline' | 'busy' | 'missing' | 'expired' | 'over' | 'refused';
export class ApiError extends Error {
  constructor(readonly trouble: Trouble) {
    super(trouble);
  }
  get worthRetrying() {
    return this.trouble === 'offline' || this.trouble === 'busy';
  }
}

const troubleOf = (status: number): Trouble =>
  status === 404 ? 'missing' : status === 410 ? 'expired' : status === 409 ? 'over' : status === 429 || status === 408 || status >= 500 ? 'busy' : 'refused';

const ANSWER_MS = 12_000;
/** How long the server may hold a question for news before it says there is none. */
export const WAIT_S = 25;

export const isLinkToken = (text: string) => /^[A-Za-z0-9_-]{22}$/.test(text);

export function createApi(base: string, fetcher: typeof fetch = (...a) => fetch(...a)) {
  async function call<T>(path: string, { body, secret, signal, ms = ANSWER_MS }: { body?: unknown; secret?: string; signal?: AbortSignal; ms?: number } = {}): Promise<T | null> {
    const stop = new AbortController();
    const abort = () => stop.abort();
    // A mobile connection can hang without ever failing.
    const timer = setTimeout(abort, ms);
    signal?.addEventListener('abort', abort);
    if (signal?.aborted) abort();
    try {
      const answer = await fetcher(`${base}${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          ...(body !== undefined && { 'Content-Type': 'application/json' }),
          ...(secret && { Authorization: `Bearer ${secret}` }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: stop.signal,
      });
      if (answer.status === 204) return null;
      if (!answer.ok) throw new ApiError(troubleOf(answer.status));
      return (await answer.json()) as T;
    } catch (error) {
      throw error instanceof ApiError ? error : new ApiError('offline');
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  }
  const waiting = (after: number) => `?after=${after}&wait=${WAIT_S}`;
  const patient = { ms: (WAIT_S + 10) * 1000 };

  return {
    /** Without a code that works the server answers "refused", unless it asks for none. */
    create: (id: string, key: string, report: Report, calls: RelayCall[], { code = '', test = false } = {}) =>
      call<{ version: number; relay: boolean }>('/v1/incidents', { body: { id, key, report, calls, ...(test && { test }) }, secret: code }),
    checkCode: (code: string) => call('/v1/code', { secret: code }),
    events: (id: string, key: string, events: PhoneEvent[]) =>
      call<{ version: number; status: Incident['status'] }>(`/v1/incidents/${id}/events`, { body: { events }, secret: key }),
    /** Everything about it, gone from the server. */
    erase: (id: string, key: string) => call(`/v1/incidents/${id}/erase`, { body: {}, secret: key }),
    /** Null when nothing changed. With the phone's `key` the others see that the phone is there and what it has read. */
    read: (id: string, after: number, signal?: AbortSignal, key?: string) =>
      call<LiveIncident>(`/v1/incidents/${id}${after < 0 ? '' : waiting(after)}`, { signal, secret: key, ...patient }),
    ask: (id: string, text: string, ref: string) => call(`/v1/incidents/${id}/questions`, { body: { text, ref } }),
    /** `ref` stays the same for one browser. */
    going: (id: string, name: string, ref: string) => call<{ helper: string }>(`/v1/incidents/${id}/going`, { body: { name, ref } }),
    close: (id: string) => call(`/v1/incidents/${id}/close`, { body: {} }),
    queue: (secret: string, after: number, signal?: AbortSignal) =>
      call<{ version: number; incidents: LiveIncident[] }>(`/v1/dispatch${after < 0 ? '' : waiting(after)}`, { secret, signal, ...patient }),
    signIn: (name: string, password: string) => call<{ token: string; name: string }>('/v1/dispatch/session', { body: { name, password } }),
    signOut: (secret: string) => call('/v1/dispatch/session/end', { body: {}, secret }),
    take: (secret: string, id: string) => call(`/v1/dispatch/${id}/take`, { body: {}, secret }),
    dispatcherClose: (secret: string, id: string, falseAlarm: boolean) => call(`/v1/dispatch/${id}/close`, { body: { falseAlarm }, secret }),
    dispatcherAsk: (secret: string, id: string, text: string, ref: string) =>
      call(`/v1/dispatch/${id}/questions`, { body: { text, ref }, secret }),
  };
}
export type Api = ReturnType<typeof createApi>;

/** Resolves after `ms`, or at once when `signal` aborts. */
export const pause = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((done) => {
    if (signal?.aborted) return done();
    const end = () => {
      clearTimeout(id);
      signal?.removeEventListener('abort', end);
      done();
    };
    const id = setTimeout(end, ms);
    signal?.addEventListener('abort', end);
  });

const SLOWEST_MS = 15_000;

/** Asks for news again and again until `signal` aborts or there is no point. A break in the line is waited out. */
export async function follow<T extends { version: number }>(
  ask: (after: number, signal: AbortSignal) => Promise<T | null>,
  { onNews, onTrouble, signal }: { onNews: (news: T) => void; onTrouble: (trouble: Trouble | null) => void; signal: AbortSignal },
) {
  let after = -1;
  let wait = 1000;
  while (!signal.aborted) {
    try {
      const news = await ask(after, signal);
      if (signal.aborted) return;
      onTrouble(null);
      wait = 1000;
      if (news) {
        after = news.version;
        onNews(news);
      }
    } catch (error) {
      if (signal.aborted) return;
      const trouble = error instanceof ApiError ? error.trouble : 'offline';
      onTrouble(trouble);
      if (trouble !== 'offline' && trouble !== 'busy') return;
      await pause(wait, signal);
      wait = Math.min(SLOWEST_MS, wait * 2);
    }
  }
}
