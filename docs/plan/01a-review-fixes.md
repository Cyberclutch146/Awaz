# Part 1a — fixes from the review

Fixes for the findings in `docs/REVIEW.md` (M1 to M5, m1 to m10). Do these before task 1.9.

Every decision is already made: D13 to D18 in `00-overview.md`. No interview is needed. If something here turns out to be wrong or unclear, stop and ask the owner; do not improvise.

## How to work

1. Read `CLAUDE.md`, then this file. Read `docs/REVIEW.md` only for the finding a task names.
2. Do the tasks in order, one at a time. One task, one commit, on `part-1-ui`, named `part1(review): <what>`. Never push.
3. Before the first UI edit of the session, read `docs/design/direction.md` and the `impeccable` skill's `reference/craft-floor.md` and `reference/android.md` (required by `CLAUDE.md`).
4. Change only the files a task lists. If a task needs another file, stop and ask.
5. After every task run `pnpm typecheck`, `pnpm test`, `pnpm lint` from the repo root. All three must pass before the commit.
6. Tick the box and add at most three lines under **Notes** when something differed from this plan.
7. Stop at the **Stop** in R10 and wait for the owner.

**Safety, as always:** no `tel:` or `sms:` links, never a real number, "Simulated 112" wherever the number shows.

**Stop and ask when:** a fix does not work after two attempts; a check in **Accept** fails and the cause is not obvious; anything would change behaviour this file does not describe.

## Checking on the emulator

Metro: `npx expo start` from `apps/mobile` (run it in the background). Emulator `medium_phone` is 1080 × 2400 px, 2.625 px per dp.

These Git Bash helpers were used for the review and work. Put them in a scratch file outside the repo and `source` it.

```bash
export MSYS_NO_PATHCONV=1
ADB="$ANDROID_HOME/platform-tools/adb.exe"
a() { "$ADB" "$@"; }
shot() { a shell screencap -p /sdcard/r.png && a pull /sdcard/r.png "$1" >/dev/null; }   # $1 = full Windows path
open() { a shell am start -a android.intent.action.VIEW -d "'exp://127.0.0.1:8081/--$1'" >/dev/null; }
front() { a shell dumpsys activity activities | grep -m1 topResumedActivity | grep -oE '[a-z.]+/[A-Za-z.]+'; }
dump() { a shell "rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml >/dev/null 2>&1; cat /sdcard/u.xml 2>/dev/null" | sed 's/>/>\n/g'; }
labels() { dump | grep -oE '(text|content-desc)="[^"]+"[^>]*bounds="[^"]+"' | sed -E 's/(text|content-desc)="([^"]+)".*bounds="([^"]+)"/\2  \3/' | grep -v '^&#'; }
centre() { dump | grep -E "(content-desc|text)=\"$1\"" | head -1 | grep -oE 'bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]"' | sed -E 's/[^0-9]+/ /g' | awk '{print int(($1+$3)/2), int(($2+$4)/2)}'; }
tap() { local c; c=$(centre "$1"); [ -z "$c" ] && { echo "NO NODE: $1"; return 1; }; a shell input tap $c; }
```

Rules learned the hard way:

- First: `a reverse tcp:8081 tcp:8081`, then `open "/?__expo_disable_fab=1"`. Check `front` prints `host.exp.exponent/.experience.ExperienceActivity` before any tap. If it prints the launcher, send the link again.
- **Never tap by coordinate without checking `front` first.** The launcher's dock holds Phone and Messages.
- **Never start a swipe in the bottom 5% of the screen** (y above 2280). It is the system "go home" gesture.
- Wait one second after opening a sheet before tapping in it. Earlier taps are dropped.
- `dump` returns nothing while the hill is moving (the "Listening" state). Use a fixed position or wait for a still state.
- In Hindi and Bengali the dev panel's chips sit lower. Tap them by label, not by position.
- Changing the font scale restarts the app. Set it first, then set up the state. Restore `font_scale 1.0` and `cmd uimode night no` when done.
- Set a language without the dev panel: `open "/dev/gallery?locale=hi&__expo_disable_fab=1"`, wait, then press Back.
- Two taps a set time apart: `a shell "input tap X Y; sleep 0.5; input tap X Y"`.
- Screenshots for this part go in `shots/review/` (gitignored).

