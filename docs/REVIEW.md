# Review of Part 1 so far (tasks 1.1 to 1.8, Checkpoint A)

Reviewed 2026-12-08 at `f289b5d` on `part-1-ui`, against `master` (`ab0994f`). Nothing in the repo was changed; this file is the only addition.

## Verdict

- **Yes, 1.9 can be built on this.** Nothing can call or text any number, the checks pass, and all five scenarios play through.
- **Fix M1, M2 and M3 first, and M1 without fail before 1.10.** M1 lets a double tap on "Done" land on "Send" once the confirm screen exists.
- **Two things need your decision, not code:** when the no-response timer may send (M5), and whether quiet control borders are acceptable (m4).

## What I ran

| Check | Result |
|---|---|
| `pnpm typecheck`, `pnpm test`, `pnpm lint` | All pass. 76 tests, all in `packages/shared`. The app has no tests. |
| The six searches in "Rules for all UI code" | All return nothing. |
| Whole-repo search for `tel:`, `sms:`, `112`, `+91`, `Linking`, `fetch`, `console.`, storage | Clean. Details under Safety. |
| Mutation test of `machine.test.ts` (12 mutants, in a copy outside the repo) | 6 caught, 6 survive. See M4. |
| App on `medium_phone`, Expo Go, development bundle | Home, listening in all five scenarios, Back key, back gesture, double taps, dark, Hindi, Bengali, font scale 2.0, "remove animations". |
| App with a production-mode bundle (`expo start --no-dev --minify`) | Dev panel hidden. `/dev/gallery` still opens. See M3. |
| Site on `localhost:3000` | Renders the shared placeholder line. No console errors. `/dispatch` and `/i/x` are 404, as expected before their tasks. |

