// Which of the person's own recorded phrases was just said, or none of them.
import { features, MELS, type Features } from './features';
import { warp } from './match';
import type { Take } from './take';

/** The recordings of one person. `spread` is how much a phrase differs from itself when they say it again. */
export type Voice<Id extends string = string> = { id: Id; takes: Take[]; spread: number }[];
export type Heard<Id extends string = string> = { phraseId: Id; confidence: number };

/** Every correction adds a take; past this the oldest goes, so the voice can change over the years. */
export const MAX_TAKES = 15;
/** Fewer than this and there is nothing to measure a new recording against. */
export const MIN_TAKES = 2;

// Fitted on 16 people from Google's Speech Commands, checked on 33 others. See docs/speech.md.
const SHARPNESS = 0.04;
/** A sound this many times further away than the phrase is from itself was probably something else. */
const STRANGER = 1.12;
const OWN_SPREAD = 0.1;
const NEAREST = 3;
/** A quick look at every second frame picks these; only they get the full comparison. */
const SHORTLIST = 8;
const HOPELESS = 1.2;

const nearest = (distances: number[]) => {
  const best = distances.filter((d) => d < Infinity).sort((a, b) => a - b).slice(0, NEAREST);
  return best.length ? best.reduce((a, b) => a + b, 0) / best.length : Infinity;
};

const missing = (target: Float32Array, noise: Float32Array) => target.map((t, m) => Math.max(0, t - noise[m]));

/** How far apart the takes of one phrase are. Worked out once, when a take is added. */
export function spreadOf(takes: Take[]): number {
  return finish(spreading(takes));
}
function* spreading(takes: Take[]): Generator<void, number> {
  const shapes = takes.map((t) => features(t.sound));
  // Each pair once: the distance is the same both ways.
  const between = shapes.map(() => new Array<number>(shapes.length).fill(Infinity));
  for (let i = 0; i < shapes.length; i++) {
    for (let j = i + 1; j < shapes.length; j++) {
      between[i][j] = between[j][i] = warp(shapes[i], shapes[j]);
      yield;
    }
  }
  const rows = between.map((row, i) => nearest(row.filter((_, j) => j !== i)));
  const real = rows.filter((d) => d < Infinity);
  return real.length ? real.reduce((a, b) => a + b, 0) / real.length : 0;
}

/**
 * One step of work per `yield`, so a phone can draw in between. Returns the best three, most likely first.
 * The confidences are shares of a whole that also counts "none of these".
 */
export function* recognising<Id extends string>(voice: Voice<Id>, said: Take): Generator<void, Heard<Id>[]> {
  const known = voice.filter((p) => p.takes.length >= MIN_TAKES);
  if (!known.length) return [];

  // Both sides get the louder of the two noises, so a phrase recorded at home still matches in the street.
  const usual = new Float32Array(MELS);
  let count = 0;
  for (const p of known) {
    for (const t of p.takes) {
      count++;
      for (let m = 0; m < MELS; m++) usual[m] += t.noise[m];
    }
  }
  const target = usual.map((sum, m) => Math.max(sum / count, said.noise[m]));
  const heard = features(said.sound, missing(target, said.noise));

  const average = known.reduce((sum, p) => sum + p.spread, 0) / known.length;
  const phrases = [];
  for (const { id, takes, spread } of known) {
    const shapes: Features[] = takes.map((t) => features(t.sound, missing(target, t.noise)));
    const scale = OWN_SPREAD * spread + (1 - OWN_SPREAD) * average;
    phrases.push({ id, shapes, scale, quick: nearest(shapes.map((s) => warp(heard, s, { skip: 2 }))) / scale });
    yield;
  }

  const close = phrases.sort((a, b) => a.quick - b.quick).slice(0, SHORTLIST);
  const scored: { id: Id; far: number }[] = [];
  for (const { id, shapes, scale } of close) {
    // Once three are found, anything clearly further than the third is not worth finishing.
    const limit = scored.length < 3 ? Infinity : scored[2].far * scale * HOPELESS;
    scored.push({ id, far: nearest(shapes.map((s) => Math.min(limit, warp(heard, s, { limit })))) / scale });
    scored.sort((a, b) => a.far - b.far);
    yield;
  }
  const best = scored[0].far;
  if (best === Infinity) return [];
  const weigh = (far: number) => Math.exp((best - far) / SHARPNESS);
  const whole = scored.reduce((sum, s) => sum + weigh(s.far), weigh(STRANGER));
  return scored.slice(0, 3).map((s) => ({ phraseId: s.id, confidence: weigh(s.far) / whole }));
}

/** The same, all at once. */
export function recognise<Id extends string>(voice: Voice<Id>, said: Take): Heard<Id>[] {
  const work = recognising(voice, said);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

function finish<T>(work: Generator<void, T>): T {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

/** Adds a take and measures the phrase again, in small steps. `from` is the phrase it started with. */
export function* learning<Id extends string>(voice: Voice<Id>, id: Id, take: Take) {
  const from = voice.find((p) => p.id === id);
  const takes = [...(from?.takes ?? []), take].slice(-MAX_TAKES);
  return { from, phrase: { id, takes, spread: yield* spreading(takes) } };
}
export const learn = <Id extends string>(voice: Voice<Id>, id: Id, take: Take): Voice<Id> => [
  ...voice.filter((p) => p.id !== id),
  finish(learning(voice, id, take)).phrase,
];

