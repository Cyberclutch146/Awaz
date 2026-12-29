import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeReport } from '../fixtures/incidents';
import { statusKey } from '../machine';
import type { ChannelAttempt, Incident, Report } from '../types';
import { ApiError, createApi, follow, type Api, type PhoneEvent, type RelayCall } from './api';
import { fullNumber, mayContact } from './numbers';
import { emergencyNumber, regionIds, regions } from './regions';
import { CannotSend, createOffice, MaybeSent, type Packet } from './office';

const ID = 'AAAAAAAAAAAAAAAAAAAAAA';
const report = makeReport('x', '14:03:22', [{ phraseId: 'chest_pain', by: 'user' }]);
const packet = (more: Partial<Packet> = {}): Packet => ({
  id: ID, key: 'k', report, calls: [],
  readers: [
    { to: '+919800000000', name: null, first: 'first', state: 'waiting', then: [] },
    { to: '+919800000001', name: 'Mitali', first: 'first', state: 'waiting', then: [] },
    { to: '+919800000002', name: 'Ria', first: 'first', state: 'waiting', then: [] },
  ],
  page: 'waiting', outbox: [], seen: { questions: 0, helpers: 0, closed: false }, endedAt: null,
  ...more,
});

type Sent = { to: string; text: string };
function setup({ sms, online = true, relay = false, needs, code = '' }: { sms?: (to: string, tries: number) => 'sent' | 'pretend' | Error | Promise<'sent'>; online?: boolean; relay?: boolean; needs?: string; code?: string } = {}) {
  const sent: Sent[] = [];
  const tries: Record<string, number> = {};
  const events: PhoneEvent[] = [];
  const rows: Record<string, ChannelAttempt> = {};
  const heard: string[] = [];
  const rung: string[][] = [];
  const asked: unknown[] = [];
  const server = { online, created: 0, page: { status: 'active', messages: [], timeline: [], channels: [], version: 1 } as unknown as Incident & { version: number } };
  const net = () => {
    if (!server.online) throw new ApiError('offline');
  };
  const api = {
    create: async (_: string, __: string, ___: Report, ____: RelayCall[], with_: { code?: string; test?: boolean }) => {
      net();
      asked.push(with_);
      if (needs !== undefined && with_.code !== needs) throw new ApiError('refused');
      server.created++;
      return { version: 1, relay };
    },
    events: async (_: string, __: string, list: PhoneEvent[]) => { net(); events.push(...list); return { version: 1, status: 'active' }; },
    read: async (_: string, after: number) => {
      net();
      if (server.page.version <= after) await new Promise((r) => setTimeout(r, 1000));
      return server.page.version > after ? structuredClone(server.page) : null;
    },
  } as unknown as Api;
  let saved: Packet[] = [];
  let n = 0;
  const office = createOffice({
    api,
    sms: async (to, text) => {
      tries[to] = (tries[to] ?? 0) + 1;
      const result = await (sms?.(to, tries[to]) ?? 'sent');
      if (result instanceof Error) throw result;
      sent.push({ to, text });
      return result;
    },
    ref: () => `ref${n++}`,
    code: () => code,
    test: true,
    save: (p) => (saved = structuredClone(p)),
  });
  const ears = {
    onChannel: (a: ChannelAttempt) => (rows[a.channel] = a),
    onQuestion: (m: { text: string }) => heard.push(m.text),
    onHelper: ({ name }: { name: string | null }) => heard.push(`helper ${name}`),
    onPageClosed: () => heard.push('closed'),
    onTaken: () => heard.push('taken'),
    onAllTold: () => heard.push('all told'),
    onRing: (calls: RelayCall[]) => rung.push(calls.map((c) => c.name)),
  };
  return { office, ears, sent, tries, events, rows, heard, rung, asked, server, saved: () => saved };
}
const noSignal = new Error('no signal');
const later = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe('office', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('sends every message once and tells the server which got through', async () => {
    const s = setup();
    s.office.send(packet(), s.ears);
    await later(50);
    expect(s.sent).toHaveLength(3);
    expect(s.rows.sms112.status).toBe('delivered');
    expect(s.rows.caregiverSms).toMatchObject({ status: 'delivered', name: 'Mitali, Ria' });
    expect(s.rows.incidentPage.status).toBe('delivered');
    expect(s.events.map((e) => e.type === 'channel' && `${e.channel} ${e.status} ${e.name ?? ''}`)).toEqual(
      expect.arrayContaining(['sms112 delivered ', 'caregiverSms delivered Mitali, Ria']),
    );
    await later(60_000);
    expect(s.sent).toHaveLength(3);
  });

  it('a message the phone says nothing about holds the calls back for ten seconds and no longer', async () => {
    const s = setup({ online: false, sms: () => new Promise(() => {}) });
    s.office.send(packet({ calls: [{ token: 't', name: 'Mitali', phone: '+919800000001', language: 'en', script: 's' }] }), s.ears);
    await later(9_000);
    expect(s.rung).toEqual([]);
    await later(2_000);
    expect(s.rung).toEqual([['Mitali']]);
    await later(60_000);
    expect(s.rung).toHaveLength(1);
  });

  it('without a code that works still writes to everyone and rings them, and says why there is no page', async () => {
    const s = setup({ needs: 'GOOD', code: 'BAD', relay: true });
    s.office.send(packet({ calls: [{ token: 't', name: 'Mitali', phone: '+919800000001', language: 'en', script: 's' }] }), s.ears);
    await later(60_000);
    expect(s.sent).toHaveLength(3);
    expect(s.rung).toEqual([['Mitali']]);
    expect(s.rows.sms112.status).toBe('delivered');
    expect(statusKey(s.rows.incidentPage)).toBe('status.noCode');
    // Asking again would not help.
    expect(s.asked).toHaveLength(1);
  });

  it('sends its code, and that it is only a test', async () => {
    const s = setup({ needs: 'GOOD', code: 'GOOD' });
    s.office.send(packet(), s.ears);
    await later(50);
    expect(s.asked).toEqual([{ code: 'GOOD', test: true }]);
    expect(s.rows.incidentPage).toEqual({ channel: 'incidentPage', status: 'delivered' });
  });

  it('starts every row as queued', () => {
    const s = setup();
    const seen: string[] = [];
    s.office.send(packet(), { ...s.ears, onChannel: (a) => seen.push(`${a.channel} ${a.status}`) });
    expect(seen.slice(0, 3)).toEqual(['sms112 queued', 'caregiverSms queued', 'incidentPage queued']);
  });

  it('shows no row for the emergency number when nothing goes there', async () => {
    const s = setup();
    s.office.send(packet({ readers: packet().readers.slice(1) }), s.ears);
    await later(10);
    expect(s.rows.sms112).toBeUndefined();
    expect(s.rows.caregiverSms.status).toBe('delivered');
  });

  it('says that the server wrote when this phone could not, and that a dispatcher has it', async () => {
    const s = setup({ sms: () => noSignal });
    s.office.send(packet(), s.ears);
    await later(10);
    expect(s.rows.caregiverSms.status).toBe('retrying');
    const mine = { channel: 'caregiverSms', status: 'delivered', name: 'Mitali', server: true } as const;
    s.server.page = { ...s.server.page, version: 2, takenBy: 'Asha', channels: [mine] };
    await later(2_000);
    expect(s.rows.caregiverSms).toEqual(mine);
    expect(statusKey(s.rows.caregiverSms)).toBe('status.byServer');
    // The phone goes on trying, and does not take it back.
    await later(60_000);
    expect(s.rows.caregiverSms).toEqual(mine);
    expect(s.heard).toEqual(['taken']);
  });

  it('waits longer each time, up to a minute, and never gives up', async () => {
    const s = setup({ sms: () => noSignal });
    s.office.send(packet({ readers: [packet().readers[0]] }), s.ears);
    await later(10);
    expect(s.rows.sms112).toMatchObject({ status: 'retrying', retryInSeconds: 5 });
    await later(5_000);
    expect(s.rows.sms112).toMatchObject({ status: 'retrying', retryInSeconds: 10 });
    await later(600_000);
    expect(s.rows.sms112.retryInSeconds).toBe(60);
    expect(s.tries['+919800000000']).toBeGreaterThan(10);
  });

  it('"Try again now" does not wait', async () => {
    const s = setup({ sms: (_, n) => (n < 3 ? noSignal : 'sent') });
    s.office.send(packet({ readers: [packet().readers[0]] }), s.ears);
    await later(5_100);
    expect(s.rows.sms112.status).toBe('retrying');
    s.office.tryNow(ID);
    await later(10);
    expect(s.rows.sms112.status).toBe('delivered');
  });

  it('stops where trying again cannot help, until the person asks', async () => {
    let allowed = false;
    const s = setup({ sms: () => (allowed ? 'sent' : new CannotSend()) });
    s.office.send(packet(), s.ears);
    await later(120_000);
    expect(s.rows.sms112.status).toBe('failed');
    expect(s.rows.caregiverSms.status).toBe('failed');
    expect(s.tries['+919800000000']).toBe(1);
    allowed = true;
    s.office.tryNow(ID);
    await later(10);
    expect(s.rows.sms112.status).toBe('delivered');
    expect(s.rows.caregiverSms.status).toBe('delivered');
  });

  it('names only the contacts who got it', async () => {
    const s = setup({ sms: (to) => (to.endsWith('1') ? new CannotSend() : 'sent') });
    s.office.send(packet(), s.ears);
    await later(10);
    expect(s.rows.caregiverSms).toMatchObject({ status: 'delivered', name: 'Ria' });
  });

  it('marks what was only pretended, and does not tell the server it happened', async () => {
    const s = setup({ sms: () => 'pretend' });
    s.office.send(packet(), s.ears);
    await later(10);
    expect(s.rows.sms112).toMatchObject({ status: 'delivered', pretend: true });
    expect(s.rows.caregiverSms.pretend).toBe(true);
    expect(s.events).toEqual([]);
  });

  it('without internet the messages still go, and the page follows later with all that was missed', async () => {
    const s = setup({ online: false });
    s.office.send(packet(), s.ears);
    await later(10);
    expect(s.rows.sms112.status).toBe('delivered');
    expect(s.rows.incidentPage.status).toBe('retrying');
    expect(s.office.reply(ID, 'Yes', () => 'Yes')).toBe('sms');
    await later(30_000);
    expect(s.events).toEqual([]);
    s.server.online = true;
    await later(61_000);
    expect(s.server.created).toBe(1);
    expect(s.events.map((e) => e.type)).toContain('reply');
  });

  it('passes questions, helpers and the call on, each once', async () => {
    const s = setup({ relay: true });
    s.office.send(packet({ calls: [{ token: 't', name: 'Mitali', phone: '', language: 'bn', script: '' }] }), s.ears);
    await later(10);
    expect(s.rows.caregiverCall).toMatchObject({ status: 'queued', name: 'Mitali' });
    s.server.page = {
      ...s.server.page, version: 2,
      channels: [{ channel: 'caregiverCall', status: 'delivered', name: 'Ria' }],
      messages: [{ from: 'caregiver', text: 'Door open?', at: '' }, { from: 'user', text: 'No', at: '' }],
      timeline: [{ kind: 'acknowledged', at: '', name: 'Ria' }, { kind: 'acknowledged', at: '' }],
    };
    await later(1_100);
    expect(s.rows.caregiverCall).toMatchObject({ status: 'delivered', name: 'Ria' });
    s.server.page = { ...s.server.page, version: 3, messages: [...s.server.page.messages, { from: 'dispatcher', text: 'Alone?', at: '' }] };
    await later(1_100);
    expect(s.heard).toEqual(['Door open?', 'helper Ria', 'helper null', 'Alone?']);
    s.server.page = { ...s.server.page, version: 4, status: 'closed' };
    await later(1_100);
    expect(s.heard.at(-1)).toBe('closed');
  });

  it('ending tells everyone who was told, stops the rest, and then forgets', async () => {
    const s = setup({ sms: (to) => (to.endsWith('2') ? noSignal : 'sent') });
    s.office.send(packet(), s.ears);
    await later(100);
    s.office.end(ID, 'falseAlarm', (name) => `sorry ${name}`, Date.now());
    await later(200_000);
    expect(s.sent.slice(2)).toEqual([{ to: '+919800000000', text: 'sorry null' }, { to: '+919800000001', text: 'sorry Mitali' }]);
    expect(s.heard).toEqual(['all told']);
    expect(s.tries['+919800000002']).toBe(1);
    expect(s.events.at(-1)?.type).toBe('falseAlarm');
    expect(s.saved()).toEqual([]);
  });

  it('a message that leaves while the person is ending it is followed by the end', async () => {
    const s = setup();
    let release = () => {};
    const slow = createOffice({
      api: null, ref: () => 'r', save: () => {},
      sms: async (to, text) => {
        if (text === 'first') await new Promise<void>((r) => (release = r));
        s.sent.push({ to, text });
        return 'sent';
      },
    });
    slow.send(packet({ page: 'none', readers: [packet().readers[0]] }), s.ears);
    slow.end(ID, 'falseAlarm', () => 'sorry', Date.now());
    release();
    await later(10);
    expect(s.sent.map((m) => m.text)).toEqual(['first', 'sorry']);
  });

  it('ending without internet still reaches the page later', async () => {
    const s = setup({ online: false });
    s.office.send(packet(), s.ears);
    await later(100);
    s.office.end(ID, 'close', () => 'ok', Date.now());
    await later(100);
    expect(s.saved()).toHaveLength(1);
    s.server.online = true;
    await later(61_000);
    expect(s.events.at(-1)?.type).toBe('close');
    expect(s.saved()).toEqual([]);
  });

  it('goes on after the app was closed, without sending twice', async () => {
    const first = setup({ sms: (to) => (to.endsWith('0') ? 'sent' : noSignal), online: false });
    first.office.send(packet(), first.ears);
    await later(100);
    const kept = first.saved();
    const next = setup();
    next.office.resume(kept, ID, next.ears, Date.now());
    await later(100);
    expect(next.sent.map((m) => m.to)).toEqual(['+919800000001', '+919800000002']);
    expect(next.server.created).toBe(1);
  });

  it('after a restart an incident that is not on screen only says it is over', async () => {
    const s = setup();
    const readers = packet().readers.map((l, i) => ({ ...l, state: i ? ('waiting' as const) : ('sent' as const) }));
    s.office.resume([packet({ readers, page: 'made', outbox: [{ type: 'close', ref: 'r' }] })], null, s.ears, Date.now());
    await later(100);
    expect(s.sent).toEqual([]);
    expect(s.events.map((e) => e.type)).toEqual(['close']);
    expect(s.saved()).toEqual([]);
  });

  it('a page the server has forgotten does not keep the phone busy', async () => {
    const s = setup();
    s.office.send(packet({ readers: [] }), s.ears);
    await later(10);
    s.server.online = true;
    const gone = createOffice({
      api: { create: async () => ({ version: 1, relay: false }), events: async () => { throw new ApiError('expired'); }, read: async () => { throw new ApiError('expired'); } } as unknown as Api,
      sms: async () => 'sent', ref: () => 'r', save: () => {},
    });
    gone.send(packet({ readers: [] }), s.ears);
    await later(10);
    gone.reply(ID, 'x', () => 'x');
    gone.end(ID, 'close', () => '', Date.now());
    await later(100);
    expect(gone.packet(ID)).toBeNull();
    expect(vi.getTimerCount()).toBeLessThan(3);
  });

  it('what the person sent by hand is not sent again, and is not followed up by itself', async () => {
    const s = setup({ sms: () => noSignal });
    s.office.send(packet(), s.ears);
    await later(10);
    s.office.sentByHand(ID, '+919800000000');
    s.office.sentByHand(ID, '+919800000002');
    expect(s.rows.sms112.status).toBe('delivered');
    expect(s.rows.caregiverSms).toMatchObject({ status: 'delivered', name: 'Ria' });
    await later(100_000);
    expect(s.tries['+919800000000']).toBe(1);
    expect(s.tries['+919800000001']).toBeGreaterThan(3);
    s.office.end(ID, 'close', () => 'ok', Date.now());
    await later(100_000);
    expect(s.sent).toEqual([]);
  });

  it('what comes later arrives in order, and nothing older arrives after the end', async () => {
    let signal = true;
    const s = setup({ sms: () => (signal ? 'sent' : noSignal) });
    s.office.send(packet({ page: 'none', readers: [packet().readers[1]] }), s.ears);
    await later(10);
    signal = false;
    s.office.silent(ID, 'x', () => 'silent');
    await later(8_000);
    s.office.moved(ID, { lat: 1, lon: 2, accuracy_m: 3 }, () => 'first', () => 'moved');
    signal = true;
    await later(60_000);
    expect(s.sent.map((m) => m.text)).toEqual(['first', 'silent', 'moved']);
    signal = false;
    s.office.silent(ID, 'x', () => 'silent again');
    await later(8_000);
    s.office.end(ID, 'close', () => 'fine', Date.now());
    await later(1_000);
    expect(s.heard).toEqual([]);
    signal = true;
    await later(100_000);
    expect(s.sent.map((m) => m.text)).toEqual(['first', 'silent', 'moved', 'fine']);
    expect(s.heard).toEqual(['all told']);
  });

  it('a better place gets into a message that has not left, and follows one that has', async () => {
    const releases: (() => void)[] = [];
    let signal = false;
    const sent: string[] = [];
    const s = setup();
    const office = createOffice({
      api: null, ref: () => 'r', save: () => {},
      sms: async (to, text) => {
        if (to.endsWith('0')) await new Promise<void>((r) => releases.push(r));
        else if (!signal) throw noSignal;
        sent.push(`${to.slice(-1)} ${text}`);
        return 'sent';
      },
    });
    office.send(packet({ page: 'none', readers: packet().readers.slice(0, 2) }), s.ears);
    await later(100);
    office.moved(ID, { lat: 1, lon: 2, accuracy_m: 3 }, () => 'first, better', () => 'moved');
    releases.forEach((f) => f());
    signal = true;
    await later(6_000);
    releases.forEach((f) => f());
    await later(100);
    expect(sent.sort()).toEqual(['0 first', '0 moved', '1 first, better']);
  });

  it('an answer goes to the page while it works, and by SMS when there is none', async () => {
    const s = setup();
    s.office.send(packet(), s.ears);
    await later(50);
    expect(s.office.reply(ID, 'Yes', () => 'by sms')).toBe('page');
    s.server.page = { ...s.server.page, version: 2, status: 'closed' };
    await later(1_100);
    expect(s.heard).toEqual(['closed']);
    expect(s.office.reply(ID, 'I cannot breathe', () => 'by sms')).toBe('sms');
    await later(50);
    expect(s.sent.filter((m) => m.text === 'by sms')).toHaveLength(3);
    const alone = setup({ sms: () => 'pretend' });
    alone.office.send(packet({ page: 'none' }), alone.ears);
    await later(50);
    expect(alone.office.reply(ID, 'Yes', () => '')).toBe('pretend');
    const stuck = setup({ sms: () => new CannotSend() });
    stuck.office.send(packet({ page: 'none' }), stuck.ears);
    await later(50);
    expect(stuck.office.reply(ID, 'Yes', () => '')).toBe('none');
  });

  it('a phone that never confirms sends twice, not for ever', async () => {
    const s = setup({ sms: () => new MaybeSent() });
    s.office.send(packet({ page: 'none', readers: [packet().readers[0]] }), s.ears);
    await later(600_000);
    expect(s.tries['+919800000000']).toBe(2);
    expect(s.rows.sms112).toMatchObject({ status: 'delivered', unsure: true });
  });

  const call = (name: string): RelayCall => ({ token: name, name, phone: '', language: 'bn', script: '' });

  it('without a server that calls, this phone rings the contacts, once, and after every message', async () => {
    let release = () => {};
    for (const [online, relay, page] of [[true, false, 'waiting'], [false, true, 'waiting'], [true, true, 'none']] as const) {
      const s = setup({ online, relay });
      s.office.send(packet({ page, calls: [call('Mitali'), call('Ria')] }), s.ears);
      await later(10);
      expect(s.rung).toEqual([['Mitali', 'Ria']]);
      s.server.online = true;
      await later(120_000);
      expect(s.rung).toHaveLength(1);
      // The server never gets calls this phone is making.
      expect(s.office.packet(ID)?.calls).toEqual([]);
      s.office.halt();
    }
    const s = setup();
    const slow = createOffice({ api: null, ref: () => 'r', save: () => {}, sms: () => new Promise((r) => (release = () => r('sent'))) });
    slow.send(packet({ page: 'none', readers: [packet().readers[0]], calls: [call('Mitali')] }), s.ears);
    await later(5_000);
    expect(s.rung).toEqual([]);
    release();
    await later(10);
    expect(s.rung).toHaveLength(1);
  });

  it('a server that calls is left to it, and a restart rings nobody twice', async () => {
    const s = setup({ relay: true });
    s.office.send(packet({ calls: [call('Mitali')] }), s.ears);
    await later(10_000);
    expect(s.rung).toEqual([]);
    const off = setup({ online: false });
    off.office.send(packet({ calls: [call('Mitali')] }), off.ears);
    await later(10);
    const again = setup();
    again.office.resume(off.saved(), ID, again.ears, Date.now());
    await later(60_000);
    expect(off.rung).toHaveLength(1);
    expect(again.rung).toEqual([]);
  });

  it('tells a message that left from one that arrived', async () => {
    const s = setup();
    s.office.send(packet(), s.ears);
    await later(10);
    expect(s.rows.caregiverSms.arrived).toBeUndefined();
    s.office.arrived(ID, '+919800000001');
    expect(s.rows.caregiverSms.arrived).toBeUndefined(); // Ria's phone has not said so yet.
    s.office.arrived(ID, '+919800000002');
    s.office.arrived(ID, '+919800000000');
    expect(s.rows.caregiverSms.arrived).toBe(true);
    expect(s.rows.sms112.arrived).toBe(true);
  });

  it('a delivery report that comes before the phone says "sent" is not lost', async () => {
    const s = setup({ sms: (_, n) => (n < 2 ? new MaybeSent() : 'sent') });
    s.office.send(packet({ readers: [packet().readers[0]] }), s.ears);
    await later(10);
    s.office.arrived(ID, '+919800000000');
    await later(6_000);
    expect(s.rows.sms112).toMatchObject({ status: 'delivered', arrived: true });
  });

  it('nobody is rung about something that ended before the page was made', async () => {
    const s = setup({ online: false });
    const p = packet({ calls: [{ token: 't', name: 'Mitali', phone: '', language: 'bn', script: '' }] });
    s.office.send(p, s.ears);
    await later(100);
    s.office.end(ID, 'falseAlarm', () => 'sorry', Date.now());
    expect(p.calls).toEqual([]);
  });

  it('forgets everything at once', async () => {
    const s = setup({ sms: () => noSignal, online: false });
    s.office.send(packet(), s.ears);
    await later(10);
    s.office.halt();
    await later(10);
    expect(s.saved()).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('numbers', () => {
  it('knows the emergency lines that look like ordinary numbers', () => {
    for (const typed of ['7233000100', '+91 72330 00100', '07233000100', '7570000100']) {
      expect(mayContact(typed, 'anyone')).toBeNull();
      expect(mayContact(typed, [typed])).toBeNull();
    }
    // Whatever the table of states names is blocked, so a new row cannot open a way round.
    for (const id of regionIds) if (regions[id].number) expect(mayContact(regions[id].number!, 'anyone'), id).toBeNull();
  });
  it('opens the real number only in a release, and a text line only when the state confirms it', () => {
    for (const id of regionIds) for (const way of ['call', 'text'] as const) {
      expect(emergencyNumber(way, id, false, '+919800000001')).toBe('+919800000001');
      expect(emergencyNumber(way, id, false, null)).toBeNull();
    }
    expect(emergencyNumber('call', 'WB', true, null)).toBe('112');
    expect(emergencyNumber('text', 'WB', true, null)).toBeNull();
    expect(emergencyNumber('text', 'BR', true, null)).toBe('112');
    expect(emergencyNumber('text', 'UP', true, null)).toBe('7233000100');
    expect(emergencyNumber('text', 'other', true, null)).toBeNull();
  });

  it.each([['98000 00001', '+919800000001'], ['+91 98000-00001', '+919800000001'], ['09800000001', '+919800000001'], ['919800000001', '+919800000001'], ['+1 555 010 0123', '+15550100123']])('%s', (typed, full) =>
    expect(fullNumber(typed)).toBe(full),
  );

  it.each(['112', '+91112', '91112', '0112', '100', '101', '108', '1091', '1098', '911', '999', '00112', '+112', '112112', '112112112', '11 2', '1,1,2', '112;98000', '*112#', '', '+91XXXXXXXXXX', '98000000'])('never contacts %s', (typed) => {
    expect(mayContact(typed, 'anyone')).toBeNull();
    expect(mayContact(typed, [typed])).toBeNull();
  });

  it('contacts only listed numbers in a test build', () => {
    expect(mayContact('98000 00001', ['+919800000001'])).toBe('+919800000001');
    expect(mayContact('98000 00002', ['+919800000001'])).toBeNull();
    expect(mayContact('98000 00001', [])).toBeNull();
  });
});

describe('api', () => {
  const answer = (status: number, body?: unknown) => (async () => new Response(body === undefined ? null : JSON.stringify(body), { status })) as unknown as typeof fetch;
  it.each([[404, 'missing', false], [410, 'expired', false], [409, 'over', false], [422, 'refused', false], [429, 'busy', true], [503, 'busy', true]] as const)('%i is %s', async (status, trouble, again) => {
    const error = await createApi('', answer(status)).read('x', 0).catch((e: ApiError) => e) as ApiError;
    expect([error.trouble, error.worthRetrying]).toEqual([trouble, again]);
  });

  it('a line that hangs counts as offline', async () => {
    vi.useFakeTimers();
    const hang = ((_: string, { signal }: RequestInit) => new Promise((_, no) => signal!.addEventListener('abort', () => no(new Error('aborted'))))) as typeof fetch;
    const asked = createApi('', hang).going('x', '', 'r').catch((e: ApiError) => e.trouble);
    await later(12_000);
    expect(await asked).toBe('offline');
    vi.useRealTimers();
  });

  it('following waits out a broken line, and stops for good when the link has expired', async () => {
    vi.useFakeTimers();
    const said: (string | null)[] = [];
    const news: number[] = [];
    const script = [new ApiError('offline'), { version: 3 }, null, new ApiError('expired')];
    const asked: number[] = [];
    const done = follow(async (after) => {
      asked.push(after);
      const next = script.shift()!;
      if (next instanceof Error) throw next;
      return next;
    }, { onNews: (n) => news.push(n.version), onTrouble: (t) => said.push(t), signal: new AbortController().signal });
    await later(60_000);
    await done;
    expect(said).toEqual(['offline', null, null, 'expired']);
    expect([news, asked]).toEqual([[3], [-1, -1, 3, 3]]);
    vi.useRealTimers();
  });
});
