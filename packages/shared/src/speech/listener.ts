// Cuts the microphone's stream into utterances. Feed it chunks; it says how loud it is and hands over each phrase whole.
import { RATE } from './features';
import { findSpeech } from './trim';

const STEP = RATE / 100;
/** Slow speech stops and starts. A pause has to be this long before the phrase is over. */
export const PAUSE_MS = 1100;
const MAX_MS = 8000;
/** Sound kept from before the phrase: its soft beginning, and enough quiet to know the room. */
const LEAD_MS = 600;
const GUESS_MS = 400;
const START_DB = 9;
const START_STEPS = 5;

export type ListenerEvents = {
  /** 0 to 1, about ten times a second: what the hill shows. */
  onLevel: (level: number) => void;
  /** The voice has stopped, perhaps for good: work can start while the pause runs out. */
  onPause?: (samples: Float32Array) => void;
  /** 16 kHz sound with quiet at both ends. `paused` when nothing more was said since `onPause`. */
  onPhrase: (samples: Float32Array, paused: boolean) => void;
};

export class Listener {
  private kept: Float32Array[] = [];
  private length = 0;
  private rest = new Float32Array(0);
  private floor = -45;
  private loud = 0;
  private silent = 0;
  /** How loud this phrase gets. */
  private top = -99;
  private speaking = 0;
  private paused = false;
  private readonly pause: number;

  constructor(private readonly events: ListenerEvents, pauseMs = PAUSE_MS) {
    this.pause = pauseMs / 10;
  }

  /** Sound at 16 kHz, any length. */
  push(chunk: Float32Array) {
    const samples = new Float32Array(this.rest.length + chunk.length);
    samples.set(this.rest);
    samples.set(chunk, this.rest.length);
    let peak = -99;
    let at = 0;
    for (; at + STEP <= samples.length; at += STEP) {
      const step = samples.subarray(at, at + STEP);
      const db = this.step(step);
      if (db > peak) peak = db;
    }
    this.rest = samples.slice(at);
    // From the quiet of the room to 35 dB above it, or to a clear voice close by.
    this.events.onLevel(Math.min(1, Math.max(0, (peak - this.floor - 3) / 35)));
  }

  /** Forgets what it heard, but not how loud the room is. */
  reset() {
    this.kept = [];
    this.length = 0;
    this.loud = this.silent = this.speaking = 0;
    this.top = -99;
    this.paused = false;
  }

  private step(step: Float32Array): number {
    let mean = 0;
    for (const s of step) mean += s;
    mean /= step.length;
    let sum = 0;
    for (const s of step) sum += (s - mean) ** 2;
    const db = 10 * Math.log10(sum / step.length + 1e-9);

    // The room: falls to any quieter moment at once, rises slowly, so speech does not become the room.
    this.floor = db < this.floor ? Math.max(-80, this.floor + (db - this.floor) * 0.3) : this.floor + 0.03;

    this.kept.push(step.slice());
    this.length++;
    const loud = db > this.floor + START_DB;
    if (!this.speaking) {
      this.loud = loud ? this.loud + 1 : Math.max(0, this.loud - 1);
      if (this.loud >= START_STEPS) {
        this.speaking = 1;
        this.silent = this.loud = 0;
        this.top = db;
      } else if (this.length > LEAD_MS / 10) {
        this.kept.shift();
        this.length--;
      }
      return db;
    }
    this.speaking++;
    this.top = Math.max(this.top, db);
    // Against the voice itself, and for a moment, not one click: a room that rustles must not keep the phrase open.
    const voiced = db > this.floor + Math.max(START_DB, (this.top - this.floor) * 0.45);
    this.loud = voiced ? this.loud + 1 : 0;
    if (this.loud >= 3) {
      this.silent = 0;
      this.paused = false;
    } else this.silent++;
    if (this.silent === GUESS_MS / 10) {
      this.paused = true;
      this.events.onPause?.(this.sound());
    }
    if (this.silent >= this.pause || this.speaking >= MAX_MS / 10) this.finish();
    return db;
  }

  /** The phrase so far, for "Stop" on the recording screen. False when there was none. */
  finish(): boolean {
    const samples = this.sound();
    const paused = this.paused;
    this.reset();
    if (!samples.length || !findSpeech(samples)) return false;
    this.events.onPhrase(samples, paused);
    return true;
  }

  private sound() {
    const samples = new Float32Array(this.length * STEP);
    this.kept.forEach((s, i) => samples.set(s, i * STEP));
    return samples;
  }
}
