// Rings the contacts from this phone, one after another, when no server does it. Knows nothing about React or the phone.
import type { ChannelAttempt, NotCalled } from '../types';
import { pause, type RelayCall } from './api';
import { CannotSend } from './office';

/** Time to stop a call before it starts, and to answer "Did they answer?" before the next one is rung. */
export const SOON_MS = 8_000;
export const ASK_MS = 15_000;
const ROUNDS = 2;
/** Longer than this in front of a call, and the person is told what Awaz waits for. */
const HELD_MS = 1_000;

/** The phone was asked to call, and did not. */
export class NotMade extends Error {
  constructor(readonly why: NotCalled) {
    super(why);
  }
}

export type Ringing =
  | { step: 'soon' | 'ask'; name: string; until: number }
  /** `held`: the phone is in another call, and this one waits for its end. */
  | { step: 'calling' | 'held'; name: string }
  /** Everyone was rung, or the person stopped it: both can be started again. */
  | { step: 'over'; names: string; why?: NotCalled };

export type RingerTools = {
  /** What already now stops every one of these calls, so that nobody waits for a call that cannot come. */
  able: (calls: RelayCall[]) => Promise<NotCalled | null>;
  /** Resolves when the call is over. The phone cannot tell whether anyone answered. */
  call: (call: RelayCall) => Promise<'rang' | 'pretend'>;
  /**
   * Resolves when Awaz is on screen and the phone is in no other call: Android starts no call from behind another app,
   * and a second call would put the first, perhaps to 112, on hold.
   */
  front: (signal: AbortSignal) => Promise<void>;
  show: (ringing: Ringing | null) => void;
  tell: (attempt: ChannelAttempt) => void;
};

export function createRinger({ able, call, front, show, tell }: RingerTools) {
  let calls: RelayCall[] = [];
  let run: AbortController | null = null;
  /** Cuts the wait on screen short. */
  let step = new AbortController();
  let answer: boolean | null = null;
  let rung = new Set<string>();

  const clear = async (name: string, signal: AbortSignal) => {
    const held = setTimeout(() => !signal.aborted && show({ step: 'held', name }), HELD_MS);
    await front(signal);
    clearTimeout(held);
  };

  const wait = async (what: 'soon' | 'ask', name: string, ms: number, signal: AbortSignal) => {
    await clear(name, signal);
    if (signal.aborted) return;
    step = new AbortController();
    const cut = () => step.abort();
    signal.addEventListener('abort', cut);
    show({ step: what, name, until: Date.now() + ms });
    await pause(ms, step.signal);
    signal.removeEventListener('abort', cut);
  };

  async function ringAll(signal: AbortSignal) {
    const cannot = new Set<RelayCall>();
    let pretend = false;
    let why = await able(calls).catch(() => null);
    if (signal.aborted) return;
    const mark = () => (pretend ? { pretend: true } : {});
    for (let round = 0; round < ROUNDS && why !== 'notAllowed'; round++) {
      for (const c of calls) {
        if (cannot.has(c)) continue;
        tell({ channel: 'caregiverCall', status: 'queued', name: c.name });
        await wait('soon', c.name, SOON_MS, signal);
        // The person may have gone to another app during the countdown.
        await clear(c.name, signal);
        if (signal.aborted) return;
        show({ step: 'calling', name: c.name });
        tell({ channel: 'caregiverCall', status: 'sending', name: c.name });
        try {
          pretend = (await call(c)) === 'pretend';
        } catch (error) {
          // No permission or no usable number will not get better in the second round. A busy line may.
          if (error instanceof CannotSend) cannot.add(c);
          why = error instanceof NotMade ? error.why : why;
          if (signal.aborted) return;
          continue;
        }
        rung.add(c.name);
        if (signal.aborted) return;
        answer = null;
        await wait('ask', c.name, ASK_MS, signal);
        if (signal.aborted) return;
        if (answer) {
          tell({ channel: 'caregiverCall', status: 'delivered', name: c.name, ...mark() });
          return show(null);
        }
      }
    }
    const names = (rung.size ? [...rung] : calls.map((c) => c.name)).join(', ');
    tell({ channel: 'caregiverCall', status: 'failed', name: names, ...(rung.size ? { rang: true } : why && { why }), ...mark() });
    show({ step: 'over', names, ...(!rung.size && why && { why }) });
  }

  const begin = () => {
    run?.abort();
    if (!calls.length) return;
    rung = new Set();
    run = new AbortController();
    void ringAll(run.signal);
  };

  return {
    start(list: RelayCall[]) {
      calls = list;
      begin();
    },
    /** "Call now", without waiting for the countdown. */
    now: () => step.abort(),
    /** "Did they answer?" No, or no word, rings the next one. */
    answered(yes: boolean) {
      answer = yes;
      step.abort();
    },
    /** The person has had enough of it. Can be started again. */
    stop() {
      if (!run || run.signal.aborted) return;
      run.abort();
      const names = (rung.size ? [...rung] : calls.map((c) => c.name)).join(', ');
      tell({ channel: 'caregiverCall', status: 'failed', name: names, ...(rung.size && { rang: true }) });
      show({ step: 'over', names });
    },
    again: begin,
    /** Somebody is coming, or it is over. Nothing more is said about it. */
    end() {
      run?.abort();
      run = null;
      calls = [];
      show(null);
    },
  };
}
export type Ringer = ReturnType<typeof createRinger>;
