// After a screen or sheet appears, presses are ignored for a moment, so the second tap of a
// tremor double tap cannot land on whatever replaced the first control.
export const PRESS_HOLD_MS = 600;
let heldUntil = 0;
export const holdPresses = (now = Date.now()) => {
  heldUntil = now + PRESS_HOLD_MS;
};
export const pressesHeld = (now = Date.now()) => now < heldUntil;
