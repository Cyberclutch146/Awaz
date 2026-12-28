// Made-up sounds only: these check the arithmetic. How well it does on people is measured by ml/tier1/evaluate.ts.
import { describe, expect, test } from 'vitest';
import { bands, features, frames, MELS, RATE, resample } from './features';
import { Listener } from './listener';
import { warp } from './match';
import { checkTake } from './quality';
import { learn, MAX_TAKES, recognise, type Voice } from './recognise';
import { makeTake } from './take';
import { findSpeech, trim } from './trim';

const random = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

/** A "word": a row of vowel-like sounds, each two tones. `pace` stretches it, `r` varies it a little each time. */
function word(shape: [number, number][], { pace = 1, level = 0.1, seed = 1 } = {}) {
  const r = random(seed);
  const parts = shape.map(([a, b]) => {
    const n = Math.round(RATE * 0.16 * pace * (0.85 + 0.3 * r()));
    const [f, g] = [a * (0.97 + 0.06 * r()), b * (0.97 + 0.06 * r())];
    return Float32Array.from({ length: n }, (_, i) => level * (Math.sin((2 * Math.PI * f * i) / RATE) + 0.6 * Math.sin((2 * Math.PI * g * i) / RATE)));
  });
  return join(...parts);
}
const join = (...parts: Float32Array[]) => {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const quiet = (ms: number) => new Float32Array((RATE * ms) / 1000);
const inRoom = (x: Float32Array, noise: number, seed = 9) => {
  const r = random(seed);
  return x.map((v) => v + noise * (r() - 0.5));
};
const said = (shape: [number, number][], o = {}, noise = 0.002) => inRoom(join(quiet(300), word(shape, o), quiet(300)), noise);

const words: Record<string, [number, number][]> = {
  fire: [[700, 1200], [400, 2200]],
  help: [[500, 1800], [350, 900], [600, 1000]],
  pain: [[400, 2100], [400, 2100], [300, 1400]],
  alone: [[600, 1100], [450, 800], [300, 1500]],
};
const voice = Object.entries(words).reduce<Voice>(
  (v, [id, shape], w) => [1, 2, 3, 4, 5].reduce((u, k) => learn(u, id, makeTake(said(shape, { seed: w * 10 + k }))!), v),
  [],
);

describe('features', () => {
  test('loudness does not change them', () => {
    const x = word(words.fire);
    const a = features(bands(x));
    const b = features(bands(x.map((v) => v * 0.2)));
    a.forEach((v, i) => expect(b[i]).toBeCloseTo(v, 1));
  });
  test('50 frames a second, 26 bands', () => {
    expect(bands(new Float32Array(RATE)).length / MELS).toBe(49);
    expect(frames(features(bands(new Float32Array(RATE))))).toBe(49);
    expect(bands(new Float32Array(100))).toHaveLength(0);
  });
  test('a tone lights the band it is in', () => {
    const tone = (f: number) => {
      const b = bands(Float32Array.from({ length: 800 }, (_, i) => Math.sin((2 * Math.PI * f * i) / RATE))).slice(0, MELS);
      return b.indexOf(Math.max(...b));
    };
    expect(tone(300)).toBeLessThan(tone(1000));
    expect(tone(1000)).toBeLessThan(tone(4000));
  });
  test('48 kHz and 44.1 kHz come out like 16 kHz, without high sounds folding down', () => {
    for (const rate of [48000, 44100, 22050]) {
      const at = (f: number, n: number, hz: number) => Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * f * i) / hz));
      const down = resample(at(440, rate, rate), rate);
      expect(Math.abs(down.length - RATE)).toBeLessThan(3);
      const straight = at(440, RATE, RATE);
      for (let i = 100; i < 300; i++) expect(down[i]).toBeCloseTo(straight[i], 1);
    }
    const hiss = resample(Float32Array.from({ length: 48000 }, (_, i) => Math.sin((2 * Math.PI * 15000 * i) / 48000)), 48000);
    expect(Math.max(...hiss.subarray(100, 1000))).toBeLessThan(0.15);
  });
});

describe('matching', () => {
  const shape = (o = {}) => features(bands(word(words.help, o)));
  test('the same is nearest to itself, and pace matters little', () => {
    expect(warp(shape(), shape())).toBeCloseTo(0, 5);
    const slow = warp(shape(), shape({ pace: 1.7, seed: 4 }));
    expect(slow).toBeLessThan(warp(shape(), features(bands(word(words.fire)))));
  });
  test('gives up past the limit, and only then', () => {
    const [a, b] = [shape(), features(bands(word(words.fire)))];
    const d = warp(a, b);
    expect(warp(a, b, { limit: d * 1.01 })).toBeCloseTo(d, 5);
    expect(warp(a, b, { limit: d * 0.5 })).toBe(Infinity);
    expect(warp(a, new Float32Array(0))).toBe(Infinity);
  });
});

