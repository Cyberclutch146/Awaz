// Which phone numbers this version may ever contact.
import { LONG_EMERGENCY } from './regions';

/** +919800000001 from "98000 00001", "098000-00001" or "+91 98000 00001". Null for anything that is not a full number. */
export function fullNumber(typed: string): string | null {
  if (/[^\d\s()+.-]/.test(typed)) return null;
  const digits = typed.replace(/\D/g, '');
  if (typed.trim().startsWith('+')) return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : null;
  const local = digits.replace(/^0+/, '');
  if (/^[6-9]\d{9}$/.test(local)) return `+91${local}`;
  return /^91[6-9]\d{9}$/.test(local) ? `+${local}` : null;
}

/**
 * Null means: do not contact. Emergency and other short numbers never pass, in any build, because none of them is a
 * full number; the few that look like one are listed. Reaching the real 112 needs an agreement with its operator and a
 * change here, on purpose (D32).
 */
export function mayContact(typed: string, allowed: readonly string[] | 'anyone'): string | null {
  const number = fullNumber(typed);
  if (!number || (LONG_EMERGENCY as readonly string[]).includes(number)) return null;
  return allowed === 'anyone' || allowed.some((a) => fullNumber(a) === number) ? number : null;
}
