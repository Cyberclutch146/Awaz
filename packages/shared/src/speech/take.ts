// One recorded phrase, ready to be compared: its bands at a fixed loudness, and the noise it was recorded in.
import { bands, MELS, type Bands } from './features';
import { findSpeech, type Speech } from './trim';

export type Take = { sound: Bands; /** Loudness of the room in each band, on the same scale. */ noise: Float32Array };

/** `samples` at 16 kHz with some quiet around the phrase. Null when nothing in it stands out. */
export function makeTake(samples: Float32Array, speech: Speech | null = findSpeech(samples)): Take | null {
  if (!speech) return null;
  const sound = bands(samples.subarray(speech.from, speech.to)).slice();
  if (!sound.length) return null;
  const noise = new Float32Array(MELS);
  let quiet = 0;
  for (const part of [samples.subarray(0, speech.from), samples.subarray(speech.to)]) {
    const b = bands(part);
    for (let i = 0; i < b.length; i++) noise[i % MELS] += b[i];
    quiet += b.length / MELS;
  }
  if (quiet) for (let m = 0; m < MELS; m++) noise[m] /= quiet;
  // Near or far, loud or soft: the same average.
  let sum = 0;
  for (let i = 0; i < sound.length; i++) sum += sound[i];
  const scale = (sound.length / sum) || 0;
  for (let i = 0; i < sound.length; i++) sound[i] *= scale;
  for (let m = 0; m < MELS; m++) noise[m] *= scale;
  return { sound, noise };
}