---

## [x] R1 Presses are held when a screen or sheet appears (M1)

**Goal:** the second tap of a double tap can never land on whatever replaced the first control.

**Do:**

- New file `packages/shared/src/pressHold.ts`:

  ```ts
  // After a screen or sheet appears, presses are ignored for a moment, so the second tap of a
  // tremor double tap cannot land on whatever replaced the first control.
  export const PRESS_HOLD_MS = 600;
  let heldUntil = 0;
  export const holdPresses = (now = Date.now()) => {
    heldUntil = now + PRESS_HOLD_MS;
  };
  export const pressesHeld = (now = Date.now()) => now < heldUntil;
  ```

- New file `packages/shared/src/pressHold.test.ts`: after `holdPresses(1000)`, `pressesHeld(1599)` is true and `pressesHeld(1600)` is false.
- `packages/shared/src/index.ts`: add `export * from './pressHold';`.
- `apps/mobile/src/ui/Touchable.tsx`: delete `SECOND_PRESS_MS` and use `PRESS_HOLD_MS`. In `press()`, return early when `pressesHeld(now)` is true, before the existing per-control check. Keep the per-control check.
- `apps/mobile/src/ui/Screen.tsx`: `useEffect(() => holdPresses(), []);`
- `apps/mobile/src/ui/Sheet.tsx`: `useEffect(() => { if (visible) holdPresses(); }, [visible]);` and make the scrim's `onPress` do nothing while `pressesHeld()`.
- `apps/mobile/app/sos/index.tsx`: `useEffect(() => holdPresses(), [machine.state]);` so every state change on this route holds presses, whatever components render it.
- `docs/plan/01-ui.md`: add to **Accept** of 1.9, 1.10, 1.11 and 1.12: "Two taps 500 ms apart on the control that opens this screen or sheet do nothing here."

**Don't:** make the per-control guard global. Quick taps on different controls of the same screen must still work (the picture grid needs that).

**Accept:**

- On home, two taps on "Dev" 0.5 s apart: the sheet stays open. (Before this fix it closed.) Also at 0.05 s and 0.35 s. At 0.9 s the second tap may close it; that is correct.
- Tap SOS, then 0.5 s later tap where "Cancel" sits on Listening (about 792, 2200): the screen stays on Listening.
- A single tap on every Listening button still works, one second after the screen appears.
- System Back still works at once.

**Notes:** Single-tap checks needed an app restart between "Show pictures" and "Cancel": SOS from home reopens the old report until R5 (m1).

## [ ] R2 Hindi text loses its last word at font scale 2.0 (M2)

**Goal:** no word of a phrase is ever dropped, in any language, at any font scale.

**Reproduce first:** font scale 2.0, Hindi, scenario `clear`, press SOS, wait 8 s. The second chip must read "मैं अकेला / अकेली हूँ". Before the fix it ends at "अकेली". Take a "before" screenshot.

**Do:**

- `apps/mobile/src/ui/Text.tsx`: add `textBreakStrategy="simple"` to the native `Text`, before `{...props}`.
- Check the matrix below. If every cell is clean, remove `paddingHorizontal: 1` and its comment, then check Bengali "আমি একা" at font scale 1.0 (the case that padding was added for). If that chip or headline now loses "একা", put the padding and comment back.
- `DESIGN.md`: no change if the matrix is clean. If Hindi still clips anywhere, do not edit docs; stop.

**Matrix:** Hindi and Bengali, at font scale 1.0, 1.3 and 2.0: home, and Listening at rest in scenario `clear` (two chips and the headline) and in scenario `unsure` (three candidates and "None of these"). Twelve states. Read the screenshots; also compare each chip's `text` in `labels` with what the screenshot shows.

**If `simple` does not fix it:** revert it, write what you saw under Notes, and stop. Do not try other fixes without the owner.

**Accept:** the matrix is clean. English home and Listening at 2.0 look as before.

**Notes:** `textBreakStrategy="simple"` is in, and the 1 dp padding was kept. The matrix needs real Android text, so this stays open.

## [x] R3 Dev-only things stay in development builds (M3, D17)

**Do:**

