import { getRandomBytes } from 'expo-crypto';

const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** 128 random bits in 22 letters that are safe in a link and in an SMS. */
export function newToken() {
  const bytes = getRandomBytes(16);
  let text = '';
  let held = 0;
  let bits = 0;
  for (const byte of bytes) {
    held = (held << 8) | byte;
    bits += 8;
    while (bits >= 6) {
      bits -= 6;
      text += letters[(held >> bits) & 63];
    }
    held &= (1 << bits) - 1;
  }
  return text + letters[(held << (6 - bits)) & 63];
}
