# Part 3 — native SMS, call and delivery

**Status:** built 2026-12-28, D32 to D37, `docs/run.md`. **Open:** the Android module has compiled and passed its rules, never run on a phone; the spike of milestone 2; what the far end hears in a call. Sending stops while Android has the app paused (no foreground service yet).

**Goal:** the Send button sends a real SMS from the phone's SIM to a simulated 112 number, and the sending screen shows real delivery states.

**PRD:** constraints C1 to C8 (lines 202–215), FR-50 to FR-56 (lines 334–340), fallback logic (lines 681–694), build step 3 (line 981).

## Milestones

1. Move from Expo Go to a development build. Confirm the JDK and Gradle versions work.
2. Spike on a real phone, before any design: `SmsManager` to a teammate's number; placing a call and switching to speaker; what the far end hears when speech plays during the call. Write the result down: it decides whether the speaker experiment is ever shown.
3. Kotlin Expo module `awaz-native`: `sendSms` (always `sendMultipartTextMessage`), `placeCall`, `setSpeaker`, with permission handling and sent/delivered callbacks.
4. The emergency number comes from the build type. Non-production builds are locked to a simulated number and cannot be pointed at 112 from the UI or from config.
5. Delivery layer in the app: one adapter per channel, in-memory queue with retry and backoff, feeding the same `ChannelAttempt` updates the Part 1 mocks produce.
6. Fallback when SMS permission is missing: a pre-filled SMS the user sends with one tap.
7. Real permission requests replace the Part 1 permission screen.
8. Location: last known fix at once, refine for 30 seconds, send an update if it improves by more than 50 m.

Deferred to P1: persistent `WorkManager` queue, foreground service, home-screen widget.

## Open questions for the interview

- Is there a physical Android phone with a SIM for testing, and a second phone to act as simulated 112?
- Which number is the simulated 112?
- Is the call to 112 (FR-53) wanted at all, given that the app cannot speak into it?
