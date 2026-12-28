// How far apart two utterances are, however fast or slowly each was said.
import { DIMS, frames, type Features } from './features';

let previous = new Float32Array(0);
let current = new Float32Array(0);

const distance = (a: Features, i: number, b: Features, j: number) => {
  let sum = 0;
  for (let d = 0, p = i * DIMS, q = j * DIMS; d < DIMS; d++) {
    const x = a[p + d] - b[q + d];
    sum += x * x;
  }
  return Math.sqrt(sum);
};

/** Frames that may be skipped at either end at no cost: where exactly a word starts is never sure. */
const LOOSE = 3;

/**
 * Dynamic time warping: the average distance along the best way of lining the two up. `band` is how far from an even
 * pace the line may wander, as a share of the length. With `skip` 2 only every second frame is used, which is four
 * times less work. Gives up once it is sure to end above `limit`.
 */
export function warp(a: Features, b: Features, { band = 0.5, limit = Infinity, skip = 1 } = {}): number {
  const n = Math.floor(frames(a) / skip);
  const m = Math.floor(frames(b) / skip);
  if (!n || !m) return Infinity;
  const width = Math.max(4, Math.ceil(band * m));
  const loose = Math.min(Math.round(LOOSE / skip), n - 1, m - 1);
  const total = n + m;
  const stop = limit * total;
  if (previous.length < m + 1) {
    previous = new Float32Array(m + 1);
    current = new Float32Array(m + 1);
  }
  previous.fill(Infinity, 0, m + 1);
  previous.fill(0, 0, loose + 1);
  for (let i = 1; i <= n; i++) {
    const centre = (i * m) / n;
    const lo = Math.max(1, Math.floor(centre - width));
    const hi = Math.min(m, Math.ceil(centre + width));
    current.fill(Infinity, 0, m + 1);
    if (i <= loose) current[0] = 0;
    let least = i <= loose ? 0 : Infinity;
    for (let j = lo; j <= hi; j++) {
      const d = distance(a, (i - 1) * skip, b, (j - 1) * skip);
      const diagonal = previous[j - 1] + 2 * d;
      const up = previous[j] + d;
      const left = current[j - 1] + d;
      const best = diagonal < up ? (diagonal < left ? diagonal : left) : up < left ? up : left;
      current[j] = best;
      if (best < least) least = best;
    }
    if (least > stop) return Infinity;
    [previous, current] = [current, previous];
  }
  let end = previous[m];
  for (let j = m - loose; j < m; j++) if (previous[j] < end) end = previous[j];
  return end / total;
}