- `apps/mobile/app/dev/gallery.tsx`: rename the component to `GalleryScreen` (not exported) and add

  ```tsx
  export default function Gallery() {
    return __DEV__ ? <GalleryScreen /> : <Redirect href="/" />;
  }
  ```

  with `Redirect` from `expo-router`. (An early return inside the component would break the hooks lint rule.)
- `apps/mobile/src/state/AppState.tsx`: `JUMP` returns `machine` unchanged when `__DEV__` is false.
- `apps/mobile/app/index.tsx`, in `sos()`: change the grid condition to `if (!onboarded || !__DEV__)`, with the comment `// shortcut: the voice path is a fake microphone, so only development builds use it; remove !__DEV__ in Part 4.`

**Accept:**

- Development bundle: gallery and dev panel work as before; SOS still opens Listening.
- Production-mode bundle (`npx expo start --no-dev --minify` from `apps/mobile`; stop the other Metro first): `open "/dev/gallery"` shows home, not the gallery. No "Dev" chip. SOS shows `grid`.
- Stop the production-mode Metro afterwards (find the PID listening on 8081, `taskkill /PID <pid> /T /F` in PowerShell).

**Notes:** Checked by running the app with `__DEV__` false: no Dev chip, SOS opens the pictures, the gallery goes home.

## [x] R4 Timer states and a stricter safety test (M4, M5, D13)

**Goal:** the reducer follows D13, and the safety test fails if any sending rule is loosened.

**Do:**

- `packages/shared/src/machine.ts`:
  - Add and export `export const inIncident = (state: IncidentState) => state === 'sending' || state === 'retrying' || state === 'active';` and use it inside the reducer in place of the local `inIncident`.
  - `NO_RESPONSE_TIMEOUT`: allowed when `m.noResponseOptIn` and the state is `listening`, `grid` or `confirming`. Result as today plus `awaitingPick: false`. Comment: `// D13`. In every other state it still returns `m`.
- `packages/shared/src/machine.test.ts`, inside the existing walk (`only Send, or the opt-in timeout, starts sending`):
  - `byTimeout` is true only when the event is the timeout, `optIn` is true **and** `m.state` is `listening`, `grid` or `confirming`.
  - Whenever that block runs (sending was just entered), also `expect(next.report?.user_confirmed).toBe(event.type === 'SEND')`.
  - If `inIncident(m.state)` and the event is `CANCEL`, `RESET`, `SOS_PRESSED`, `SEND` or `NO_RESPONSE_TIMEOUT`: `expect(next).toBe(m)`.
  - If the event is `SOS_PRESSED` and `m.state !== 'idle'`: `expect(next).toBe(m)`.
  - If the event is `RESET` and `m.state` is not `closed`, `falseAlarm` or `cancelled`: `expect(next).toBe(m)`.
- `docs/plan/01-ui.md`, task 1.12, the timer line: replace "At zero it dispatches `NO_RESPONSE_TIMEOUT` and the conversation records "Person not responding"" with "At zero it dispatches `REPLY` with the message "Person not responding" (D13); the incident stays active."
- `docs/plan/00-overview.md`, Open items: delete the line about the timeout not firing from the picture grid.

**Prove the test bites.** Make each change below to `machine.ts`, one at a time, run `pnpm --filter @awaz/shared test`, see a failure, and revert it. All five passed unnoticed before this task.

1. The timeout is allowed from any state when opted in.
2. The timeout sets `user_confirmed: true`.
3. `SEND` sets `user_confirmed: false`.
4. `CANCEL` is allowed in every state except `idle`.
5. `RESET` and `SOS_PRESSED` are allowed from any state.

**Accept:** tests pass; all five mutants fail; `machine.ts` is back to the intended code (`git diff` shows only the changes listed under **Do**).

**Notes:** All five mutants fail, plus a sixth (the timer sets confirmed).

## [x] R5 Home: SOS starts fresh, unbuilt buttons are disabled (m1, D15, D17)

**Do:**

- `apps/mobile/app/index.tsx`:
  - In `sos()`, dispatch `{ type: 'CANCEL' }` before `RESET`, with the comment `// An unsent report is dropped (D15). Ignored in every other state.`
  - Replace the local `inIncident` line with the `inIncident` selector from `@awaz/shared`.
  - "Practice" and "Settings": add `disabled`. Keep `notBuilt` as their `onPress`.
