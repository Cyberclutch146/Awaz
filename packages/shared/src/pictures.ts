// One family of pictures for the emergencies, drawn for Awaz on a 48 grid, as data so the app and the
// web pages draw the same ones. Solid shapes in the text colour; window yellow marks where the problem is.
import type { PhraseId } from './types';

/** `ink` is the shape, `spot` the problem, `ground` what the picture stands on, `night` always dark. */
export type Paint = 'ink' | 'spot' | 'ground' | 'night';
export type Shape = ({ d: string } | { circle: [cx: number, cy: number, r: number] }) & {
  fill?: Paint;
  stroke?: Paint;
  width?: number;
};

const limb = (stroke: Paint, d: string, width = 6): Shape => ({ d, stroke, width });
const solid = (fill: Paint, d: string): Shape => ({ d, fill });
/** Filled, with rounded corners. */
const soft = (fill: Paint, d: string, width = 2): Shape => ({ d, fill, stroke: fill, width });
const dot = (fill: Paint, ...circle: [number, number, number]): Shape => ({ circle, fill });
const wheel = (cx: number, cy: number): Shape => ({ circle: [cx, cy, 5.5], fill: 'ink', stroke: 'ground', width: 2 });

const burst = (cx: number, cy: number, r: number) =>
  Array.from({ length: 16 }, (_, i) => {
    const a = (Math.PI * i) / 8;
    const d = i % 2 ? r * 0.55 : r;
    return `${i ? 'L' : 'M'}${(cx + d * Math.sin(a)).toFixed(1)} ${(cy - d * Math.cos(a)).toFixed(1)}`;
  }).join('') + 'Z';

export const pictures = {
  ambulance: [
    soft('ink', 'M3 12h27v24H3zM30 19h8l7 9v8H30z'),
    solid('ground', 'M33 22h4l4 6h-8z'),
    solid('spot', 'M14 16h6v5h5v6h-5v5h-6v-5H9v-6h5z'),
    wheel(13, 37),
    wheel(36, 37),
  ],
  fire: [
    solid('ink', 'M25 2c2 9 15 13 15 27a16 16 0 0 1-32 0c0-7 4-10 6-16 3 2 4 5 4 8 4-5 7-11 7-19z'),
    solid('spot', 'M24.5 24c1 4 7 6 7 12a7.5 7.5 0 0 1-15 0c0-5 6-7 8-12z'),
  ],
  police: [
    soft('ink', 'M8 11 24 4l16 7-4 8H12z'),
    solid('ink', 'M14 21h20v2a10 10 0 0 1-20 0z'),
    solid('ink', 'M6 46c0-8 5-11 12-11h12c7 0 12 3 12 11z'),
    solid('spot', burst(24, 11.5, 4.5)),
    solid('ground', 'M20 35l4 6 4-6z'),
    dot('spot', 33, 41, 2.5),
  ],
  chest_pain: [
    dot('ink', 24, 11, 8),
    solid('ink', 'M8 46V34c0-7 5-11 11-11h10c6 0 11 4 11 11v12z'),
    solid('spot', burst(29, 35, 9)),
  ],
  cant_breathe: [
    dot('ink', 24, 10, 7.5),
    solid('ink', 'M5 46V33c0-7 5-12 12-12h14c7 0 12 5 12 12v13z'),
    solid(
      'spot',
      'M22 27h4v7l3 2c1-3 2-5 4-5 4 0 5 6 5 13-4 1-8 0-9-2v-3l-5-3-5 3v3c-1 2-5 3-9 2 0-7 1-13 5-13 2 0 3 2 4 5l3-2z',
    ),
  ],
  fell: [
    dot('ink', 9, 33, 6),
    limb('ink', 'M18 36l14 1 5-10 7 4', 7),
    limb('ink', 'M19 35l5-10'),
    limb('ink', 'M3 45h42', 4),
    limb('spot', 'M10 20C12 11 19 6 28 7', 5),
    solid('spot', 'M3 17l14 2-9 10z'),
  ],
  bleeding: [
    limb('ink', 'M9 13h21', 14),
    dot('ink', 36, 13, 8.5),
    limb('spot', 'M15 9l8 8', 5),
    solid('ink', 'M20 24c3 5 7 9 7 14a7 7 0 0 1-14 0c0-5 4-9 7-14z'),
    solid('ink', 'M36 28c2 3 4 5 4 8a4 4 0 0 1-8 0c0-3 2-5 4-8z'),
  ],
  // One side of the face drops: the sign people are taught to look for.
  stroke: [
    dot('ink', 24, 24, 21),
    solid('spot', 'M24 3a21 21 0 0 1 0 42z'),
    limb('ground', 'M24 3v42', 2),
    dot('ground', 16, 19, 3),
    limb('night', 'M29 22c2 2 5 2 7 0', 3),
    limb('ground', 'M12 30c3 4 7 5 11 4', 3),
    limb('night', 'M25 34c3 0 6 1 8 5', 3),
  ],
  seizure: [
    dot('ink', 24, 16, 13),
    solid('ink', 'M9 46c0-9 6-13 15-13s15 4 15 13z'),
    solid('spot', 'M26 5l-9 12h6l-2 9 10-13h-6z'),
    limb('ink', 'M6 9c-3 4-3 10 0 14M42 9c3 4 3 10 0 14', 3.5),
  ],
  accident: [
    { d: burst(35, 14, 13), fill: 'spot', stroke: 'ink', width: 2.5 },
    soft('ink', 'M2 38V27l6-2 5-9h13l6 9 6 3v10z'),
    solid('ground', 'M15 19h8l4 6H12z'),
    wheel(11, 39),
    wheel(30, 39),
  ],
  danger: [
    { d: 'M24 5 45 42H3z', fill: 'spot', stroke: 'ink', width: 5 },
    limb('night', 'M24 18v11', 5),
    dot('night', 24, 36, 2.8),
  ],
  help: [
    dot('ink', 24, 19, 7),
    limb('ink', 'M8 12l7 16M40 12l-7 16'),
    soft('ink', 'M13 28h22l-2 18H15z', 4),
    limb('spot', 'M24 3v5M15 4l2 4M33 4l-2 4', 4),
  ],
} satisfies Partial<Record<PhraseId, Shape[]>>;

export type PictureId = keyof typeof pictures;
export const hasPicture = (id: PhraseId): id is PictureId => id in pictures;
