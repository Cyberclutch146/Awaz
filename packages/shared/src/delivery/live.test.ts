// The phone's real delivery code against the real server, over real HTTP. Needs uv: run `pnpm --filter @awaz/shared test:live`.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { makeReport } from '../fixtures/incidents';
import type { ChannelAttempt } from '../types';
import { ApiError, createApi, follow, type Api, type LiveIncident, type RelayCall } from './api';
import { CannotSend, createOffice, type Packet } from './office';

const token = () => randomBytes(16).toString('base64url');
const freePort = () =>
  new Promise<number>((done) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number };
      s.close(() => done(port));
    });
  });
const soon = (check: () => unknown, timeout = 15_000) => vi.waitFor(check, { timeout, interval: 50 });

describe.runIf(process.env.AWAZ_LIVE)('phone and server', { timeout: 40_000 }, () => {
  let server: ChildProcess;
  let api: Api;
  let base = '';
  let folder = '';
  let port = 0;
  const start = async (more: Record<string, string> = {}) => {
    server = spawn('uv', ['run', 'python', '-m', 'awaz_api', '--port', String(port)], {
      cwd: join(import.meta.dirname, '../../../../services/api'),
      env: { ...process.env, AWAZ_DB: join(folder, 'live.db'), AWAZ_DISPATCH_KEY: 'shared', AWAZ_RELAY: 'simulated', ...more },
      stdio: 'ignore',
      detached: process.platform !== 'win32',
    });
    await soon(async () => expect((await fetch(`${base}/healthz`)).ok).toBe(true), 20_000);
  };
  const stop = async () => {
    const gone = new Promise((done) => server.once('exit', done));
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(server.pid), '/T', '/F']);
    else process.kill(-server.pid!, 'SIGTERM');
    await gone;
  };
  beforeAll(async () => {
    folder = mkdtempSync(join(tmpdir(), 'awaz-live-'));
    port = await freePort();
    base = `http://127.0.0.1:${port}`;
    api = createApi(base);
    await start();
  }, 30_000);
  afterAll(async () => {
    await stop();
    rmSync(folder, { recursive: true, force: true });
  });

  const admin = (...args: string[]) =>
    spawnSync('uv', ['run', '-q', 'python', '-m', 'awaz_api.admin', ...args], {
      cwd: join(import.meta.dirname, '../../../../services/api'),
      env: { ...process.env, AWAZ_DB: join(folder, 'live.db') },
      encoding: 'utf8',
    }).stdout.trim();

  function phone({ code = '', sms = async () => 'sent' as const, calls = [] as RelayCall[] }: { code?: string; sms?: (to: string, text: string) => Promise<'sent'>; calls?: RelayCall[] } = {}) {
    const rows: Partial<Record<string, ChannelAttempt>> = {};
    const heard: string[] = [];
    let saved: Packet[] = [];
    const office = createOffice({ api, sms, ref: token, code: () => code, save: (p) => (saved = structuredClone(p)) });
    const id = token();
    const key = token() + token();
    const ears = {
      onChannel: (a: ChannelAttempt) => void (rows[a.channel] = a),
      onQuestion: (m: { text: string }) => void heard.push(m.text),
      onHelper: (h: { name: string | null }) => void heard.push(`helper ${h.name}`),
      onTaken: () => void heard.push('taken'),
      onPageClosed: () => void heard.push('closed'),
      onAllTold: () => void heard.push('all told'),
      onRing: () => void heard.push('ring here'),
    };
    office.send(
      {
        id, key, report: makeReport('live', '14:03:22', [{ phraseId: 'chest_pain', by: 'user' }]), calls, page: 'waiting', outbox: [], endedAt: null,
        readers: [{ to: '+919800000001', name: 'Mitali', first: 'Help', state: 'waiting', then: [] }],
        seen: { questions: 0, helpers: 0, closed: false },
      },
      ears,
    );
    return { office, id, key, rows, heard, ears, saved: () => saved };
  }

  it('carries a question there and the answer back, and says when each arrived', async () => {
    const p = phone();
    await soon(() => expect(p.rows.incidentPage?.status).toBe('delivered'));
    let page: LiveIncident | undefined;
    const stop = new AbortController();
    follow<LiveIncident>((after, s) => api.read(p.id, after, s), { onNews: (n) => (page = n), onTrouble: () => {}, signal: stop.signal });
    await soon(() => expect(page?.timeline.some((e) => e.channel === 'caregiverSms')).toBe(true));
    await api.ask(p.id, 'Is he breathing?', token());
    await soon(() => expect(p.heard).toContain('Is he breathing?'));
    await soon(() => expect(page?.messages[0].received).toBeTruthy());
    expect(p.office.reply(p.id, 'Yes', () => 'Yes')).toBe('page');
    await soon(() => expect(page?.messages.at(-1)?.text).toBe('Yes'));

    const ref = token();
    const first = await api.going(p.id, 'Ria', ref);
    expect((await api.going(p.id, 'Ria', ref))?.helper).toBe(first?.helper);
    await api.going(p.id, '', token());
    await soon(() => expect(p.heard).toEqual(expect.arrayContaining(['helper Ria', 'helper null'])));
    expect(p.heard.filter((h) => h.startsWith('helper'))).toHaveLength(2);

    await api.take('shared', p.id);
    await soon(() => expect(p.heard).toContain('taken'));
    p.office.end(p.id, 'close', () => 'Over', Date.now());
    await soon(() => expect(page?.status).toBe('closed'));
    await soon(() => expect(p.heard).toContain('all told'));
    stop.abort();
    expect(p.saved()).toEqual([]);

    await expect(api.erase(p.id, 'x'.repeat(44))).rejects.toMatchObject({ trouble: 'refused' });
    await api.erase(p.id, p.key);
    await expect(api.read(p.id, -1)).rejects.toMatchObject({ trouble: 'expired' });
  });

  it('writes to the contact when the phone cannot, and rings them', async () => {
    const texts = { first: 'Help', ok: 'OK', falseAlarm: 'Mistake' };
    const p = phone({
      sms: async () => { throw new CannotSend(); },
      calls: [{ token: token(), name: 'Mitali', phone: '+919800000001', language: 'en', script: 'Help', texts }],
    });
    await soon(() => expect(p.rows.caregiverSms).toMatchObject({ status: 'delivered', server: true, pretend: true }), 20_000);
    await soon(() => expect(p.heard).toContain('helper Mitali'), 20_000);
    expect(p.heard).not.toContain('ring here');
    p.office.halt();
  });

  it('goes on after the server was restarted', async () => {
    const p = phone();
    await soon(() => expect(p.rows.incidentPage?.status).toBe('delivered'));
    await stop();
    p.office.reply(p.id, 'I am upstairs', () => 'x');
    await start();
    await soon(async () => expect((await api.read(p.id, -1))?.messages.map((m) => m.text)).toEqual(['I am upstairs']), 25_000);
    p.office.halt();
  });

  it('makes a page only with a code the operator gave, until it is withdrawn', async () => {
    await stop();
    await start({ AWAZ_CODES: 'yes' });
    const code = admin('add-code', 'Arun');
    expect(code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    await expect(api.checkCode('nonsense')).rejects.toMatchObject({ trouble: 'refused' });
    await expect(api.checkCode('')).rejects.toMatchObject({ trouble: 'refused' });
    await api.checkCode(code.toLowerCase());
    const good = phone({ code });
    await soon(() => expect(good.rows.incidentPage?.status).toBe('delivered'));
    good.office.halt();
    admin('remove-code', 'Arun');
    const bad = phone({ code });
    await soon(() => expect(bad.rows.incidentPage).toMatchObject({ status: 'failed', refused: true }));
    expect(bad.rows.caregiverSms?.status).toBe('delivered');
    bad.office.halt();
    await stop();
    await start();
  });

  it('lets nobody into the console without the key', async () => {
    await expect(api.queue('wrong', -1)).rejects.toBeInstanceOf(ApiError);
    expect((await api.queue('shared', -1))?.incidents.length).toBeGreaterThan(0);
  });
});
