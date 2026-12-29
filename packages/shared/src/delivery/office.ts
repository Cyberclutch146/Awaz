// Gets a report out by every way there is, and keeps trying. Knows nothing about React or the phone: those are passed in.
import type { Channel, ChannelAttempt, Message, Report } from '../types';
import { fullNumber } from './numbers';
import { ApiError, follow, pause, type Api, type PhoneEvent, type RelayCall } from './api';

/** Trying again will not help: no permission, no number, no way to send. */
export class CannotSend extends Error {}
/** The phone never said whether the message left. */
export class MaybeSent extends Error {}

/**
 * One person to write to, and what they still have to get, in order. `name` is null for the emergency number.
 * "hand": the person wrote to them themselves, from the phone's own messages.
 */
export type Reader = {
  to: string;
  name: string | null;
  first: string;
  state: 'waiting' | 'sent' | 'hand' | 'pretend' | 'cannot';
  then: { kind: Kind; text: string }[];
  /** Tries that ended without a word from the phone. */
  unsure?: number;
  /** Their phone has confirmed a message of this incident. */
  arrived?: boolean;
};
type Kind = 'moved' | 'silent' | 'reply' | 'end';
/** The text for one reader, in their language. */
export type Words = (name: string | null) => string;

/** All that must outlive the app being closed. */
export type Packet = {
  id: string;
  key: string;
  report: Report;
  calls: RelayCall[];
  readers: Reader[];
  page: 'none' | 'waiting' | 'made' | 'cannot';
  outbox: PhoneEvent[];
  /** How many questions and offers of help the app has already been told about. */
  seen: { questions: number; helpers: number; closed: boolean; taken?: string };
  endedAt: number | null;
  /** This phone took the calls over from the server. They are not started again after a restart. */
  rungHere?: boolean;
};

export type Tools = {
  api: Api | null;
  /** Resolves once the message has left the phone. "pretend" when this build sends nothing. */
  sms: (to: string, text: string, incident: string) => Promise<'sent' | 'pretend'>;
  ref: () => string;
  /** What the operator gave this phone, as it is when a page is made. */
  code?: () => string;
  /** This is not a release, and what it reports is no emergency. */
  test?: boolean;
  save: (packets: Packet[]) => void;
};
export type Helper = { name: string | null; pretend?: boolean };
export type Ears = {
  onChannel: (attempt: ChannelAttempt) => void;
  onQuestion: (message: Message) => void;
  /** Somebody is on the way. The name is null when they did not say who. */
  onHelper: (helper: Helper) => void;
  /** A dispatcher has the report in hand. */
  onTaken: () => void;
  /** No server will ring the contacts, so this phone has to. Comes once, after every message has had its first try or ten seconds. */
  onRing: (calls: RelayCall[]) => void;
  /** Someone with the link ended the incident on the live page. */
  onPageClosed: () => void;
  /** Everyone who got the message has now got its end as well. */
  onAllTold: () => void;
};
/** What became of an answer: on the live page, by SMS, still trying, only pretended, or nobody to send it to. */
export type ReplyWent = 'page' | 'sms' | 'later' | 'pretend' | 'none';

const FIRST_WAIT_MS = 5_000;
const LONGEST_WAIT_MS = 60_000;
const KEEP_ENDED_MS = 24 * 3600_000;
/** After this many silences the message counts as sent, or everyone would get it again and again. */
const SILENCES = 2;
/** A message without an answer from the phone holds the calls back no longer than this. */
const CALL_ANYWAY_MS = 10_000;

