import { describe, expect, test } from 'vitest';
import { composite, contrast } from './contrast';
import { cssVars } from './cssVars';
import { color } from './tokens';

describe.each(['light', 'dark'] as const)('%s theme contrast', (theme) => {
  const c = color[theme];
  const grounds = ['bg', 'surface', 'raised'] as const;
  const inks = ['text', 'textSecondary', 'textMuted', 'ok', 'warn', 'info'] as const;

  const pairs = [
    ...inks.flatMap((ink) => grounds.map((ground) => [ink, ground, 4.5] as const)),
    ['onSos', 'sos', 4.5] as const,
    ['onSos', 'sosPressed', 4.5] as const,
    ['onAction', 'action', 4.5] as const,
    ['onLamp', 'lamp', 4.5] as const,
    ['onSign', 'sign', 4.5] as const,
    // The lit window has to stand out on the plate and on the night sky.
    ['lamp', 'sign', 4.5] as const,
    ...grounds.map((ground) => ['border', ground, 3] as const),
    ['sos', 'bg', 3] as const,
    ['sos', 'surface', 3] as const,
  ];

  test.each(pairs)('%s on %s reaches %s:1', (ink, ground, min) => {
    expect(contrast(c[ink], c[ground])).toBeGreaterThanOrEqual(min);
  });
});

test('contrast and compositing maths', () => {
  expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21);
  expect(composite('#000000', '#FFFFFF')).toBe('#E6E6E6');
});

test('cssVars lists every token', () => {
  const css = cssVars('dark');
  expect(css).toContain('--textMuted: #9AA7BF;');
  expect(css.split('\n')).toHaveLength(Object.keys(color.dark).length);
});
