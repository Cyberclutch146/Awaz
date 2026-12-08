# Handoff, 2026-12-08

Read this to resume Part 1. The plan (`docs/plan/01-ui.md`) stays the authority; this only adds what the plan does not say. Overwrite it at the next handoff.

## Where it stands

- Branch `part-1-ui`. Nothing is pushed.
- Done: tasks 1.1 to 1.8 and Checkpoint A.
- Next: **the review fixes in `docs/plan/01a-review-fixes.md`** (R1 to R10), from `docs/REVIEW.md`. Then 1.9, the picture grid. Checkpoint B comes after 1.12.
- Type check, lint and 76 tests passed at `cbf5216`.

## What 1.7 and 1.8 added

| Piece | Where |
|---|---|
| App state: the shared machine, onboarded flag, practice flag, what to fake | `apps/mobile/src/state/AppState.tsx` |
| Dev panel. Jumps replay real events, so they cannot make an impossible state | `apps/mobile/src/dev/DevPanel.tsx`, `packages/shared/src/fixtures/jump.ts` |
| Home | `apps/mobile/app/index.tsx` |
| The one emergency route. It picks a screen by `machine.state` | `apps/mobile/app/sos/index.tsx` |
| Listening | `apps/mobile/src/screens/sos/Listening.tsx` |

Every state except `listening` still shows its name as a placeholder. A new screen is one more branch in `app/sos/index.tsx`, which already lays the Dev control over the top bar.

Practice, Settings and Finish setup do nothing until 1.15, 1.16 and 1.13.

## Settle these before or during the tasks named

None of these is answered by the plan, so ask the owner.

- **1.9:** what does system Back do on the grid? "Back to speaking" or "Cancel"?
- **1.9:** the grid can be opened after phrases were already heard. Are they shown as selected? The machine can only add phrases (`ICON_CHOSEN`), so un-selecting a heard one would need a machine change.
- **1.10:** `fixtures/messages.ts` has one message per recognition scenario. The plan does not say what to show when the phrases came from the grid or from a pick that differs from the scenario.

Also due in 1.9: the "I fell" and "accident" icons are weak.

## Checking on the emulator

The commands are in `01-ui.md`, "Verifying on the emulator". Learned since:

- Changing the font scale restarts the app and loses its state. Set 2.0 first, then set up the state.
- Opening the app can leave it behind the launcher. Send the `am start` link a second time.
- The dev panel sheet scrolls. Language, theme and flag chips are below the fold.
- To tap by label, `adb shell uiautomator dump`, pull the XML and tap the centre of the node whose `content-desc` matches. Retry once: a dump taken while a sheet fades in misses nodes.
- Stopping Metro makes its background task report "failed, exit 255". That is expected.

## Not verified

- TalkBack by ear: labels and roles were read from the accessibility tree only, and the 1.8 announcements were not heard.
- The SOS vibration, and anything on a physical phone.
- Bengali and Hindi, including the new `home.*` and `listening.*` strings. Hindi was not screenshotted in 1.7 or 1.8.

## Seen once, not explained

- In 1.7, one dev panel jump to `active` did nothing. Later tries all worked.
- In 1.8, a few scripted test steps ended on the home screen or restarted the app. The device log shows the app removed from Recents and reopened from the Expo Go icon, which the script does not do, so someone was probably using the emulator. The steps passed when rerun.