- `apps/mobile/src/ui/Banner.tsx`: the `action` type gains `disabled?: boolean`, passed to its `Button`. In `index.tsx` pass `disabled: true` for "Finish setup".

**Accept:**

- Dev panel: jump to `confirming`, press Back to reach home, press SOS: Listening opens with no chips and three empty markers. Same from `grid`.
- Jump to `sending`, Back: home shows "Return to incident" and no slab, as before.
- In `labels` or a dump, "Practice", "Settings" and "Finish setup" (toggle `onboarded` off to see it) have `enabled="false"`. Their text is still readable in light and dark.

**Notes:** The buttons are not disabled: 1.13 to 1.16 built their screens in the same branch.

## [x] R6 Listening: right phrase, fuller TalkBack (m2, m3)

**Do:**

- `packages/shared/src/strings/en.json`, `bn.json`, `hi.json`: delete `listening.markerUsed` and `listening.markerFree`. Add:

  | Key | en | bn | hi |
  |---|---|---|---|
  | `listening.markers` | `{used} of {total} phrases said` | `{total}টির মধ্যে {used}টি বাক্যাংশ বলা হয়েছে` | `{total} में से {used} वाक्यांश बोले गए` |
  | `listening.chipHeard` | `{phrase}, heard` | `{phrase}, শোনা গেছে` | `{phrase}, सुना गया` |
  | `listening.chipPicked` | `{phrase}, chosen by you` | `{phrase}, আপনি বেছেছেন` | `{phrase}, आपने चुना` |

- `apps/mobile/src/ui/Chip.tsx`: new optional prop `accessibilityLabel`; both branches use `accessibilityLabel ?? label`.
- `apps/mobile/src/screens/sos/Listening.tsx`:
  - `Markers`: the outer row becomes the one accessible element, labelled with `listening.markers`. The three inner views lose `accessible` and `accessibilityLabel`.
  - Chips: pass `accessibilityLabel` using `listening.chipHeard` when `by === 'voice'`, else `listening.chipPicked`.
  - The phrase shown after a result (line 52). Replace the "first candidate that is already chosen" rule with:

    ```ts
    const [picked, setPicked] = useState<{ among: Candidate[][]; id: Candidate['phraseId'] }>();
    const top = last?.[0];
    const heard =
      picked?.among === utterances ? picked.id : top && top.confidence >= PRESELECT_AT ? top.phraseId : undefined;
    ```

    and in `pick()`, when `phraseId` is not null, `setPicked({ among: utterances, id: phraseId })`. Import `PRESELECT_AT` from `@awaz/shared`.
  - The announcement effect: remove the `if (phase !== 'waiting')`, so "Listening" is announced when the screen opens and each time it starts listening again.

**Don't:** move the phase logic into `packages/shared`. It is a fair idea but not part of this fix.

**Accept:**

- All five scenarios still play as in task 1.8 (clear: two chips, then rest; unsure: pick each of the three in turn and see its own name in the headline; notHeard; conflict; unknownAfterThree reaches `confirming`).
- `labels` on Listening at rest in `clear` shows one marker node "2 of 3 phrases said" and chips "Chest pain, heard" and "I am alone, heard". After a pick in `unsure`: "Fire, chosen by you".
- The strings tests pass.

**Notes:** Labels read from the rendered tree. Not heard. the wrong-phrase case (m2) has no fixture that produces it, so it is fixed by reading, not by a run.

## [x] R7 Tests for placeholders and for numbers (m6, m7)

**Do:** `packages/shared/src/strings/strings.test.ts`:

- For every locale and key, the set of `{name}` placeholders equals the English one.
- For every locale, any value that contains `112` contains that locale's `home.simulatedNumber` value.
- `JSON.stringify` of `profile`, `messages` and `incidents` from the fixtures contains no `112` as a whole number (`/\b112\b/`) and no run of seven or more digits (`/\d{7,}/`).

**Accept:** tests pass. Each new test fails when you break it on purpose once (drop `{count}` from `bn.json`; change the Hindi number label to `112`; put a ten-digit number in `profile.ts`), then revert.

**Notes:** The label rule skips `welcome.*` and `web.*`, which name 112 in a sentence.

