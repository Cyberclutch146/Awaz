import { expect, test } from 'vitest';
import { holdPresses, pressesHeld } from './pressHold';

test('presses are held for 600 ms', () => {
  holdPresses(1000);
  expect(pressesHeld(1599)).toBe(true);
  expect(pressesHeld(1600)).toBe(false);
});
