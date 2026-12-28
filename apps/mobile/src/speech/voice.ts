// The person's recordings, as the recogniser needs them. Sound itself is not kept: only how loud 26 bands are, 50 times a second.
import {
  learn, learning, phrases, recognising, type Candidate, type Heard, type PhraseId, type Take, type Voice,
} from '@awaz/shared';
import { useSyncExternalStore } from 'react';
import { eraseAll, phraseRows, savePhrase, takeRows } from '../lib/db';

export const TAKES = 5;
/** With this many good takes a phrase can already be recognised. */
export const ENOUGH = 3;

export type Enrolment = Partial<Record<PhraseId, { takes: number; weak?: boolean }>>;

let model: Voice<PhraseId> = [];
let weak: ReadonlySet<PhraseId> = new Set();
let counts: Enrolment = {};
/** What was said in this incident, by utterance, to learn from once the person has confirmed it. */
const said = new Map<number, Take>();
const listeners = new Set<() => void>();

const changed = () => {
  counts = Object.fromEntries(model.map((p) => [p.id, { takes: p.takes.length, weak: weak.has(p.id) }]));
  listeners.forEach((f) => f());
};

const bytes = (x: Float32Array) => new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
const floats = (x: Uint8Array) => new Float32Array(x.slice().buffer);
const persist = (id: PhraseId) => {
  const p = model.find((v) => v.id === id);
  savePhrase(id, p?.spread ?? 0, weak.has(id), (p?.takes ?? []).map((t) => ({ sound: bytes(t.sound), noise: bytes(t.noise) })));
};

export function loadVoice() {
  const known = new Set<string>(phrases.map((p) => p.id));
  const takes = takeRows();
  const rows = phraseRows().filter((r) => known.has(r.id));
  model = rows.map((r) => ({
    id: r.id as PhraseId,
    spread: r.spread,
    takes: takes.filter((t) => t.phrase === r.id).map((t) => ({ sound: floats(t.sound), noise: floats(t.noise) })),
  }));
  weak = new Set(rows.filter((r) => r.weak).map((r) => r.id as PhraseId));
  changed();
}

export function addTake(id: PhraseId, take: Take) {
  model = learn(model, id, take);
  persist(id);
  changed();
}

/** Forgets one phrase, before it is recorded afresh. */
export function dropPhrase(id: PhraseId) {
  model = model.filter((p) => p.id !== id);
  weak = new Set([...weak].filter((w) => w !== id));
  persist(id);
  changed();
}

/** Forgets everything on this phone: recordings, profile, history. */
export function eraseEverything() {
  model = [];
  weak = new Set();
  said.clear();
  eraseAll();
  changed();
}

export const useEnrolment = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => counts,
  );

const soon = () => new Promise<void>((done) => setTimeout(done, 0));
/** Works in slices of about a frame, so the hill keeps moving and Cancel keeps working. */
async function inSlices<T>(work: Generator<void, T>): Promise<T> {
  for (;;) {
    const until = Date.now() + 12;
    do {
      const step = work.next();
      if (step.done) return step.value;
    } while (Date.now() < until);
    await soon();
  }
}

const idsOf = (kind: 'emergency' | 'reply') => new Set(phrases.filter((p) => (p.kind === 'emergency') === (kind === 'emergency')).map((p) => p.id));
const sets = { emergency: idsOf('emergency'), reply: idsOf('reply') };

/** The best three. Only phrases that make sense now are considered: emergencies at first, replies during an incident. */
export const recognise = (take: Take, kind: 'emergency' | 'reply'): Promise<Heard<PhraseId>[]> =>
  inSlices(recognising(model.filter((p) => sets[kind].has(p.id)), take));

export const canRecognise = (counts: Enrolment, kind: 'emergency' | 'reply') =>
  Object.entries(counts).some(([id, c]) => sets[kind].has(id as PhraseId) && c.takes >= ENOUGH);

/** Can it tell this phrase from the others? Each take is tried against all the rest. */
export async function checkPhrase(id: PhraseId) {
  const mine = model.find((p) => p.id === id);
  if (!mine || model.length < 3) return;
  let right = 0;
  for (const take of mine.takes) {
    const others = model.map((p) => (p.id === id ? { ...p, takes: p.takes.filter((t) => t !== take) } : p));
    const [top] = await inSlices(recognising(others, take));
    if (top?.phraseId === id) right++;
  }
  const isWeak = right < mine.takes.length * 0.6;
  if (isWeak === weak.has(id) || !model.some((p) => p.id === id)) return;
  weak = new Set(isWeak ? [...weak, id] : [...weak].filter((w) => w !== id));
  persist(id);
  changed();
}

export const remember = (utterance: number, take: Take) => said.set(utterance, take);
export const forgetSaid = () => said.clear();
/** The person sent a message with these in it, so that is what they said. Next time it is easier. */
export async function learnFrom(chosen: { phraseId: Candidate['phraseId']; utterance?: number }[]) {
  const pairs = chosen.flatMap(({ phraseId, utterance }) => {
    const take = utterance === undefined ? undefined : said.get(utterance);
    return take ? [{ phraseId, take }] : [];
  });
  said.clear();
  for (const { phraseId, take } of pairs) {
    if (!model.some((p) => p.id === phraseId)) continue;
    const learned = await inSlices(learning(model, phraseId, take));
    // Deleted or recorded afresh in the meantime: then that stands.
    if (learned.from !== model.find((p) => p.id === phraseId)) continue;
    model = [...model.filter((p) => p.id !== phraseId), learned.phrase];
    persist(phraseId);
    changed();
  }
}
