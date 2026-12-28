// Where speech starts and stops, by loudness against the quiet around it.
import { RATE } from './features';

const STEP = RATE / 100; // 10 ms
const RUN = 6;
const KEEP = 16; // Steps kept before and after, so soft first and last sounds are not cut.

/** Loudness of each 10 ms, in decibels below full scale. */
export function loudness(samples: Float32Array): Float32Array {
  const out = new Float32Array(Math.floor(samples.length / STEP));
  for (let i = 0; i < out.length; i++) {
    let mean = 0;
    for (let k = 0; k < STEP; k++) mean += samples[i * STEP + k];
    mean /= STEP; // Some microphones sit off zero.
    let sum = 0;
    for (let k = 0; k < STEP; k++) sum += (samples[i * STEP + k] - mean) ** 2;
    out[i] = 10 * Math.log10(sum / STEP + 1e-9);
  }
  return out;
}

const percentile = (values: Float32Array, p: number) => {
  const sorted = Float32Array.from(values).sort();
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
};

export type Speech = { from: number; to: number; /** The quiet around it, and its loud parts, in decibels. */ floor: number; peak: number };

/** The stretch from the first to the last sound that stands out. Pauses inside are kept: slow speech has them. */
export function findSpeech(samples: Float32Array): Speech | null {
  const db = loudness(samples);
  if (!db.length) return null;
  const floor = percentile(db, 0.05);
  const peak = percentile(db, 0.97);
  if (peak - floor < 6) return null;
  // Halfway up from the quiet to the loud, so a breath or a chair does not count. KEEP brings the soft edges back.
  const gate = floor + Math.max(6, (peak - floor) * 0.55);
  let from = -1;
  let to = -1;
  let run = 0;
  for (let i = 0; i < db.length; i++) {
    run = db[i] >= gate ? run + 1 : 0;
    // Shorter than this is a click or a knock.
    if (run < RUN) continue;
    if (from < 0) from = i - RUN + 1;
    to = i;
  }
  if (from < 0) return null;
  return { from: Math.max(0, from - KEEP) * STEP, to: Math.min(db.length, to + 1 + KEEP) * STEP, floor, peak };
}

export function trim(samples: Float32Array): Float32Array {
  const s = findSpeech(samples);
  return s ? samples.subarray(s.from, s.to) : samples;
}
