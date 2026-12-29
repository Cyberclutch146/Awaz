import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChannelAttempt, NotCalled } from '../types';
import type { RelayCall } from './api';
import { CannotSend } from './office';
import { ASK_MS, createRinger, NotMade, SOON_MS, type Ringing } from './ringer';

const who = (name: string): RelayCall => ({ token: name, name, phone: '', language: 'bn', script: '' });
const CALL_MS = 20_000;
const later = (ms: number) => vi.advanceTimersByTimeAsync(ms);

function setup(call: (c: RelayCall) => 'rang' | 'pretend' | Error = () => 'rang', able: NotCalled | null = null) {
  const rung: string[] = [];
  const told: ChannelAttempt[] = [];
  let shown: Ringing | null = null;
  let toFront: (() => void) | null = null;
  const place = { front: true, back: () => { place.front = true; toFront?.(); } };
  const ringer = createRinger({
    able: async () => able,
    call: async (c) => {
      const how = call(c);
      if (how instanceof Error) throw how;
      rung.push(c.name);
      await new Promise((r) => setTimeout(r, CALL_MS));
      return how;
    },
    front: () => (place.front ? Promise.resolve() : new Promise((r) => (toFront = r))),
    show: (r) => (shown = r),
    tell: (a) => told.push(a),
  });
  return { ringer, rung, told, place, shown: () => shown };
}

describe('ringer', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('counts down, rings, asks, and goes to the next when nobody says yes', async () => {
    const s = setup();
    s.ringer.start([who('Mitali'), who('Ria')]);
    await later(SOON_MS - 1);
    expect(s.shown()).toMatchObject({ step: 'soon', name: 'Mitali' });
    expect(s.rung).toEqual([]);
    await later(1);
    expect(s.shown()).toEqual({ step: 'calling', name: 'Mitali' });
    await later(CALL_MS);
    expect(s.shown()).toMatchObject({ step: 'ask', name: 'Mitali' });
    await later(ASK_MS + SOON_MS);
    expect(s.rung).toEqual(['Mitali', 'Ria']);
  });

  it('stops at a yes and only then says that somebody answered', async () => {
    const s = setup();
    s.ringer.start([who('Mitali'), who('Ria')]);
    s.ringer.now();
    await later(SOON_MS + CALL_MS);
    expect(s.told.some((a) => a.status === 'delivered')).toBe(false);
    s.ringer.answered(true);
    await later(600_000);
    expect(s.rung).toEqual(['Mitali']);
    expect(s.told.at(-1)).toEqual({ channel: 'caregiverCall', status: 'delivered', name: 'Mitali' });
    expect(s.shown()).toBeNull();
  });

  it('gives everyone two rounds and then says honestly how it went', async () => {
    const s = setup();
    s.ringer.start([who('Mitali'), who('Ria')]);
    await later(600_000);
    expect(s.rung).toEqual(['Mitali', 'Ria', 'Mitali', 'Ria']);
    expect(s.told.at(-1)).toEqual({ channel: 'caregiverCall', status: 'failed', name: 'Mitali, Ria', rang: true });
    s.ringer.again();
    await later(SOON_MS);
    expect(s.rung).toHaveLength(5);
  });

  it('"Stop calling" during the countdown rings nobody', async () => {
    const s = setup();
    s.ringer.start([who('Mitali')]);
    await later(1_000);
    s.ringer.stop();
    await later(600_000);
    expect(s.rung).toEqual([]);
    expect(s.told.at(-1)).toEqual({ channel: 'caregiverCall', status: 'failed', name: 'Mitali' });
  });

  it('stopping or ending during a call rings nobody after it', async () => {
    for (const how of ['stop', 'end'] as const) {
      const s = setup();
      s.ringer.start([who('Mitali'), who('Ria')]);
      await later(SOON_MS + 1_000);
      s.ringer[how]();
      await later(600_000);
      expect(s.rung).toEqual(['Mitali']);
      expect(s.told.filter((a) => a.status === 'delivered')).toEqual([]);
    }
  });

  it('waits until Awaz is on screen again', async () => {
    const s = setup();
    s.place.front = false;
    s.ringer.start([who('Mitali')]);
    await later(120_000);
    expect(s.rung).toEqual([]);
    s.place.back();
    await later(SOON_MS);
    expect(s.rung).toEqual(['Mitali']);
  });

  it('skips who cannot be called, and marks what was only pretended', async () => {
    const s = setup((c) => (c.name === 'Mitali' ? new CannotSend() : 'pretend'));
    s.ringer.start([who('Mitali'), who('Ria')]);
    await later(600_000);
    expect(s.rung).toEqual(['Ria', 'Ria']);
    expect(s.told.at(-1)).toMatchObject({ status: 'failed', name: 'Ria', rang: true, pretend: true });
    const none = setup(() => new CannotSend());
    none.ringer.start([who('Mitali')]);
    await later(600_000);
    expect(none.told.at(-1)).toEqual({ channel: 'caregiverCall', status: 'failed', name: 'Mitali' });
  });

  it('says at once that calls are not allowed, without a countdown', async () => {
    const s = setup(undefined, 'notAllowed');
    s.ringer.start([who('Mitali'), who('Ria')]);
    await later(0);
    expect(s.shown()).toEqual({ step: 'over', names: 'Mitali, Ria', why: 'notAllowed' });
    expect(s.told).toEqual([{ channel: 'caregiverCall', status: 'failed', name: 'Mitali, Ria', why: 'notAllowed' }]);
  });

  it('never says "rang" about a call the phone did not start', async () => {
    const s = setup(() => new NotMade('noStart'));
    s.ringer.start([who('Mitali')]);
    await later(600_000);
    expect(s.told.at(-1)).toEqual({ channel: 'caregiverCall', status: 'failed', name: 'Mitali', why: 'noStart' });
  });

  it('says what it waits for while the phone is in another call', async () => {
    const s = setup();
    s.place.front = false;
    s.ringer.start([who('Mitali')]);
    await later(1_000);
    expect(s.shown()).toEqual({ step: 'held', name: 'Mitali' });
    s.ringer.stop();
    s.place.back();
    await later(60_000);
    expect(s.rung).toEqual([]);
  });
});