My screenshots are in `C:\Users\blazi\AppData\Local\Temp\claude\s\361182205343\scratchpad\shots\`. That folder is temporary. The ones cited below are named.

---

## Findings

### Blocker

None.

### Major

**M1. The 600 ms tremor guard is per control, so a second tap lands on whatever replaced the control.** Confirmed for sheets; suspected for Send, which is not built yet.

- Where: `apps/mobile/src/ui/Touchable.tsx:32-39` (`lastPress` is a `useRef` inside each control). `apps/mobile/src/ui/Sheet.tsx:29-35` (the scrim has no guard at all).
- What goes wrong: the screen swaps under the finger and the second tap goes to a new control whose own timer starts at zero.
- Evidence: I tapped the "Dev" chip twice. With a gap of 0.35 s or less the second tap was dropped. With a gap of 0.5 s, inside the 600 ms window, the sheet opened and the second tap closed it through the scrim.
- Why it matters next:
  - 1.10: Listening's "Done" sits at y 1918 to 2086 px. The planned footer puts "Send" (96 high, above a 64 row and a 16 gap) at about 1823 to 2075 px. A double tap on "Done" would press "Send" on a message the user has not read.
  - 1.8 already moves to `confirming` by itself after the third phrase (`packages/shared/src/machine.ts:75`), so a tap aimed at "Done" or "Show pictures" at that moment has the same problem.
  - 1.11 and 1.12: the "This was a mistake" and "End this incident?" sheets open under the finger that opened them.
- Fix: make the timestamp one module-level variable in `Touchable.tsx` shared by every control, use the same check for the `Sheet` scrim, and stamp it when `app/sos/index.tsx` swaps screens. About five lines. Then assert in 1.10 that two taps 500 ms apart on "Done" dispatch no `SEND`.

**M2. A Hindi phrase chip silently loses its last word at font scale 2.0.** Confirmed.

- Where: `apps/mobile/src/ui/Text.tsx:34-37` (the 1 dp workaround from task 1.5) and `apps/mobile/src/ui/Chip.tsx:28-34`.
- What goes wrong: on Listening, the chip for "मैं अकेला / अकेली हूँ" shows "मैं अकेला / अकेली". The headline below it shows the full phrase. The chip's TalkBack label is still complete.
- When: Hindi, font scale 2.0. Fine in Hindi at 1.0, and in Bengali and English at 2.0.
- Evidence: `34-hi-x2-clear-rest.png`, cropped in `z1-hi-x2-chip.png`.
- Why it matters: `direction.md` says nothing that is part of the message may be cut. These chips are the "what I heard" strip. This is the same Android measuring fault that 1.5 found in Bengali, so the 1 dp padding does not cover it.
- Fix: try `textBreakStrategy="simple"` on the native `Text` in `Text.tsx` (one prop; untested). Then re-check Hindi and Bengali at 1.0, 1.3 and 2.0, and remove the padding if it is no longer needed. Hindi was never screenshotted before today, so add it to "the standard four".

**M3. Dev-only code is reachable, or is what runs, outside development.** Confirmed.

- `/dev/gallery` opens in a production-mode bundle. `apps/mobile/app/dev/gallery.tsx` has no `__DEV__` check, and `app.json` registers the `awaz` scheme. It shows a red "Send" button and a fake "Simulated 112, Delivered" row. Evidence: `71-prod-gallery.png`. Fix: first line of `Gallery`, `if (!__DEV__) return <Redirect href="/" />;`.
- The dev panel is correctly hidden (`DevPanel.tsx:92`). Evidence: `70-prod-home.png`. State jumps are only dispatched from it, although the `JUMP` action itself is in the production reducer (`apps/mobile/src/state/AppState.tsx:10-13`).
- Listening runs on dev mocks in every build: `Listening.tsx:4` imports `useMockLevel` from `src/dev`, and `Listening.tsx:72` reads the fake scenario. `AppState.tsx:27` always supplies the fictional profile. Today a production-mode bundle cannot reach this, because `onboarded` starts false there and SOS goes to the grid (I checked: SOS showed `grid`). It becomes reachable the day 1.13 lets someone finish setup: the app would "hear" chest pain from silence and build a report for Arun Mukherjee. Fix when 1.13 lands: in `app/index.tsx:25`, send to the grid when `!onboarded || !__DEV__` until Part 4 replaces the mock.
- `home.locationReady` is shown as "Ready" in every build (`app/index.tsx:57-63`), with no location code behind it.

**M4. The safety test proves less than its name says.** Confirmed by mutation.

- Where: `packages/shared/src/machine.test.ts:79-84`.
- What it does prove: `SEND` does nothing outside `confirming`. "Done" and a picture choice cannot start sending. The timeout does nothing without the opt-in flag. Mutants for all of these failed the test.
- What it does not prove. Each of these changes to the reducer left all 19 machine tests green:
  1. The opt-in timeout starts sending from any state, including `idle`. The test checks the flag but not the state it fired from.
  2. A timeout report is marked `user_confirmed: true`, or a real Send is marked `false`. Nothing asserts the flag.
  3. `CANCEL` cancels an incident that is already `sending` or `active`.
  4. `RESET` wipes a live incident.
  5. `SOS_PRESSED` restarts from any state.
- Why 4 and 5 matter: `apps/mobile/app/index.tsx:22-23` dispatches `RESET` then `SOS_PRESSED` on every SOS press and relies on both being ignored.
- Fix, inside the existing walk: require `m.state === 'listening'` for the timeout case; assert `next.report.user_confirmed === (event.type === 'SEND')` whenever sending starts; assert `CANCEL`, `RESET` and `SOS_PRESSED` return the same object in `sending`, `retrying` and `active`.

**M5. The opt-in no-response timer cannot send from most of the flow, and task 1.12 will dispatch it where it is ignored.** Confirmed in the reducer; needs your decision.

- Where: `packages/shared/src/machine.ts:112-115`.
- The reducer follows the PRD diagram exactly (listening only). PRD section 11.6 says "no interaction for N s after trigger". After the third phrase the app moves to `confirming` by itself, and from there, or from the grid, an opted-in user who stops responding gets nothing sent. That is the case the feature exists for.
- Task 1.12 says the active-incident timer "dispatches `NO_RESPONSE_TIMEOUT` and the conversation records 'Person not responding'". In `active` that event returns the state unchanged and records nothing.
- `00-overview.md` lists the grid half of this as an open item. The `confirming` half and the 1.12 conflict are not written anywhere.

### Minor

**m1. SOS on home shows a stale screen if an unsent report is still in the machine.** Confirmed. `apps/mobile/app/index.tsx:20-27`. With the machine in `grid` or `confirming`, Back from the placeholder returns home, and pressing SOS shows `grid` or `confirming` again, because `RESET` and `SOS_PRESSED` are both ignored there. Evidence: `10-after-double-sos.png`. Today only placeholder screens can get you there. Settle it with the 1.9 Back question: either home offers "Return to report" for those states, or Back there cancels.

**m2. The listening headline can name the wrong phrase.** Suspected; no fixture produces it. `Listening.tsx:52` takes the first candidate of the last phrase that is already chosen. If "Fire" was chosen earlier and the user now picks "Seizure" from candidates that include "Fire", the headline and the TalkBack announcement say "Fire". Fix: remember the picked id in `pick()` and show that.

**m3. TalkBack gaps on Listening.** From the code and the accessibility tree; not heard.
- The return to "Listening" after a result is never announced (`Listening.tsx:84-86` skips `waiting`), so a blind user does not know when to speak again.
- The third result is never announced, because the screen leaves first.
- A chip says only its phrase (`Chip.tsx:39-41`). "Heard" and "chosen by you" differ only by icon.
- The three markers are three separate stops of 32 × 8 dp (`Listening.tsx:21-36`). One element reading "1 of 3 said" would do.

**m4. Control borders are far below the 3:1 that `direction.md` asks for.** Confirmed by calculation. `raised` on `bg` is 1.08:1 light and 1.17:1 dark; with the hairline it reaches 1.23 to 1.55:1. This covers neutral buttons, chips and tiles (`Button.tsx:37`, `Chip.tsx:24-26`, `Tile.tsx:30-33`). The contrast test has no boundary pair except `sos`. Labels still identify the controls, so this is a departure from `direction.md`, not a WCAG failure. Task 1.2's Notes saw it; only `Field` was changed. Decide: use a `textMuted` border as `Field` does, or change the sentence in `direction.md`.

**m5. Blind coordinate taps can land on the launcher's Phone and Messages icons.** Confirmed as a mechanism; a process risk, not a code fault. A scripted swipe that starts on the bottom edge is the system "go home" gesture and puts the app behind the launcher (`13-try-recents.png`). The next taps hit the launcher, whose dock holds Phone, Messages and the Expo Go icon. The emulator has no real network, so nothing can be reached today. Before any script runs on a physical phone, check the foreground activity before each tap, and never start a swipe in the bottom 5% of the screen.

**m6. The "no real number" search does not cover where the numbers would live.** The rule searches `apps` only. Strings and fixtures are in `packages/shared`. Both are clean today. A unit test would hold it: every string value containing `112` must contain the locale's "Simulated" word, and no fixture phone may contain a dialable run of digits.

**m7. No test checks that translations keep their placeholders.** `strings.test.ts` compares keys only. A Bengali or Hindi string that drops `{count}` would ship. I compared them by hand and they match today.

**m8. "Retrying" can be reached on the first failure.** Suspected, for Part 3. `machine.ts:122` treats "every channel reported so far has failed" as "all failed". The fixtures queue all four channels first to avoid it (`fixtures/channels.ts:11`). A real sender must do the same or the machine needs the channel list.

**m9. Docs and code that disagree.**
- The base branch is `master`. There is no `main`, so `git diff main...part-1-ui` fails.
- `DESIGN.md:77` says all three languages hold at font scale 2.0. Hindi does not (M2).
- `packages/shared/src/index.ts:1` still says "Placeholder until tasks 1.2 to 1.4".
- `gallery.tsx:1`, `useMockLevel.ts:1` say "Dev only"; see M3.
- `DESIGN.md:102` describes the grid's two-column rule, which exists only in the gallery so far.

**m10. Owner decisions the plan made that accessibility review would question.**
- Portrait is locked (`app.json`, task 1.1). WCAG 1.3.4 asks not to lock orientation; a phone on a wheelchair mount is often landscape.
- "Remove animations" is read once at app start (task 1.6 Notes). Changing it needs an app restart.

---

## 1. Safety

- **Real numbers:** none anywhere. No `tel:`, `sms:`, `Linking`, dialer or SMS API in code, config or fixtures. The only contact is `+91XXXXXXXXXX` (`fixtures/profile.ts:17`). URLs use `evb.example`. `app.json` asks for no permissions.
- **"Simulated 112":** the number appears on home in all three languages and twice in the gallery, always with the label. Fine.
- **Personal data:** one `console.warn`, for a missing string key (`strings/t.ts:13`). No network calls, storage or analytics in project code.
- **SEND only from confirming:** true in the reducer, and nothing in the app dispatches `SEND` except the dev jump. The test proves this part. See M4 for what it does not prove.
- **Dev-only things in production:** dev panel hidden. Gallery not. Mock recognition gated only by accident. See M3.

## 2. Correctness

**State machine against the PRD diagram and the corrections.** Matches, with these differences, all visible in code:

| Difference | Where recorded |
|---|---|
| Cancel is also allowed from listening and the grid | Plan footers |
| Sending becomes active on "Continue" or a question, not by itself | 1.4 Notes |
| False alarm from sending and retrying as well as active, no countdown | Correction for FR-37 |
| Change clears both the phrases heard and the phrases chosen | Code comment and a test only |
| Timeout from listening only | 1.4 Notes; see M5 |

**Listening.tsx**

| Case | Result |
|---|---|
| Timers | One timer per beat, cleared on every change. No leak found. |
| Remount (grid and back, Change) | Resumes at the next phrase. Fine by reading. |
| Jumping states | Works. See "Seen once" for the dropped tap. |
| Changing scenario mid-way | The timer restarts and plays the new scenario from the current position. If that scenario is shorter, the screen stays on "Listening" with nothing more to hear. Dev-only effect; "Show pictures" and "Cancel" still work. |
| Changing language mid-way | Screen and announcement switch at once. Fine. |
| Duplicate phrase | Not added twice (`machine.ts:54-55`). Headline can be wrong, m2. |
| Quick double taps | Same button: second ignored. Two candidates at once: one chosen. "Done" twice: one transition. Across a screen swap: M1. |
| System Back | Key and edge gesture both cancel. Confirmed. |
| Two `/sos` screens stacked | Would run two fake microphones. Only a second deep link to `/sos` can do it. Dev-only. |

All five scenarios play through. `notHeard` ends on "Listening" after "Say it again", because the fake microphone has nothing left; not a dead end.

## 3. Plan compliance

M = met, N = not met, ? = not checkable by me.

**1.1 Workspace scaffold**

| Line | |
|---|---|
| Base commit, branch `part-1-ui` | M |
| Root scripts, workspace file, `.gitignore` entries | M |
| Mobile: expo-router, strict TS, no demo files, name, package, portrait, automatic theme | M |
| Web: App Router, TS, Tailwind, ESLint, demo removed | M |
| Shared: name, `main`, vitest, placeholder, used by both, `transpilePackages` | M |
| Expo Go tried first | M |
| `PRODUCT.md` from impeccable `init` | M (file exists; I cannot tell how it was made) |
| Accept: both render the shared line | M, re-run today |
| Accept: typecheck and test pass | M |
| Accept: environment log and commands recorded | M |

**1.2 Tokens and the contrast test**

| Line | |
|---|---|
| Token names, space, radius, size, type, motion | M, values equal `direction.md` |
| `contrast.ts`, `cssVars.ts` | M |
| Test pairs as listed | M |
| Don't weaken a threshold | M |
| Accept: tests pass, changed values in `direction.md` | M |

**1.3 Strings**

| Line | |
|---|---|
| Registry with native name, font key, line-height scale | M |
| Flat keys; phrases and replies verbatim from the PRD | M for the 25 phrases in all three languages |
| `t()` with interpolation, fallback, dev warning, typed keys | M |
| Four test rules | M |
| Don't add an i18n library; shortcut comment | M |
| Accept | M |

**1.4 Fixtures and machine**

| Line | |
|---|---|
| Types | M |
| Profile with placeholder number | M |
| 25 phrases, 12 grid items | M. Icon names typed as `string`; I checked all 12 exist in the glyph map |
| Five scenarios with the stated confidences | M |
| Messages in three languages, `+/-`, the "sent by" line | M. The "sent by" line is tested in English only |
| Four delivery presets, four incidents | M |
| Reducer: states, events, at most three phrases, illegal event returns the same object | M, plus `PICK` and `DONE` |
| Tests listed | M, but the safety property is partial (M4) |
| Accept | M |

**1.5 Theme, fonts, primitives**

| Line | |
|---|---|
| Installs and four font packages | M |
| Theme and locale providers | M |
| Fonts loaded before splash hides | M, and a font error does not block start |
| Twelve primitives as specified | M |
| Gallery shows every primitive in every variant | N: the `slab` size, a banner with an action and the label-only chip, all added later, are not in it |
| Don't: no library, no dark shadow, no colour `style` hatch | M |
| Accept: standard four of the gallery | ? old files exist; I re-shot only the top |
| Accept: nothing clipped at 2.0 | N for Hindi (M2) |
| Accept: TalkBack label and role | M by the tree; ? by ear |
| Accept: rule searches | M |

**1.6 Voice hill**

| Line | |
|---|---|
| Props, seven lines, 48 points, stroke, opacity range | M |
| Displacement formula | M |
| Disc size, position, hidden third, colours, 300 ms fade | M |
| Window size, position, fills | M |
| Settles in 400 ms | M |
| "Remove animations": flat lines and an 8-high bar | M, confirmed: between two frames only the bar changed (`m10-rm.png`) |
| Mock level; hill in the gallery | M |
| Don't: no gradients or extra objects; not on the JS thread | M |
| Accept: eight screenshots | ? old files exist |
| Accept: smooth while pressing | N, and the Notes say so: 30 to 40 ms a frame |
| Accept: bar shown, nothing moves | M |

**Checkpoint A**

| Line | |
|---|---|
| Stop, show, wait | ? recorded as approved; I cannot verify the conversation |
| `DESIGN.md` generated after approval | M |

**1.7 App shell, home, dev panel**

| Line | |
|---|---|
| App state over the shared machine, starts onboarded in development, no storage | M |
| Dev panel contents, shown only in development | M, confirmed hidden in a production-mode bundle |
| Home: name, three status rows, slab, two buttons | M |
| Not onboarded: slab leads to the grid, banner with "Finish setup" | M, confirmed |
| Incident running: "Return to incident" under a banner | M by code; not re-shot |
| SOS: haptic, event, opens `/sos` | M; haptic ? |
| Accept: six screenshots | ? old files exist; I re-shot four |
| Accept: slab at least 96 at 2.0, all reachable | M |
| Accept: TalkBack "SOS, tap then speak, button" | M by the tree (`Button`, "SOS, Tap, then speak") |

**1.8 Listening**

| Line | |
|---|---|
| Hill in the upper part, listening, window lit | M |
| Headline: "Listening", then the phrase | M |
| Three markers with text alternatives | M |
| One result per two seconds | M |
| 0.75 and above: settles, chip with tick, added | M |
| 0.40 to 0.75: three 96-high buttons, question, "None of these" | M |
| Under 0.40: "I didn't catch that" with two actions | M, with the second action in the footer |
| Footer: Done, Show pictures, Cancel | M |
| Moves on after the third phrase | M |
| System Back equals Cancel | M, confirmed |
| Announce each result | N in part: m3 |
| Accept: sixteen screenshots | ? old files exist; mine cover all four states in English, Hindi and dark, and 2.0 in three languages |
| Accept: five scenarios, no dead end | M, confirmed |

**Departures, and whether each needed your approval under `CLAUDE.md`**

| # | Departure | Recorded | Needed approval? |
|---|---|---|---|
| 1 | Removed the Expo template's `AGENTS.md` and `.claude` folder | 1.1 Notes | No. Template clean-up. |
| 2 | Three colour values moved one step | 1.2 Notes, `direction.md` | No. The task allows it. |
| 3 | Hairline borders left below 3:1 except on `Field` | 1.2 and 1.5 Notes | **Yes.** It departs from `direction.md`. See m4. |
| 4 | Events `PICK` and `DONE`; "active" only on Continue or a question | 1.4 Notes | **Yes**, as a departure from the plan's event list and the PRD diagram. Not in the Decisions table. |
| 5 | Change throws away the chosen phrases | Code comment only | **Yes.** A product decision the plan does not cover. |
| 6 | Timeout from listening only | 1.4 Notes, open items | Follows the diagram. Needs a decision before 1.12 (M5). |
| 7 | Nearest icons for four grid items | 1.4 Notes | No. The task allows it. |
| 8 | Extra packages (`expo-splash-screen`, `react-native-worklets`), `action.close`, the 1 dp text padding | 1.5 Notes | No. |
| 9 | "Remove animations" read at app start only | 1.6 Notes | No, but see m10. |
| 10 | Painted pictures in place of the line hill on calm screens | D11 | Approved and recorded. |
| 11 | `Button` slab and hint, `Banner` action, label-only `Chip` added by later tasks | 1.7 and 1.8 Notes | No. Small, and noted. |
| 12 | Listening layout: shared row for two footer buttons, footer as the second not-heard action, short hill beside candidates | 1.8 Notes | Design choices the plan does not cover. Confirm them at Checkpoint B. |
| 13 | Practice, Settings and Finish setup are live buttons that do nothing | 1.7 Notes | No, but TalkBack announces three working buttons. Disable them until their tasks. |
| 14 | `JUMP` in the production reducer; Listening imports from `src/dev` | Not recorded | No approval needed; see M3. |

One task, one commit, on the branch, nothing pushed: true. There is no remote.

## 4. Design and accessibility

Fine, briefly: red appears only on the SOS slab (and the gallery's Send). Targets are 48 dp or more; buttons 64, candidates 96; gaps 12 dp, measured from the tree. Dark theme is a proper scheme and survives a system theme switch without losing state. Bengali and English hold at 2.0. Hindi holds at 1.0. No gradients, emoji, uppercase labels or exclamation marks. One icon set.

Problems: M2 (Hindi at 2.0), m3 (TalkBack), m4 (borders), m10 (orientation, animation setting).

Unslop checklist: one item fails. Listening has an empty band of about a quarter of the screen between the markers and the footer while waiting (`m1-clear.png`). It is where the candidates appear, so it may be acceptable; look at it at Checkpoint B.

Smaller notes, no action needed now: icons do not grow with the font scale, so at 2.0 the status icons look small beside the text. "Simulated 112" is set in the text face, while `direction.md` puts phone numbers in the mono face.

## 5. Tests and code quality

**Risky logic with no test**

- The six surviving mutants in M4.
- Everything in the app. The phase logic in `Listening.tsx:55-61`, the SOS sequence in `app/index.tsx:20-27` and the tremor guard have no test, and `pnpm test` runs nothing for `apps/mobile`. The phase logic is a pure function of machine state; moving it into `packages/shared` would make it testable with the existing setup.
- m6 and m7.

**Duplicated**

- `play()` and the scenario-to-events mapping exist in both `fixtures/jump.ts:7-8,13` and `machine.test.ts:12-15`.
- "In an incident" is defined in `machine.ts:62` and again in `app/index.tsx:17`. Export one selector.
- The wrapping row with a 12 gap is written in `DevPanel.tsx:19`, `gallery.tsx:16-18` and `Listening.tsx:99`.
- Theme and language chips are in both the gallery and the dev panel.

**Can be deleted**

- `placeholder` and `index.test.ts`, once the web page shows something real.
- `contacts` in `AppState.tsx:27`; it is `profile.contacts` again.
- `expo-constants` and `expo-linking` have no imports in project code. Check whether expo-router needs them installed before removing.

**Docs against code:** see m9.

---

## Claims from earlier sessions

| Claim | Where | Verdict |
|---|---|---|
| Type check, lint and 76 tests pass | HANDOFF | True. |
| Dev jumps cannot make an impossible state | HANDOFF, 1.7 Notes | True. |
| All five scenarios play without a dead end | 1.8 Accept | True. |
| System Back equals Cancel | 1.8 | True, key and gesture. |
| With animations removed, the bar shows and nothing moves | 1.6 | True. |
| Nothing is clipped at font scale 2.0 | 1.5 Accept, `DESIGN.md:77` | **False for Hindi** (M2). |
| The 1 dp padding stops Android dropping the last word | 1.5 Notes | **False in general.** It does not cover Devanagari at 2.0. |
| "The tremor guard was checked with two quick taps" | 1.5 Notes | True for one control. It does not hold across a screen or sheet change (M1). |
| The safety property is tested | 1.4 | **Partly.** See M4. |
| Gallery, mock level and scenarios are "dev only" | File headers | **False.** See M3. |
| The animation is smooth | 1.6 Accept | Unproven, as its own Notes say. |
| TalkBack announces labels, roles and results | 1.5, 1.7, 1.8 | Labels and roles true in the tree. Nothing was heard. Announcements have gaps (m3). |
| "Someone was probably using the emulator" | HANDOFF | **Unproven.** See below. |

## The two things "seen once, not explained"

**1.7: one jump to `active` did nothing.** Reproduced and explained. A tap sent within about 0.25 s of opening the dev sheet is dropped: the sheet stays open and the state does not change. At 0.5 s and 1.0 s it worked every time. So the script tapped before the sheet could take input. It is a timing effect of the test, not a fault in the jump. Wait about a second after opening a sheet.

**1.8: steps ended on the home screen or restarted the app.** Partly explained.

- Android's own record shows Expo Go was killed at 17:56:19 with reason "remove task" while it was in the background. That is between the 17:55:23 and 18:03:17 screenshots of task 1.8.
- "Reopened from the Expo Go icon" is not evidence of a person. Every `am start` link the scripts send goes through `host.exp.exponent/.LauncherActivity`, which is the icon's activity.
- "Ended on the home screen" has a scripted cause I reproduced: a swipe that starts on the bottom edge is the system "go home" gesture. The app goes behind the launcher and later taps land on the launcher. Pressing Back on the app's home screen also puts it behind the launcher, with its state kept.
- What I could not reproduce is the task removal itself. I could not make a scripted swipe open Recents. So a person, or a tap that landed on the launcher, remains possible for that one step.

Two more things for whoever scripts this next. `uiautomator dump` cannot finish while the hill is moving, so tap-by-label fails on the "Listening" state; use fixed positions there. In Hindi and Bengali the dev panel's chips sit lower, because line heights grow, so fixed positions from English miss.

## What I could not check, and why

- **TalkBack by ear, haptics, anything on a physical phone, frame rate on a release build.** Emulator only.
- **A real release build.** I used a production-mode JavaScript bundle inside Expo Go. The `awaz://` link, the installed app's permissions and its manifest were not tested.
- **Predictive Back.** Expo Go's manifest turns it off.
- **Keyboard and switch access, and a visible focus mark.** Not tested. `Touchable.tsx` has no focused style, though `direction.md` names `info` as the focus ring, so I expect none is drawn.
- **Whether the Bengali and Hindi wording is right.** I can check clipping, not language.
- **The full old screenshot sets for 1.5 and 1.6, and home with an incident running.** I re-shot the gallery top, home and listening only.
- **Whether you approved Checkpoint A and D11.** Recorded in the docs; I cannot see the conversation.
- **One thing of my own, seen once:** in the production-mode bundle, a screenshot showed home one second after the accessibility tree showed `/sos` with `grid`. On a second try it stayed on `/sos`. Not explained.
