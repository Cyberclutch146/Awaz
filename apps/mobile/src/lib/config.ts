// What this build may contact. Set when it is built; see docs/run.md. Nothing is set by default, and then nothing leaves the phone.
const list = (text = '') => text.split(',').map((x) => x.trim()).filter(Boolean);
const bare = (url = '') => url.trim().replace(/\/+$/, '');

/** "Awaz Test", to look at on a phone: it has no permission to text, call or reach the internet (D76, app.config.js). */
export const TRY = process.env.EXPO_PUBLIC_BUILD === 'try';
export const API_URL = bare(process.env.EXPO_PUBLIC_API_URL);
export const WEB_URL = bare(process.env.EXPO_PUBLIC_WEB_URL);
/** Stands in for 112: the number of a teammate who knows. Never a short number, `mayContact` refuses those. */
export const SIMULATED_112 = (process.env.EXPO_PUBLIC_SIMULATED_112 ?? '').trim();

/** Only a release made on purpose knows the real 112, and then only to open the phone's dialer with it (D43). */
export const REAL_112 = !__DEV__ && process.env.EXPO_PUBLIC_BUILD === 'production';
/** A test build texts and calls only the people on its list. */
export const MAY_CONTACT = REAL_112 ? 'anyone' : [SIMULATED_112, ...list(process.env.EXPO_PUBLIC_TEST_CONTACTS)];
/** For a store that does not allow the SMS permission: every message is sent by the person's own hand (D69). */
export const HAND_SMS = process.env.EXPO_PUBLIC_SMS === 'hand';
/** Show how sending would look, marked as pretended, for whoever is not on the list. */
export const PRETEND = !REAL_112 && (__DEV__ || TRY || process.env.EXPO_PUBLIC_PRETEND === '1');
/** Without any of these, development plays the scripted deliveries of the dev panel for the example person. */
export const CONNECTED = !!(API_URL || SIMULATED_112);
