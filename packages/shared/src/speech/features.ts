// Sound in, a short list of numbers per moment out. Plain arithmetic, so it runs in Expo Go, offline, with nothing to download.
export const RATE = 16000;
const FRAME = 400; // 25 ms
export const HOP = 320; // 20 ms: half the usual rate, a quarter of the matching work.
export const HOP_MS = (HOP / RATE) * 1000;
const FFT = 512;
export const MELS = 26;
const CEPS = 12;
// How far to look for "how it is changing", and how much that counts beside the shape itself.
const REACH = 2;
const CHANGE = 0.6;
/** 12 shapes of the sound and how each is changing. Loudness is left out: it says how far the phone is, not what was said. */
export const DIMS = CEPS * 2;

/** One utterance, `DIMS` numbers per frame, one after another. */
export type Features = Float32Array;
export const frames = (f: Features) => f.length / DIMS;

const hz = (mel: number) => 700 * (10 ** (mel / 2595) - 1);
const mel = (f: number) => 2595 * Math.log10(1 + f / 700);

const window = Float32Array.from({ length: FRAME }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (FRAME - 1)));

// Each filter as a start and its weights, so only the bins it covers are touched.
const filters = (() => {
  const lo = mel(80);
  const step = (mel(7600) - lo) / (MELS + 1);
  const edges = Array.from({ length: MELS + 2 }, (_, i) => (hz(lo + i * step) * FFT) / RATE);
  return Array.from({ length: MELS }, (_, m) => {
    const [a, b, c] = [edges[m], edges[m + 1], edges[m + 2]];
    const start = Math.ceil(a);
    const weights = [];
    for (let k = start; k < c; k++) weights.push(k <= b ? (k - a) / (b - a) : (c - k) / (c - b));
    return { start, weights: Float32Array.from(weights) };
  });
})();

const dct = Float32Array.from({ length: CEPS * MELS }, (_, i) => {
  const c = Math.floor(i / MELS) + 1;
  return Math.cos((Math.PI * c * ((i % MELS) + 0.5)) / MELS) * Math.sqrt(2 / MELS);
});

// A 512-point FFT of real input, in place on two reused buffers.
const re = new Float32Array(FFT);
const im = new Float32Array(FFT);
const cos = Float32Array.from({ length: FFT / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / FFT));
const sin = Float32Array.from({ length: FFT / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / FFT));
const reversed = Uint16Array.from({ length: FFT }, (_, i) => {
  let r = 0;
  for (let b = 0; b < 9; b++) if (i & (1 << b)) r |= 1 << (8 - b);
  return r;
});
function fft() {
  for (let half = 1; half < FFT; half *= 2) {
    const stride = FFT / (2 * half);
    for (let base = 0; base < FFT; base += 2 * half) {
      for (let k = 0; k < half; k++) {
        const wr = cos[k * stride];
        const wi = sin[k * stride];
        const p = base + k;
        const q = p + half;
        const tr = re[q] * wr - im[q] * wi;
        const ti = re[q] * wi + im[q] * wr;
        re[q] = re[p] - tr;
        im[q] = im[p] - ti;
        re[p] += tr;
        im[p] += ti;
      }
    }
  }
}

/** One utterance as loudness per band: `MELS` numbers per frame. This is what is kept of a recording. */
export type Bands = Float32Array;

/** Loudness of each band every 20 ms, for sound at 16 kHz. */
export function bands(samples: Float32Array): Bands {
  const n = samples.length < FRAME ? 0 : 1 + Math.floor((samples.length - FRAME) / HOP);
  const out = new Float32Array(n * MELS);
  for (let t = 0; t < n; t++) {
    const at = t * HOP;
    re.fill(0);
    im.fill(0);
    for (let i = 0; i < FRAME; i++) {
      const before = at + i ? samples[at + i - 1] : 0;
      re[reversed[i]] = (samples[at + i] - 0.97 * before) * window[i];
    }
    fft();
    for (let m = 0; m < MELS; m++) {
      const { start, weights } = filters[m];
      let sum = 0;
      for (let k = 0; k < weights.length; k++) {
        const bin = start + k;
        sum += weights[k] * (re[bin] * re[bin] + im[bin] * im[bin]);
      }
      out[t * MELS + m] = sum;
    }
  }
  return out;
}

const logs = new Float32Array(MELS);

/** The shape of the sound over time. `noise` is added to each band first, so a clean recording meets a noisy one halfway. */
export function features(sound: Bands, noise?: Float32Array): Features {
  const n = sound.length / MELS;
  const out = new Float32Array(n * DIMS);
  for (let t = 0; t < n; t++) {
    for (let m = 0; m < MELS; m++) logs[m] = Math.log(sound[t * MELS + m] + (noise ? noise[m] : 0) + 1e-7);
    for (let c = 0; c < CEPS; c++) {
      let sum = 0;
      for (let m = 0; m < MELS; m++) sum += logs[m] * dct[c * MELS + m];
      out[t * DIMS + c] = sum;
    }
  }
  // The average over the utterance is the room and the microphone. What is left is speech.
  for (let c = 0; c < CEPS; c++) {
    let mean = 0;
    for (let t = 0; t < n; t++) mean += out[t * DIMS + c];
    mean /= n;
    let spread = 0;
    for (let t = 0; t < n; t++) spread += (out[t * DIMS + c] - mean) ** 2;
    const scale = 1 / (Math.sqrt(spread / n) + 1e-3);
    for (let t = 0; t < n; t++) out[t * DIMS + c] = (out[t * DIMS + c] - mean) * scale;
  }
  for (let t = 0; t < n; t++) {
    for (let c = 0; c < CEPS; c++) {
      const next = out[Math.min(n - 1, t + REACH) * DIMS + c];
      const last = out[Math.max(0, t - REACH) * DIMS + c];
      out[t * DIMS + CEPS + c] = (next - last) * CHANGE;
    }
  }
  return out;
}

/** Any microphone rate to 16 kHz. Averages over each step first, so high sounds do not fold down into speech. */
export function resample(samples: Float32Array, rate: number): Float32Array {
  if (rate === RATE) return samples;
  const step = rate / RATE;
  const out = new Float32Array(Math.floor(samples.length / step));
  for (let i = 0; i < out.length; i++) {
    const from = i * step;
    if (step <= 1) {
      const a = Math.floor(from);
      const b = Math.min(samples.length - 1, a + 1);
      out[i] = samples[a] + (samples[b] - samples[a]) * (from - a);
      continue;
    }
    // A triangle two steps wide.
    let sum = 0;
    let weight = 0;
    const lo = Math.max(0, Math.ceil(from - step));
    const hi = Math.min(samples.length - 1, Math.floor(from + step));
    for (let k = lo; k <= hi; k++) {
      const w = 1 - Math.abs(k - from) / step;
      sum += w * samples[k];
      weight += w;
    }
    out[i] = weight ? sum / weight : 0;
  }
  return out;
}