## [x] R8 Small clean-up (review section 5, m9)

**Do:**

- `packages/shared/src/fixtures/jump.ts`: export `play`. `machine.test.ts` imports it in place of its own copy.
- `packages/shared/src/index.ts`: change the first comment to `// Used by the web placeholder page until its first real task.`
- `apps/mobile/src/state/AppState.tsx`: remove `contacts` from the returned value, after `grep` confirms nothing reads it.
- `apps/mobile/app/dev/gallery.tsx`: add the three variants it lacks: a `Banner` with an action, a `Chip` without `onPress`, and a `neutral` `Button` at size `emergency`.

**Don't:** remove `expo-constants` or `expo-linking` (expo-router needs them), or `placeholder` (the web page uses it).

**Accept:** checks pass; the gallery shows the three additions.

**Notes:** `placeholder` was removed: the web pages no longer use it.

## [x] R9 Docs catch up (m5, m8, m9, m10, D18)

**Do:**

- `docs/plan/01-ui.md`:
  - "The standard four" becomes "the standard five": add light Hindi, named `-light-hi.png`. Change the words wherever later tasks say "standard four".
  - "Verifying on the emulator": add the rules from "Checking on the emulator" above (foreground check before taps, no swipes from the bottom edge, wait after opening a sheet, `dump` fails while the hill moves, tap by label in Hindi and Bengali).
  - Task 1.4 Notes: add "Change discards all phrases (D16). The timer may send from listening, grid and confirming (D13)."
- `docs/plan/00-overview.md`, Open items, add:
  - Portrait is locked; WCAG 1.3.4 advises against it. Decide in Part 8.
  - "Remove animations" is read once at app start. Part 8.
  - Home shows "Location: Ready" with no location code behind it. Part 3 or 4.
  - The machine calls "retrying" when every channel reported so far has failed; a real sender must report all channels as queued first. Part 3.
  - Not yet tested: a release build, the `awaz://` link, keyboard and switch access, a visible focus mark, predictive Back.
- `DESIGN.md` line 102: say the two-column rule applies to the picture grid when it is built (task 1.9).
- `docs/HANDOFF.md`: note that the base branch is `master` (there is no `main`).

**Accept:** no code changed in this commit.

**Notes:** Done with the look change (D19).

## [x] R10 (superseded) Control borders (m4, D14)

**Before any edit:** take "before" screenshots into `shots/review/`: home, Listening `unsure`, and the gallery's Tile and Chip sections, each in light and dark.

**Do:**

- `apps/mobile/src/ui/Button.tsx`: the `neutral` border colour becomes `colors.textMuted`. Width stays 1. Disabled buttons stay borderless.
- `apps/mobile/src/ui/Chip.tsx` and `apps/mobile/src/ui/Tile.tsx`: the unselected border colour becomes `colors.textMuted`. Width stays 2; selected stays `colors.text`.
- `docs/design/direction.md`, Colour: the `hairline` row's use becomes "Dividers, card and sheet edges". Add a bullet: "A control's border is `textMuted`, which passes 3:1 on every surface. A hairline never marks a control."
- `DESIGN.md`: update the Button, Tile and Chip lines to match.

Take the same six screenshots as "after".

**Check yourself first:** in the dev panel, a selected chip must still be easy to tell from an unselected one in both themes. If it is not, say so when you show the screenshots.

### Stop

Do not commit R10 yet. Show the owner the before and after pairs and wait. On yes, commit. On no, revert the three UI files, and change only `direction.md` as the owner says.

**Notes:** Superseded by D19: every control has a `border` edge at 3:1 or more, and a solid lower edge.

---

## After R10

Overwrite `docs/HANDOFF.md` as its first line asks, set the Part 1 status in `00-overview.md` back to "next is 1.9", and commit as `docs: handoff after review fixes`.

## Deliberately not in this plan

- Moving Listening's phase logic into `packages/shared` to unit-test it.
- Tests for the app package. There is no test runner in `apps/mobile` yet.
- The portrait lock, the animation setting read at start, and the focus mark: open items for Part 8.
- The third result on Listening is not announced; the confirm screen (1.10) speaks the whole message.
- What Back does on the picture grid: a 1.9 question for the owner.
