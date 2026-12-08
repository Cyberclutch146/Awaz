# Awaz — implementation plan: overview

Written 2026-12-08 from `Emergency_Voice_Bridge_PRD.md` and an interview with the owner. Where this file and the PRD disagree, this file wins.

## Decisions

| # | Decision | Date |
|---|---|---|
| D1 | The product is called **Awaz** on screen. "Emergency Voice Bridge" is the descriptor. | 2026-12-08 |
| D2 | This is a long build, mostly solo with Claude writing the code. There is no 36-hour limit. Work is ordered by dependency, not by the PRD's Gantt chart (PRD section 17 is ignored for scheduling). | 2026-12-08 |
| D3 | Part 1 is the UI for all three surfaces: Android app, caregiver page, dispatcher console. | 2026-12-08 |
| D4 | Part 1 uses the real design system on mock data. Every screen and state is navigable. A dev-only panel fakes recognition and delivery. No ML, microphone capture, SMS, calls, storage or backend. | 2026-12-08 |
| D5 | The UI must be good and not generic. The stack is chosen to allow that: custom primitives on tokens, no component library, no NativeWind, no shadcn defaults. | 2026-12-08 |
| D6 | Design direction as in `docs/design/direction.md`, including a restrained surreal motif (the voice hill). | 2026-12-08 |
| D7 | Languages: English, Bengali and Hindi from the start. More will follow, so adding a language must be one strings file plus one registry entry. | 2026-12-08 |
| D8 | The PRD is followed in its corrected form (see "PRD corrections" below). | 2026-12-08 |
| D9 | Part 1 is planned task by task. Later parts are milestone-level and each gets its own interview before it is detailed. | 2026-12-08 |
| D10 | Claude interviews the owner before each part and before any non-trivial or off-plan change. Trivial fixes and tasks already specified in a plan proceed without one. | 2026-12-08 |
| D11 | The surreal motif is a painted, Magritte-like picture (hill, lone window, disc) on the welcome screen, recording intro, practice intro, empty states and web not-found pages. The listening and recording screens keep the line version, as the microphone meter. Claude makes the pictures and chooses: painted in code by `scripts/paint-scene.py`, because Spline and Canva could not be reached; the owner approved the result. Replaces the "no generated images" rule for those places. Made at Checkpoint A. | 2026-12-08 |
| D12 | The owner weighed shipping a PWA first and kept the native Android app. The plan is unchanged. | 2026-12-08 |
| D13 | The opt-in no-response timer may send from listening, the picture grid and the confirm screen. The report is always marked `user_confirmed: false` and carries the phrases already chosen, or the generic "needs help" report if there are none. During an active incident the timer only adds a "Person not responding" message to the conversation. It stays off by default. Extends the PRD diagram, which shows listening only. | 2026-12-08 |
| D14 | Neutral buttons, chips and tiles get a `textMuted` border, as `Field` has. Hairlines are for dividers and card edges only. The owner looks at before-and-after screenshots before it is committed. | 2026-12-08 |
| D15 | SOS on home always starts a fresh listening session. A report that was started and not sent is cancelled first. There is no "Return to report". What Back does on the picture grid is still open (task 1.9). | 2026-12-08 |
| D16 | "Change" on the confirm screen discards every phrase heard and chosen and starts speaking from zero. | 2026-12-08 |
| D17 | Buttons whose screens are not built yet (Practice, Settings, Finish setup) are disabled. In any build that is not a development build, SOS goes to the picture grid until Part 4 replaces the fake microphone. | 2026-12-08 |
| D18 | "The standard four" screenshots become five: Hindi in the light theme is added. | 2026-12-08 |

Add a row here whenever an interview settles something new.
## PRD corrections (D8)

| PRD location | As written | Corrected |
|---|---|---|
| Appendix B SMS template, FR-43 | Uses `±`; budget is "300 characters" | Use `+/-`. `±` is outside GSM-7 and forces the whole SMS to UCS-2. Budget in SMS segments. Send with `sendMultipartTextMessage`. |
| Appendix A, `at_home` | Sets `location.source=home_address` | GPS coordinates are always sent when a fix exists. `at_home` only adds the home address as a hint. |
| Appendix A, reply phrases | yes / no / repeat / fast / ok are in the same recognition set as emergency phrases | The active phrase set depends on state: emergency phrases while listening, reply phrases during an active incident. |
| FR-51 | Caregiver push (FCM) is P0 | Dropped. There is no caregiver app to receive it. Caregivers get the relay call and an SMS. |
| Section 11.3 | DTW against every enrolled take | Shortlist the top 5 phrases by prototype similarity, then DTW only those. |
| FR-21, FR-55 | Home-screen widget and persistent WorkManager queue are P0 | Both are P1. |
| FR-37 | Cancel within 10 s recalls queued messages | It only ever sends a "false alarm" follow-up, and has no countdown. |
| Section 11.10 E1 | 5 enrolment takes on UA-Speech | Evaluate on TORGO, or 2 enrolment / 1 test take. To be settled in the Part 4 interview. |
| Sections 9 and 13.1 | Medical card "on device"; incident page gated by link only; `/dispatch` has no auth | Unresolved. Must be settled in the Part 5 interview before any real data leaves the device. |
| Section 14 | Next.js 15, Python 3.11 | Use the current stable versions at install time. |