describe('recognising', () => {
  test('knows each word again: new take, other pace, softer, in noise', () => {
    for (const [id, shape] of Object.entries(words)) {
      for (const [o, noise] of [[{ seed: 77 }, 0.002], [{ seed: 78, pace: 1.6 }, 0.002], [{ seed: 79, level: 0.02 }, 0.002], [{ seed: 80 }, 0.03]] as const) {
        const [top] = recognise(voice, makeTake(said(shape, o, noise))!);
        expect(top.phraseId, JSON.stringify([id, o, noise])).toBe(id);
      }
    }
  });
  test('confidences are shares: at most three, sorted, never over 1', () => {
    const h = recognise(voice, makeTake(said(words.fire, { seed: 50 }))!);
    expect(h).toHaveLength(3);
    expect(h[0].confidence).toBeGreaterThan(3 * h[1].confidence);
    expect(h.map((x) => x.confidence)).toEqual(h.map((x) => x.confidence).sort((a, b) => b - a));
    expect(h.reduce((s, x) => s + x.confidence, 0)).toBeLessThanOrEqual(1);
  });
  test('something it never learned is not picked', () => {
    const [top] = recognise(voice, makeTake(said([[900, 3000], [250, 600], [900, 3000], [250, 600]], { seed: 3 }))!);
    expect(top.confidence).toBeLessThan(0.4);
  });
  test('nothing recorded, or one take only: no answer', () => {
    const t = makeTake(said(words.fire))!;
    expect(recognise([], t)).toEqual([]);
    expect(recognise(learn([], 'fire', t), t)).toEqual([]);
  });
  test('keeps the newest takes', () => {
    let v: Voice = [];
    for (let k = 0; k < MAX_TAKES + 3; k++) v = learn(v, 'fire', makeTake(said(words.fire, { seed: k + 1 }))!);
    expect(v[0].takes).toHaveLength(MAX_TAKES);
  });
});

describe('finding speech', () => {
  test('cuts the quiet away and keeps pauses inside', () => {
    const x = inRoom(join(quiet(800), word(words.fire), quiet(500), word(words.pain), quiet(900)), 0.002);
    const { from, to } = findSpeech(x)!;
    expect(from / RATE).toBeGreaterThan(0.5);
    expect(from / RATE).toBeLessThanOrEqual(0.8);
    expect(to).toBeGreaterThan(x.length - RATE * 0.95);
  });
  test('nothing in an empty room, and a click is not speech', () => {
    expect(findSpeech(inRoom(quiet(1000), 0.01))).toBeNull();
    const click = inRoom(quiet(1000), 0.002);
    click.fill(0.9, 8000, 8160);
    expect(findSpeech(click)).toBeNull();
    expect(makeTake(quiet(1000))).toBeNull();
    expect(trim(quiet(10))).toHaveLength(160);
  });
});

describe('quality', () => {
  test('says what to change', () => {
    expect(checkTake(said(words.help))).toBe('good');
    expect(checkTake(said(words.help, { level: 0.002 }, 0.0002))).toBe('quiet');
    expect(checkTake(quiet(500))).toBe('quiet');
    expect(checkTake(said(words.help, { level: 3 }).map((v) => Math.max(-1, Math.min(1, v))))).toBe('loud');
    expect(checkTake(said([[700, 1200]], { pace: 0.6 }))).toBe('short');
    expect(checkTake(said(words.help, { level: 0.05 }, 0.25))).toBe('noise');
  });
});

describe('listening to a stream', () => {
  const run = (x: Float32Array, chunk = 1600) => {
    const phrases: { samples: Float32Array; paused: boolean; at: number }[] = [];
    const levels: number[] = [];
    let pauses = 0;
    let at = 0;
    const l = new Listener({
      onLevel: (v) => levels.push(v),
      onPause: () => pauses++,
      onPhrase: (samples, paused) => phrases.push({ samples, paused, at }),
    });
    for (; at < x.length; at += chunk) l.push(x.subarray(at, at + chunk));
    return { phrases, levels, pauses, l };
  };
  const talk = (...parts: Float32Array[]) => inRoom(join(quiet(700), ...parts, quiet(1800)), 0.003);

  test('hands over two phrases, whole, whatever the size of the chunks', () => {
    for (const chunk of [160, 1600, 1777, 4800]) {
      const { phrases } = run(talk(word(words.fire), quiet(1700), word(words.alone)), chunk);
      expect(phrases).toHaveLength(2);
      expect(phrases.map((p) => recognise(voice, makeTake(p.samples)!)[0].phraseId)).toEqual(['fire', 'alone']);
      expect(phrases.every((p) => p.paused)).toBe(true);
    }
  });
  test('a pause inside slow speech does not cut it', () => {
    const { phrases, pauses } = run(talk(word(words.fire), quiet(800), word(words.alone)));
    expect(phrases).toHaveLength(1);
    expect(pauses).toBe(2); // Once in the middle, and once at the end.
  });
  test('silence and knocks make no phrase; the level stays low, then rises with a voice', () => {
    const knock = inRoom(quiet(4000), 0.003);
    knock.fill(0.8, 20000, 20200);
    expect(run(knock).phrases).toHaveLength(0);
    const { levels } = run(talk(word(words.help)));
    expect(Math.max(...levels.slice(2, 5))).toBeLessThan(0.3);
    expect(Math.max(...levels)).toBeGreaterThan(0.6);
  });
  test('never waits for ever, even beside a running engine', () => {
    const { phrases } = run(inRoom(join(quiet(500), word(words.help, { pace: 30 }), quiet(1500)), 0.003));
    expect(phrases.length).toBeGreaterThan(0);
    expect(phrases[0].samples.length).toBeLessThan(RATE * 9);
  });
  test('finish hands over what there is', () => {
    const { l, phrases } = run(inRoom(join(quiet(500), word(words.help), quiet(200)), 0.003));
    expect(phrases).toHaveLength(0);
    l.finish();
    expect(phrases).toHaveLength(1);
  });
});