export function createOffice(tools: Tools) {
  const packets: Packet[] = [];
  const running = new Map<string, Desk>();
  const save = () => tools.save(packets);

  class Desk {
    private stop = new AbortController();
    /** Cuts short every wait between two tries. */
    private nudge = new AbortController();
    private busy = new Set<string>();
    private flying = new Set<Reader>();
    private online = false;
    private lost = false;
    /** Readers whose first message has been tried at least once. */
    private tried = new Set<Reader>();
    /** There is no page yet and it has failed once, or there is one and its server calls nobody. */
    private noRelay = false;
    /** The server did not take this phone's code. */
    private refused = false;
    /** The contacts the server wrote to, because this phone could not. */
    private byServer: ChannelAttempt | null = null;

    private patience: ReturnType<typeof setTimeout> | null = null;
    private late = false;

    constructor(readonly p: Packet, private ears: Ears | null) {}

    /** Starts whatever is not finished yet. Safe to call again. */
    go() {
      const { p } = this;
      p.readers.forEach((reader, i) => this.owed(reader) && this.keep(`reader${i}`, () => this.write(reader), (s, wait) => this.showReader(reader, s, wait), () => this.owed(reader)));
      if (p.page === 'waiting' && tools.api) this.keep('page', () => this.makePage(tools.api!), (status, retryInSeconds) => {
        if (status === 'failed') p.page = 'cannot';
        if (status === 'failed' || status === 'retrying') this.noRelay = true;
        this.tell({ channel: 'incidentPage', status, ...(retryInSeconds && { retryInSeconds }), ...(this.refused && status === 'failed' && { refused: true }) });
        this.ring();
      });
      this.flush();
      this.listen();
      this.ring();
      this.settle();
    }

    tryNow() {
      this.p.readers.forEach((r) => r.state === 'cannot' && (r.state = 'waiting'));
      if (this.p.page === 'cannot') this.p.page = 'waiting';
      this.hurry();
    }

    /** An answer goes to the live page. Without a page that works, or without internet, it goes by SMS. */
    reply(text: string, words: Words): ReplyWent {
      const { p } = this;
      const page = (p.page === 'made' || p.page === 'waiting') && !p.seen.closed;
      if (page) this.event({ type: 'reply', text, ref: tools.ref() });
      if (page && p.page === 'made' && this.online) return 'page';
      this.queue(words, 'reply');
      if (p.readers.some((r) => r.state === 'sent')) return 'sms';
      if (page || p.readers.some((r) => r.state === 'waiting')) return 'later';
      return p.readers.some((r) => r.state === 'pretend') ? 'pretend' : 'none';
    }

    silent(text: string, words: Words) {
      this.event({ type: 'silent', text, ref: tools.ref() });
      this.queue(words, 'silent');
    }

    /** Whoever has the first message hears where the person is now. The others get it in their first one. */
    moved(place: { lat: number; lon: number; accuracy_m: number | null }, first: Words, words: Words) {
      this.event({ type: 'location', ...place, ref: tools.ref() });
      for (const r of this.p.readers) {
        if (r.state === 'waiting') r.first = first(r.name);
        if (r.state === 'sent' || this.flying.has(r)) r.then = [...r.then.filter((t) => t.kind !== 'moved'), { kind: 'moved', text: words(r.name) }];
      }
      save();
      this.go();
    }

    arrived(to: string) {
      const reader = this.p.readers.find((r) => (fullNumber(r.to) ?? r.to) === to);
      if (!reader || reader.arrived) return;
      reader.arrived = true;
      if (reader.state === 'sent') this.showReader(reader, 'delivered');
    }

    byHand(to: string) {
      const reader = this.p.readers.find((r) => r.to === to);
      if (!reader || reader.state === 'sent') return;
      reader.state = 'hand';
      reader.then = [];
      this.showReader(reader, 'delivered');
    }

    end(type: 'close' | 'falseAlarm', words: Words, at: number) {
      const { p } = this;
      p.endedAt = at;
      // Nobody is rung about something that is over.
      if (p.page === 'waiting') p.calls = [];
      this.event({ type, ref: tools.ref() });
      // The end replaces whatever they had not got yet, so nothing older can arrive after it.
      for (const r of p.readers) r.then = r.state === 'sent' || this.flying.has(r) ? [{ kind: 'end', text: words(r.name) }] : [];
      save();
      this.hurry();
    }

    halt() {
      if (this.patience) clearTimeout(this.patience);
      this.stop.abort();
      this.nudge.abort();
    }

    // ----

    /** Hands the calls to this phone, unless a server has them or still may take them. Never to both. */
    private ring() {
      const { p } = this;
      if (!this.ears || p.endedAt !== null || !p.calls.length) return;
      if (p.page === 'made' && !this.noRelay) return;
      if (p.page === 'waiting' && tools.api && !this.noRelay) return;
      // A call can hold a message up, so every message goes first.
      if (!this.late && p.readers.some((r) => r.state === 'waiting' && !this.tried.has(r))) {
        this.patience ??= setTimeout(() => {
          this.late = true;
          this.ring();
        }, CALL_ANYWAY_MS);
        return;
      }
      const { calls } = p;
      p.calls = [];
      p.rungHere = true;
      save();
      this.ears.onRing(calls);
    }

    private hurry() {
      this.nudge.abort();
      this.nudge = new AbortController();
      this.go();
    }

    private event(event: PhoneEvent) {
      if (this.p.page === 'none' || this.p.page === 'cannot') return;
      this.p.outbox.push(event);
      save();
      this.flush();
    }

    private queue(words: Words, kind: Kind) {
      for (const r of this.p.readers) if (r.state === 'sent' || r.state === 'waiting') r.then.push({ kind, text: words(r.name) });
      save();
      this.go();
    }

    private tell(attempt: ChannelAttempt) {
      save();
      if (this.p.endedAt === null) this.ears?.onChannel(attempt);
    }

    private report(channel: 'sms112' | 'caregiverSms', status: 'delivered' | 'failed', name?: string) {
      this.event({ type: 'channel', channel, status, ref: tools.ref(), ...(name && { name }) });
    }

    /** Tries until it works, it cannot work, or it is not needed any more. */
    private async keep(what: string, work: () => Promise<void>, show: (status: ChannelAttempt['status'], retryInSeconds?: number) => void, needed = () => true) {
      if (this.busy.has(what)) return;
      this.busy.add(what);
      let wait = FIRST_WAIT_MS;
      const over = () => this.stop.signal.aborted || !needed();
      try {
        while (!over()) {
          show('sending');
          try {
            await work();
            show('delivered');
            return;
          } catch (error) {
            if (this.stop.signal.aborted) return;
            if (error instanceof CannotSend || (error instanceof ApiError && !error.worthRetrying)) return show('failed');
            if (over()) return;
            show('retrying', wait / 1000);
            await pause(wait, this.nudge.signal);
            wait = Math.min(LONGEST_WAIT_MS, wait * 2);
          }
        }
      } finally {
        this.busy.delete(what);
        // Something may have been added in the moment between the last look and here.
        if (!this.stop.signal.aborted) this.go();
      }
    }

    /** Whether this reader still has to get something. The first message does not go out once it is over. */
    private owed = (r: Reader) => (r.state === 'waiting' ? this.p.endedAt === null : r.state === 'sent' && r.then.length > 0);

    /** The next thing for one reader. One at a time, so they arrive in order. */
    private async write(r: Reader) {
      const first = r.state === 'waiting';
      const next = r.then[0];
      this.flying.add(r);
      try {
        const how = await this.sms(r, first ? r.first : next.text);
        // Written to by hand while it was on its way: then both arrive, and the person knows of theirs.
        if (first && r.state === 'waiting') r.state = how;
        if (how === 'pretend') r.then = [];
        else if (!first) r.then = r.then.filter((t) => t !== next);
        save();
      } finally {
        this.flying.delete(r);
        this.tried.add(r);
      }
    }

    private async sms(r: Reader, text: string) {
      try {
        const how = await tools.sms(r.to, text, this.p.id);
        r.unsure = 0;
        return how;
      } catch (error) {
        if (!(error instanceof MaybeSent)) throw error;
        r.unsure = (r.unsure ?? 0) + 1;
        if (r.unsure < SILENCES) throw error;
        return 'sent';
      }
    }

    private showReader(reader: Reader, status: ChannelAttempt['status'], retryInSeconds?: number) {
      if (status === 'failed') {
        // A later message that cannot go is dropped; the first one is offered to the person's own hand.
        if (reader.state === 'waiting') reader.state = 'cannot';
        else {
          reader.then = [];
          this.lost = true;
        }
      }
      if (reader.state === 'sent' && status !== 'delivered') return save();
      const more = { ...(retryInSeconds && { retryInSeconds }), ...(reader.unsure && !reader.arrived && status === 'delivered' && { unsure: true }), ...(reader.arrived && status === 'delivered' && { arrived: true }) };
      if (reader.name === null) {
        const pretend = reader.state === 'pretend';
        if ((status === 'delivered' && !pretend) || status === 'failed') this.told('sms112', status);
        return this.tell({ channel: 'sms112', status, ...more, ...(pretend && { pretend }) });
      }
      // All contacts share one row, which names those who got it. One who cannot be reached never hides one who was.
      const all = this.p.readers.filter((r) => r.name !== null);
      const names = (list: Reader[]) => list.map((r) => r.name).join(', ');
      const got = all.filter((r) => r.state === 'sent' || r.state === 'hand');
      if (got.length) {
        const name = names(got);
        if (status === 'delivered') this.told('caregiverSms', 'delivered', name);
        return this.tell({ channel: 'caregiverSms', status: 'delivered', name, ...(got.every((r) => r.arrived) ? { arrived: true } : got.every((r) => r.unsure && !r.arrived) && { unsure: true }) });
      }
      if (this.byServer) {
        if (status === 'failed') this.told('caregiverSms', 'failed');
        return this.tell(this.byServer);
      }
      // Nor does one who was only pretended hide one who really did not get it.
      const open = all.filter((r) => r.state !== 'pretend');
      if (!open.length) return this.tell({ channel: 'caregiverSms', status: 'delivered', name: names(all), pretend: true });
      if (status === 'delivered' || (status === 'failed' && open.some((r) => r.state === 'waiting'))) return save();
      if (status === 'failed') this.told('caregiverSms', 'failed');
      this.tell({ channel: 'caregiverSms', status, name: names(open), ...more });
    }

    /** The page hears each result once, not again with every later message. */
    private told(channel: 'sms112' | 'caregiverSms', status: 'delivered' | 'failed', name?: string) {
      const news = `${status} ${name ?? ''}`;
      if (this.lastTold.get(channel) === news) return;
      this.lastTold.set(channel, news);
      this.report(channel, status, name);
    }
    private lastTold = new Map<string, string>();

    private async makePage(api: Api) {
      const { p } = this;
      this.refused = false;
      const { relay } = await api.create(p.id, p.key, p.report, p.calls, { code: tools.code?.(), test: tools.test }).then(
        (a) => a ?? { relay: false },
        (error: unknown) => {
          this.refused = error instanceof ApiError && error.trouble === 'refused';
          throw error;
        },
      );
      p.page = 'made';
      this.online = true;
      this.noRelay = !relay;
      if (relay && p.calls.length) this.tell({ channel: 'caregiverCall', status: 'queued', name: p.calls[0].name });
      this.flush();
      this.listen();
    }

    private pageClosed() {
      if (this.p.seen.closed || this.p.endedAt !== null) return;
      this.p.seen.closed = true;
      save();
      this.ears?.onPageClosed();
    }

    private flush() {
      const { p } = this;
      const { api } = tools;
      if (!api || p.page !== 'made' || !p.outbox.length) return;
      this.keep('outbox', async () => {
        while (p.outbox.length) {
          const batch = p.outbox.slice(0, 50);
          const answer = await api.events(p.id, p.key, batch);
          p.outbox.splice(0, batch.length);
          this.online = true;
          save();
          if (answer && answer.status !== 'active') this.pageClosed();
        }
      }, (status) => {
        if (status === 'retrying') this.online = false;
        // The page is gone: there is nobody left to tell there.
        if (status === 'failed') {
          p.outbox.length = 0;
          p.page = 'cannot';
        }
      });
    }

    private listen() {
      const { p } = this;
      const { api } = tools;
      if (!api || p.page !== 'made' || p.endedAt !== null || p.seen.closed || this.busy.has('listen')) return;
      this.busy.add('listen');
      const stop = new AbortController();
      const end = () => stop.abort();
      this.stop.signal.addEventListener('abort', end);
      follow((after, signal) => api.read(p.id, after, signal, p.key), {
        signal: stop.signal,
        onTrouble: (trouble) => {
          this.online = trouble === null;
          if (trouble === 'missing' || trouble === 'expired') p.page = 'cannot';
        },
        onNews: (page) => {
          if (p.endedAt !== null || !this.ears) return end();
          const call = page.channels.find((c) => c.channel === 'caregiverCall');
          if (call) this.ears.onChannel(call);
          const written = page.channels.find((c) => c.channel === 'caregiverSms' && c.server);
          if (written && !p.readers.some((r) => r.name !== null && (r.state === 'sent' || r.state === 'hand' || r.state === 'pretend'))) {
            this.byServer = written;
            this.ears.onChannel(written);
          }
          if (page.takenBy && page.takenBy !== p.seen.taken) {
            p.seen.taken = page.takenBy;
            this.ears.onTaken();
          }
          const questions = page.messages.filter((m) => m.from === 'dispatcher' || m.from === 'caregiver');
          const helpers = page.timeline.filter((e) => e.kind === 'acknowledged');
          const fresh = questions.slice(p.seen.questions);
          const coming = helpers.slice(p.seen.helpers);
          p.seen = { ...p.seen, questions: questions.length, helpers: helpers.length };
          save();
          fresh.forEach((m) => this.ears?.onQuestion(m));
          coming.forEach((e) => this.ears?.onHelper({ name: e.name ?? null, ...(e.pretend && { pretend: true }) }));
          if (page.status !== 'active') {
            this.pageClosed();
            end();
          }
        },
      }).finally(() => {
        this.stop.signal.removeEventListener('abort', end);
        this.busy.delete('listen');
      });
    }

    /** An ended incident is forgotten as soon as everyone has been told. */
    private settle() {
      const { p } = this;
      if (p.endedAt === null || p.readers.some(this.owed) || [...this.busy].some((b) => b !== 'listen')) return;
      if (p.outbox.length && p.page !== 'cannot') return;
      this.halt();
      running.delete(p.id);
      const at = packets.indexOf(p);
      if (at >= 0) packets.splice(at, 1);
      save();
      if (!this.lost) this.ears?.onAllTold();
    }
  }

  const open = (packet: Packet, ears: Ears | null) => {
    packets.push(packet);
    const desk = new Desk(packet, ears);
    running.set(packet.id, desk);
    return desk;
  };

  return {
    /** Every row the person sees starts as queued, so one early failure never reads as "all failed". */
    send(packet: Packet, ears: Ears) {
      const rows: Channel[] = [
        ...(packet.readers.some((r) => r.name === null) ? (['sms112'] as const) : []),
        ...(packet.readers.some((r) => r.name !== null) ? (['caregiverSms'] as const) : []),
        ...(packet.page === 'waiting' ? (['incidentPage'] as const) : []),
      ];
      rows.forEach((channel) => ears.onChannel({ channel, status: 'queued' }));
      const desk = open(packet, ears);
      save();
      desk.go();
    },
    /** After a restart. `ears` hear about `id`, the incident on screen; the rest only finish telling people. */
    resume(saved: Packet[], id: string | null, ears: Ears, now: number) {
      for (const packet of saved) {
        if (running.has(packet.id) || (packet.endedAt !== null && now - packet.endedAt > KEEP_ENDED_MS)) continue;
        // Whatever is not on screen has ended, even if the app was closed before it could write that down.
        if (packet.id !== id) packet.endedAt ??= now;
        open(packet, packet.id === id ? ears : null);
      }
      save();
      running.forEach((desk) => desk.go());
    },
    reply: (id: string, text: string, words: Words): ReplyWent => running.get(id)?.reply(text, words) ?? 'none',
    silent: (id: string, text: string, words: Words) => running.get(id)?.silent(text, words),
    moved: (id: string, place: { lat: number; lon: number; accuracy_m: number | null }, first: Words, words: Words) => running.get(id)?.moved(place, first, words),
    /** The network says that a message of this incident is on that phone. */
    arrived: (id: string, to: string) => running.get(id)?.arrived(to),
    sentByHand: (id: string, to: string) => running.get(id)?.byHand(to),
    tryNow: (id: string) => running.get(id)?.tryNow(),
    end: (id: string, type: 'close' | 'falseAlarm', words: Words, now: number) => running.get(id)?.end(type, words, now),
    /** Forgets everything at once, for "Delete everything" and for tests. */
    halt() {
      running.forEach((desk) => desk.halt());
      running.clear();
      packets.length = 0;
      save();
    },
    packet: (id: string) => running.get(id)?.p ?? null,
  };
}
export type Office = ReturnType<typeof createOffice>;
