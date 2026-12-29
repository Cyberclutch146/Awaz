// What this build may contact. Set when it is built; see docs/run.md. Nothing is set by default, and then nothing leaves the phone.
const list = (text = '') => text.split(',').map((x) => x.trim()).filter(Boolean);
const bare = (url = '') => url.trim().replace(/\/+$/, '');

/** "Awaz Test": really texts and calls the person's own contacts. 112 stays simulated, and no number stands in for it (D77). */
export const REAL_CONTACTS = process.env.EXPO_PUBLIC_BUILD === 'contacts';
export const API_URL = bare(process.env.EXPO_PUBLIC_API_URL);
export const WEB_URL = bare(process.env.EXPO_PUBLIC_WEB_URL);
/** Stands in for 112: the number of a teammate who knows. Never a short number, `mayContact` refuses those. */
export const SIMULATED_112 = (process.env.EXPO_PUBLIC_SIMULATED_112 ?? '').trim();

/** Only a release made on purpose knows the real 112, and then only to open the phone's dialer with it (D43). */
export const REAL_112 = !__DEV__ && process.env.EXPO_PUBLIC_BUILD === 'production';
/** Any other build texts and calls only the people on its list. Emergency numbers pass in none: see `mayContact`. */
export const MAY_CONTACT = REAL_112 || REAL_CONTACTS ? 'anyone' : [SIMULATED_112, ...list(process.env.EXPO_PUBLIC_TEST_CONTACTS)];
/** For a store that does not allow the SMS permission: every message is sent by the person's own hand (D69). */
export const HAND_SMS = process.env.EXPO_PUBLIC_SMS === 'hand';
/** Show how sending would look, marked as pretended, for whoever is not on the list. */
export const PRETEND = !REAL_112 && (__DEV__ || REAL_CONTACTS || process.env.EXPO_PUBLIC_PRETEND === '1');
/** Without any of these, development plays the scripted deliveries of the dev panel for the example person. */
export const CONNECTED = !!(API_URL || SIMULATED_112);
