// How often the recogniser is right, on people it was not tuned on. Uses the same code as the app.
// Data: Speech Commands v0.02 (Google, CC BY 4.0), ordinary voices. See README.md. It says nothing about dysarthric speech.
//   pnpm --filter @awaz/shared evaluate <folder> [--takes 4] [--known 25] [--noise 10] [--uneven]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { makeTake, recognise, spreadOf, type Heard, type Take, type Voice } from '../../packages/shared/src/speech';
import { trim } from '../../packages/shared/src/speech/trim';

const [folder, ...rest] = process.argv.slice(2);
if (!folder) throw new Error('Give the folder that holds the unpacked data.');
const option = (name: string) => {
  const i = rest.indexOf(`--${name}`);
  return i < 0 ? undefined : Number(rest[i + 1]);
};
const LEARN = option('takes') ?? 4;
const KNOWN = option('known') ?? 25;
const NOISE = option('noise');
const UNEVEN = rest.includes('--uneven');
/** The first 16 people set the constants in recognise.ts. They are left out here. */
const TUNED_ON = 16;

function wav(file: string): Float32Array {
  const b = readFileSync(file);
  let at = 12;
  while (b.toString('ascii', at, at + 4) !== 'data') at += 8 + b.readUInt32LE(at + 4);
  return Float32Array.from({ length: b.readUInt32LE(at + 4) / 2 }, (_, i) => b.readInt16LE(at + 8 + i * 2) / 32768);
}
const random = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const power = (x: Float32Array) => x.reduce((sum, v) => sum + v * v, 0) / x.length;

const people = new Map<string, Map<string, string[]>>();
for (const word of readdirSync(folder)) {
  if (word.startsWith('_') || !statSync(join(folder, word)).isDirectory()) continue;
  for (const file of readdirSync(join(folder, word)).sort()) {
    const id = file.split('_')[0];
    const words = people.get(id) ?? new Map<string, string[]>();
    people.set(id, words.set(word, [...(words.get(word) ?? []), join(folder, word, file)]));
  }
}
const TAKES = 5;
const enough = [...people]
  .map(([id, words]) => [id, [...words].filter(([, files]) => files.length >= TAKES).sort()] as const)
  .filter(([, words]) => words.length >= 20)
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .slice(TUNED_ON);

const rooms = readdirSync(join(folder, '_background_noise_'))
  .filter((f) => f.endsWith('.wav') && !/white|pink/.test(f))
  .map((f) => wav(join(folder, '_background_noise_', f)));

function inNoise(x: Float32Array, db: number, r: () => number) {
  const room = rooms[Math.floor(r() * rooms.length)];
  const from = Math.floor(r() * (room.length - x.length));
  const part = room.subarray(from, from + x.length);
  const gain = Math.sqrt(power(trim(x)) / (power(part) + 1e-12) / 10 ** (db / 10));
  return x.map((v, i) => v + gain * part[i]);
}

/** Ordinary speech with each quarter stretched by 0.7 to 1.8. Altered, NOT dysarthric, and not to be shown as such. */
function uneven(x: Float32Array, r: () => number) {
  const [size, hop] = [320, 160];
  const quarter = Math.floor(x.length / 4);
  const out: number[] = new Array(4800).fill(0);
  for (let p = 0; p < 4; p++) {
    const stretch = 0.7 + 1.1 * r();
    const part = x.subarray(p * quarter, (p + 1) * quarter);
    const length = Math.floor(quarter * stretch);
    const sum = new Float32Array(length + size);
    const weight = new Float32Array(length + size);
    for (let t = 0; t < length; t += hop) {
      const from = Math.floor(t / stretch);
      let best = 0;
      let bestFit = -Infinity;
      for (let d = -120; d <= 120; d += 4) {
        let fit = 0;
        for (let i = 0; i < size; i += 4) fit += (sum[t + i] / (weight[t + i] || 1)) * (part[from + d + i] ?? 0);
        if (fit > bestFit) [best, bestFit] = [d, fit];
      }
      for (let i = 0; i < size; i++) {
        const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
        sum[t + i] += w * (part[from + best + i] ?? 0);
        weight[t + i] += w;
      }
    }
    for (let i = 0; i < length; i++) out.push(sum[i] / (weight[i] || 1));
  }
  return Float32Array.from([...out, ...new Array(4800).fill(0)]);
}

type Try = { said: string | null; heard: Heard[] };
const PICK = 0.75;
const ASK = 0.15;
const share = (n: number, of: number) => `${((100 * n) / (of || 1)).toFixed(1)}%`;
const top = (t: Try) => t.heard[0]?.confidence ?? 0;
const right = (t: Try) => t.heard[0]?.phraseId === t.said;
const shown = (t: Try) => t.heard.some((h) => h.phraseId === t.said);

const all: Try[] = [];
const each: number[] = [];
enough.forEach(([, words], n) => {
  const r = random(n * 7919 + 13);
  const mixed = words.map((w) => [r(), w] as const).sort(([a], [b]) => a - b).map(([, w]) => w).slice(0, 30);
  const sounds = mixed.map(([, files]) => files.slice(0, TAKES).map((f) => (UNEVEN ? uneven(trim(wav(f)), r) : wav(f))));
  const learned = sounds.slice(0, KNOWN).map((s) => s.map((x) => makeTake(x)));
  const tries: Try[] = [];
  // Each take in turn is the test; it is never among the ones learned from.
  for (let k = 0; k < TAKES; k++) {
    const voice: Voice = learned.map((takes, i) => {
      const kept = takes.filter((t, j): t is Take => t !== null && j !== k).slice(0, LEARN);
      return { id: mixed[i][0], takes: kept, spread: spreadOf(kept) };
    });
    mixed.forEach(([word], i) => {
      const x = sounds[i][k];
      const take = makeTake(NOISE === undefined ? x : inNoise(x, NOISE, r));
      tries.push({ said: i < KNOWN ? word : null, heard: take ? recognise(voice, take) : [] });
    });
  }
  all.push(...tries);
  const known = tries.filter((t) => t.said);
  each.push((100 * known.filter(right).length) / known.length);
});

const known = all.filter((t) => t.said);
const other = all.filter((t) => !t.said);
const count = (f: (t: Try) => boolean, of = known) => share(of.filter(f).length, of.length);
each.sort((a, b) => a - b);
console.log(`${enough.length} people, ${known.length} tries, ${LEARN} takes of up to ${KNOWN} words${NOISE === undefined ? '' : `, noise at ${NOISE} dB`}${UNEVEN ? ', altered pace' : ''}`);
console.log(`right first ${count(right)}, among three ${count(shown)}`);
console.log(`picked by itself: right ${count((t) => top(t) >= PICK && right(t))}, wrong ${count((t) => top(t) >= PICK && !right(t))}`);
console.log(`asked: right one shown ${count((t) => top(t) < PICK && top(t) >= ASK && shown(t))}, not shown ${count((t) => top(t) < PICK && top(t) >= ASK && !shown(t))}`);
console.log(`not caught ${count((t) => top(t) < ASK)}`);
if (other.length) console.log(`a word it never learned: picked ${count((t) => top(t) >= PICK, other)}, asked about ${count((t) => top(t) < PICK && top(t) >= ASK, other)}`);
console.log(`right first, by person: worst ${each[0].toFixed(0)}%, middle ${each[Math.floor(each.length / 2)].toFixed(0)}%`);
