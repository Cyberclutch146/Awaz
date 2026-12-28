// Keeps the app's timers running behind a phone call or a dark screen, for as long as there is something left to send (D59).
import { AppRegistry, AppState, Platform } from 'react-native';
import AwazNative from '../../modules/awaz-native';

/** Never longer than this, so that a fault cannot empty the battery. Kotlin stops the service a little later by itself. */
const LONGEST_MS = 3 * 3600_000;

let wanted = false;
/** Asked for, and not over yet. */
let running = false;
let rest: (() => void) | null = null;

// The service runs as long as this promise is open, and Android keeps the timers going as long as the service runs.
const task = () =>
  new Promise<void>((done) => {
    const limit = setTimeout(() => rest?.(), LONGEST_MS);
    rest = () => {
      clearTimeout(limit);
      rest = null;
      running = false;
      done();
    };
    // It was over before the service had started.
    if (!wanted) rest();
  });
if (Platform.OS === 'android') AppRegistry.registerHeadlessTask('AwazSending', () => task);

function ask() {
  // Android lets an app start this only while it is on screen.
  if (!wanted || running || AppState.currentState !== 'active') return;
  try {
    running = AwazNative?.stayAwake() ?? false;
  } catch {
    running = false; // Then sending waits while Awaz is behind another app, and goes on after.
  }
}
AppState.addEventListener('change', ask);

export function stayAwake(on: boolean) {
  wanted = on;
  if (on) ask();
  else rest?.();
}