## Parts

| Part | File | What it delivers | Depth | Status |
|---|---|---|---|---|
| 1 | `01-ui.md` | UI skeleton: Android app, caregiver page, dispatcher console, on mock data | Task by task | In progress: 1.1 to 1.8 and Checkpoint A done. Next is `01a-review-fixes.md` (R1 to R10), then 1.9 |
| 2 | `02-report-schema.md` | Report schema, slot filler, message templates in three languages | Milestones | Needs interview |
| 3 | `03-native-sms-call.md` | Kotlin module: SMS from the SIM, call, speaker; delivery with retry | Milestones | Needs interview |
| 4 | `04-enrolment-tier1.md` | Real recording, quality checks, Tier 1 recogniser (server first, then on device) | Milestones | Needs interview |
| 5 | `05-backend-incidents.md` | FastAPI, Firebase, live incidents wired to app and web | Milestones | Needs interview |
| 6 | `06-relay.md` | Automated caregiver call with press-1 acknowledgement | Milestones | Needs interview |
| 7 | `07-tier2.md` | Whisper LoRA experiment and the before/after chart | Milestones | Needs interview |
| 8 | `08-accessibility-rehearsal.md` | Full accessibility audit, ten rehearsals, demo safety | Milestones | Needs interview |

## Repository layout

Created in Part 1. Later parts add `services/api`, `ml`, and `apps/mobile/modules/awaz-native`.

```text
Awaz/
├── CLAUDE.md
├── Emergency_Voice_Bridge_PRD.md
├── docs/
│   ├── design/direction.md
│   └── plan/
├── apps/
│   ├── mobile/            # Expo, expo-router, TypeScript
│   └── web/               # Next.js: /i/[token] and /dispatch
├── packages/
│   └── shared/            # tokens, strings, fixtures, incident state machine
└── shots/                 # screenshots for review (gitignored)
```

## Machine facts (checked 2026-12-08)

- Windows 11, PowerShell. Node 22.18, pnpm 10.33, JDK 21, Python 3.13, uv 0.11.
- Android SDK at `%ANDROID_HOME%` with platforms 30 to 36.1 and one emulator, `medium_phone` (API 36).
- `adb` is **not** on PATH. Call it as `& "$env:ANDROID_HOME\platform-tools\adb.exe"`.
- Registry versions on that date: expo 58.1.1, next 16.5.1, react-native-reanimated 4.8.1. Install `latest` and record what you got; do not pin to these.
- Not yet known: whether Expo Go on the emulator supports SDK 58, and whether the owner has a physical Android phone. Task 1.1 settles the first.

## Environment log

Task 1.1, 2026-12-08.

- Mobile: expo 58.1.1, expo-router 58.0.34, react-native 0.88.1, react 19.3.0, TypeScript 6.0.3, ESLint 9.39.5.
- Web: next 16.5.1, react 19.3.1, tailwindcss 4.3.3, TypeScript 5.9.3, ESLint 10.16.0 (pnpm warns that eslint-config-next's plugins expect 9; lint runs).
- Shared: vitest 5.1.2, TypeScript 7.0.2.
- Metro resolves `@awaz/shared` with pnpm's default linker; no `.npmrc` needed. `expo-doctor` passed 20/20.
- **Expo Go** is in use: it supports SDK 58 and runs on `medium_phone` (API 36). The emulator needed SVM Mode enabled in the BIOS.

## Open items (as of 2026-12-08)

Not fixed, because no task covered them. Take each up with the task or part it names.

- Nothing has run on a physical phone. The listening hill drew at 30 to 40 ms a frame in Expo Go on the emulator; measure on a release build (Part 8, sooner if a phone is available).
- TalkBack has been checked only through the accessibility tree, never by ear (task 1.5 onwards).
- The plan does not say what system Back does on the picture grid, whether heard phrases show as selected there (task 1.9), or which message to show for grid choices (task 1.10). See `docs/HANDOFF.md`.
- Bengali and Hindi strings need a native speaker. Some Hindi lines from the PRD show both genders with a slash.
- The root `android/` entry in `.gitignore` will also hide `apps/mobile/modules/awaz-native/android` (Part 3).
- No app icon yet.
- The picture-grid icons for "I fell" and "accident" are weak (task 1.9).
- The no-response timeout does not fire from the picture grid (state machine; check against PRD before Stage B ends).
