import { expect, test } from 'vitest';
import { placeholder } from './index';

test('shared package exports its placeholder', () => {
  expect(placeholder).toContain('Awaz');
});
