import { describe, expect, test, vi } from 'vitest';
import { incidents } from '../fixtures/incidents';
import { profile } from '../fixtures/profile';
import en from './en.json';
import { locales } from './locales';
import { t, type StringKey } from './t';

describe.each(Object.entries(locales))('%s strings', (_, { strings }) => {
  test('has the same keys as English', () => {
    expect(Object.keys(strings).sort()).toEqual(Object.keys(en).sort());
  });

  test('has no empty value and no exclamation mark', () => {
    for (const [key, value] of Object.entries(strings)) {
      expect(value.trim(), key).not.toBe('');
      expect(value, key).not.toContain('!');
    }
  });
});

const marks = (value: string) => [...value.matchAll(/\{\w+\}/g)].map(String).sort();
// The welcome screen, the web pages and the note that 112 is not told speak about 112 itself, not about the number
// this build uses.
const aboutTheService = /^(welcome\.|web\.|confirm\.realContacts$)/;

test.each(Object.entries(locales))('%s keeps every placeholder and labels the number as simulated', (_, { strings }) => {
  for (const [key, value] of Object.entries(strings)) {
    expect(marks(value), key).toEqual(marks(en[key as StringKey]));
    if (value.includes('112') && !aboutTheService.test(key)) expect(value, key).toContain(strings['home.simulatedNumber']);
  }
});

test('the fixtures hold no number anyone could dial', () => {
  const all = JSON.stringify([profile, incidents]);
  expect(all).not.toMatch(/\b112\b/);
  expect(all).not.toMatch(/\d{7,}/);
});

test('English ends with a full stop only after more than one sentence', () => {
  for (const [key, value] of Object.entries(en)) {
    if (value.endsWith('.')) expect(value, key).toMatch(/[.?]\s/);
  }
});

test('t translates, interpolates and falls back', () => {
  expect(t('bn', 'phrase.chest_pain')).toBe('বুকে ব্যথা');
  expect(t('en', 'status.retrying', { seconds: 5 })).toBe('Retrying in 5 s');
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(t('bn', 'no.such' as StringKey)).toBe('no.such');
  expect(warn).toHaveBeenCalledOnce();
  warn.mockRestore();
});

// Type check only, never called.
// @ts-expect-error a wrong key must not compile
export const wrongKey = () => t('en', 'no.such');
