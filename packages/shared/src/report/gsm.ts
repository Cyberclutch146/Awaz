import { toLatin } from './latin';

// How a text message is counted. One character outside GSM-7 makes the whole message three times as long.
const BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const EXTENDED = '^{}\\[~]|€';

export const isGsm7 = (text: string) => [...text].every((c) => BASIC.includes(c) || EXTENDED.includes(c));

const swaps: Record<string, string> = { '±': '+/-', '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '\u00a0': ' ', '₹': 'Rs ' };
/** Writes the same thing in GSM-7 where that is possible: accents go, Bengali and Hindi are spelled in Latin letters. */
export const toGsm7 = (text: string) =>
  [...toLatin(text)]
    .map((c) => {
      if (isGsm7(c)) return c;
      const plain = swaps[c] ?? c.normalize('NFKD').replace(/\p{M}/gu, '');
      return plain && isGsm7(plain) ? plain : c;
    })
    .join('');

/** How many parts the network bills and sends. */
export function segments(text: string) {
  if (isGsm7(text)) {
    const n = [...text].reduce((sum, c) => sum + (EXTENDED.includes(c) ? 2 : 1), 0);
    return n <= 160 ? 1 : Math.ceil(n / 153);
  }
  return text.length <= 70 ? 1 : Math.ceil(text.length / 67);
}
