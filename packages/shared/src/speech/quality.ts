// Is a recording good enough to learn from? Each answer is something the person can change.
import { HOP_MS, MELS, RATE } from './features';
import type { Take } from './take';
import { findSpeech, type Speech } from './trim';

export type Quality = 'good' | 'quiet' | 'loud' | 'short' | 'noise';

const MIN_MS = 120;
/** Speech this far below full scale is lost in the hiss of a phone's microphone. */
const QUIET_DB = -48;
/** Speech has to stand this far above the room. */
const CLEAR_DB = 12;
/** Share of samples at the end of the scale before it sounds broken. */
const CLIPPED = 0.002;

export function checkTake(samples: Float32Array, speech: Speech | null = findSpeech(samples)): Quality {
  let clipped = 0;
  let top = 0;
  for (const s of samples) {
    const a = Math.abs(s);
    if (a > 0.985) clipped++;
    if (a > top) top = a;
  }
  if (clipped > samples.length * CLIPPED) return 'loud';
  if (!speech) return top < 0.02 ? 'quiet' : 'noise';
  if (speech.peak < QUIET_DB) return 'quiet';
  if (speech.peak - speech.floor < CLEAR_DB) return 'noise';
  // The kept edges are not speech.
  if ((speech.to - speech.from) / RATE < MIN_MS / 1000 + 0.32) return 'short';
  return 'good';
}

export const seconds = (take: Take) => ((take.sound.length / MELS) * HOP_MS) / 1000;
