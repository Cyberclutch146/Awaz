// Bengali and Hindi names and addresses in Latin letters, so that an English text message stays short and can be read
// by whoever answers. The two scripts sit in Unicode in the same order, 0x80 apart, so one table serves both.
const BASE = { devanagari: 0x0900, bengali: 0x0980 };

const vowels: Record<number, string> = {
  0x05: 'a', 0x06: 'a', 0x07: 'i', 0x08: 'i', 0x09: 'u', 0x0a: 'u', 0x0b: 'ri', 0x0d: 'e', 0x0f: 'e', 0x10: 'ai', 0x11: 'o', 0x13: 'o', 0x14: 'au',
};
const signs: Record<number, string> = {
  0x3e: 'a', 0x3f: 'i', 0x40: 'i', 0x41: 'u', 0x42: 'u', 0x43: 'ri', 0x45: 'e', 0x47: 'e', 0x48: 'ai', 0x49: 'o', 0x4b: 'o', 0x4c: 'au',
};
const consonants =
  'k kh g gh ng ch chh j jh n t th d dh n t th d dh n n p ph b bh m y r r l l l v sh sh s h'.split(' '); // from 0x15 to 0x39
const NUKTA = 0x3c;
const VIRAMA = 0x4d;
const after: Record<number, string> = { 0x01: 'n', 0x02: 'n', 0x03: 'h', 0x4e: 't', 0x64: '.', 0x65: '.' };
const dotted: Record<number, string> = { 0x21: 'r', 0x22: 'rh', 0x2f: 'y', 0x1c: 'z', 0x2b: 'f' };
const composed: Record<number, string> = { 0x58: 'q', 0x59: 'kh', 0x5a: 'g', 0x5b: 'z', 0x5c: 'r', 0x5d: 'rh', 0x5e: 'f', 0x5f: 'y' };

const offset = (c: string) => {
  const code = c.codePointAt(0)!;
  if (code >= BASE.bengali && code < BASE.bengali + 0x80) return code - BASE.bengali;
  if (code >= BASE.devanagari && code < BASE.devanagari + 0x80) return code - BASE.devanagari;
  return null;
};

const word = (text: string) => {
  const chars = [...text.normalize('NFC')].map((c) => offset(c) ?? -1);
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    let sound = c >= 0x15 && c <= 0x39 ? consonants[c - 0x15] : composed[c];
    if (sound) {
      if (chars[i + 1] === NUKTA) {
        sound = dotted[c] ?? sound;
        i++;
      }
      const next = chars[i + 1];
      out += sound;
      if (next === VIRAMA) i++;
      else if (next !== undefined && signs[next] !== undefined) {
        out += signs[next];
        i++;
      } else if (next !== undefined) out += 'a'; // The vowel nobody writes; at the end of a word nobody says it.
    } else if (c >= 0x66 && c <= 0x6f) out += String(c - 0x66);
    else out += vowels[c] ?? after[c] ?? '';
  }
  return out[0] ? out[0].toUpperCase() + out.slice(1) : '';
};

export const toLatin = (text: string) => text.replace(/[\u0900-\u09ff]+/g, word);
