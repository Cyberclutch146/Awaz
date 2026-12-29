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
| D19 | The look is replaced. The owner asked, out loud, for several styles to be researched and critiqued, because the app "does not look good", and for something very user friendly and made for a phone. Chosen: the emergency sign in the colours of the painted hill. Ruled out: a full public-safety sign system (if every category has its own colour field, SOS stops standing out), Material 3 Expressive (looks like the phone's own settings), and a warm, tactile style throughout (reads as a children's app). Replaces D14. Details in `direction.md`. | 2026-12-28 |
| D20 | The rest of Part 1 was built in one go on branch `finish-screens`, without stopping at Checkpoints B and C, at the owner's request to finish the screens first. Those checkpoints and D are still owed to the owner. | 2026-12-28 |
| D21 | On a call the owner asked for as much of the app as possible to be built without stopping to ask: screens, backend, speech recognition. So Parts 2 to 6 are built without an interview, and each choice that would have been asked is a row here. Still not allowed: pushing, spending, accounts, keys, real numbers. | 2026-12-28 |
| D22 | **The SMS to the emergency number is in English only.** Every control room reads it, and Bengali or Hindi costs three times as many parts. Contacts get theirs in their own language. Names and addresses typed in Bengali or Hindi are spelled in Latin letters in the English one. | 2026-12-28 |
| D23 | **SMS budget: 3 parts in GSM-7, 5 in other scripts.** Details are given up in a fixed order until it fits. What happened, who, where and the link always stay (`render.ts`). | 2026-12-28 |
| D24 | **One JSON Schema** (`packages/shared/schema/report.v1.json`) is the source for the report. The TypeScript type is generated from it and the server checks against the same file. Added to the PRD's version: tier 3 (chosen by hand), `at_home`, `medical.shared`, `medical.notes`. The doctor's name and all phone numbers stay on the phone. | 2026-12-28 |
| D25 | **"I am outside" takes the home address out of the message**, so nobody is sent to an empty house. Coordinates always stay. | 2026-12-28 |
| D26 | Phrases never set more than they say. "Chest pain" leaves `who` unknown; "I fell" sets it to the person. With two emergencies the order is fire, medical, crime, accident, and both stay in the text. | 2026-12-28 |
| D27 | **The recogniser compares, it does not transcribe**, and is plain TypeScript on the phone: no model, no server, no download, works in Expo Go. This answers Part 4's questions about a server and about audio leaving the phone: none does. On ordinary voices it matched a small neural model. It is untested on dysarthric speech. See `docs/speech.md`. | 2026-12-28 |
| D28 | **Recordings are not kept as sound**, only as loudness in 26 bands. They stay in the app's private database, with Android backup switched off, and "Delete everything" erases them. | 2026-12-28 |
| D29 | The app asks "Which one did you say?" from 0.15 up, not 0.40, because the right phrase was nearly always among the three. Phrases the person confirms by sending are learned as new takes. | 2026-12-28 |
| D30 | Three good takes are enough to use a phrase; five is still the goal. A phrase that its own takes cannot tell apart from others is marked "Record again". | 2026-12-28 |
| D31 | With no microphone, or no yes to it, SOS opens the pictures by itself. An incident survives the app being closed. | 2026-12-28 |
| D32 | **No build can reach the real 112.** Only full mobile numbers are ever contacted, so 112, 100, 108 and every other short number are refused in three places (app, Android module, server). A test build also contacts only the numbers on its list. Going live with 112 needs an agreement with its operator and a change to that code on purpose. | 2026-12-28 |
| D33 | Whoever is not on the test list is **pretended**, and the screen says "Test only. Nothing was sent." The same goes for calls by the simulated phone company. Only a real message or an answered call counts as "Help requested"; a live page or a dialled call does not. | 2026-12-28 |
| D34 | **Order of delivery:** all SMS and the live page at once, trying again after 5, 10, 20, 40 and then every 60 seconds until it works or the incident ends. "Also call on speaker" starts after the first SMS or its first failure, because the call covers the screen. | 2026-12-28 |
| D35 | In Expo Go and on iPhones an app cannot send SMS by itself, so "Send it yourself" opens the phone's messages with the text ready. Android does not say whether it went, so the app asks. | 2026-12-28 |
| D36 | **The person's answers go to the live page while it works, and by SMS when it does not.** The end, a new position and "not responding" go by SMS to everyone who got the first message. | 2026-12-28 |
| D37 | **Position:** what the phone already knows at once, then better for 30 seconds, or as long as it takes to get a first one. Looked for again when older than 90 seconds. Helpers hear of a change of 50 m. | 2026-12-28 |
| D38 | **The link is enough to see one incident** (128 random bits, gone 24 hours after the end). Health details are on it only with the person's yes. A phone code for caregivers would cost the minutes that matter. The dispatcher's console needs a key. FastAPI with SQLite and waiting requests, not Firebase: no account needed, and it runs on one computer at a demo. | 2026-12-28 |
| D39 | **Relay calls:** one caregiver after another, two rounds, 1 means "I am going", anything else repeats. Twilio is written and tested against a stand-in; there is no account. Only listed numbers are called. | 2026-12-28 |
| D40 | The timer of D13 starts with SOS when it is switched on, and the screen counts down "Asking for help in 20 s" with "Not yet". What was sent that way is not learned from. | 2026-12-28 |
| D41 | **The owner said yes to all 15 ranked improvements** ("Yes to all, implement all, calls should be automated"). D42 to D50 say how; where a choice was left open the recommended one was taken and can be changed back. | 2026-12-28 |
| D42 | **Three honest steps, never one "delivered":** the message left this phone, the message arrived on their phone (Android's delivery report), and a person answered. The words "Delivered" and "Help requested" are gone. Replaces the wording of D33. | 2026-12-28 |
| D43 | **Calling 112:** Android lets no ordinary app place a call to an emergency number, only open the dialer with it filled in; the person or a helper presses once. Replaces the call that placed itself in D34. Any build that is not a production release opens the simulated number. `mayContact`, the Kotlin guard and the server keep refusing emergency numbers, now also the ten-digit ones. | 2026-12-28 |
| D44 | **Calls to contacts are automatic.** The server relay rings them when it can (D39). Without internet or without a phone company account, the phone itself rings them one after another from its SIM, after the SMS, with a countdown and "Stop calling" before each. The phone cannot tell who answered, so the app asks. On by default. Never both: the phone takes the calls out of the packet before it starts. | 2026-12-28 |
| D45 | **Text numbers by state** live in one table with source, date and `confirmed`, `reported` or `unknown`. Only `confirmed` may be opened, only in a production build, and only by hand in the phone's own messages. For West Bengal none is confirmed, so the app says so and points to the call. | 2026-12-28 |
| D46 | **The first lines of every message** say what service is needed, what happened and where, then that the person has a speech disability and to text back. | 2026-12-28 |
| D47 | **Emergency targets are at least 116 dp** (picture tiles, answers, Send, SOS, the three candidates). Two columns of pictures below 412 dp of width. Replaces 96, 88 and 104 in `direction.md`. | 2026-12-28 |
| D48 | **After two tries with nothing understood the pictures open by themselves.** The three candidates show their pictures, and a chosen picture is spoken. | 2026-12-28 |
| D49 | **Quiet:** nothing is spoken by itself when "I am in danger" or "Thief" is chosen, or when Quiet is on in settings. A button that says it speaks still does. The pause that ends a phrase is 2 seconds, and can be 1.1 or 3. | 2026-12-28 |
| D50 | **A readiness screen, a home screen widget and a Quick Settings tile.** The widget and the tile only open listening; nothing is sent by them. Their link carries a key made on the phone, so no web page can start an SOS. | 2026-12-28 |
| D51 | **The backend is built out without an interview**, at the owner's spoken request ("build out the backend as much as you can"). D52 to D58 are the choices that would have been asked; each can be changed back. Nothing is hosted or paid for. | 2026-12-28 |
| D52 | **Everything personal is sealed on the server's disk** (AES-GCM, key in the environment and never beside the data in production). Links and call tokens are stored only as keyed hashes, so a stolen database opens no page. | 2026-12-28 |
| D53 | **The server says when the phone goes quiet and when a question reached it.** The phone proves both by asking for news with its key. After 75 seconds without a word the pages say "Their phone has been out of touch since ...", which may only mean a call or no signal. | 2026-12-28 |
| D54 | **Backup SMS from the server** when the phone has not confirmed its own to a contact within 45 seconds, or says it failed. Same people, same allowed numbers and caps as the calls, never an emergency number. It leaves out the medical card. Whoever got one also gets the end from the server. | 2026-12-28 |
| D55 | **Dispatchers sign in by name and password.** The shared key works only outside production. What they do is recorded for 90 days without any of the report's words. "I have this" is shown to the person as "The dispatcher has your message". | 2026-12-28 |
| D56 | **Limits follow the incident, not the address,** because Indian mobile networks put many people behind one. A number is rung or texted at most 6 times an hour each, and the server makes at most 200 calls and 200 texts a day. | 2026-12-28 |
| D57 | **"Delete everything" reaches the server.** The app keeps only the random id and key of its pages until the server has confirmed. | 2026-12-28 |
| D58 | **Production mode refuses to start half set up:** no key for the data, no https, a shared console key or a pretend phone company. Emergency numbers stay blocked in every mode. Not built, because D27 made them needless or no public interface exists: speech endpoints, Firebase, the ERSS adapter. | 2026-12-28 |
| D59 | **Sending goes on behind a call.** While an incident runs, or people still have to hear its end, a foreground service (type `specialUse`) keeps the app's timers alive for at most three hours. If Android refuses it, everything works as before. Its notification says nothing about an emergency. | 2026-12-28 |
| D60 | **A person's own phrases (FR-12) are answers, not emergencies.** Up to 12, typed by them, shown as buttons during an incident and recognised once recorded. They go out as typed. They are never offered as what the emergency is: the report stays made of the 25 known phrases. | 2026-12-28 |
| D61 | **History can be shared (FR-81)** as plain text through the phone's own share sheet, one incident at a time and only when the person presses the button. | 2026-12-28 |
| D62 | **Old recordings (FR-17):** the readiness check says so after three months without a new recording. It is not shown on the home screen and stops nothing. | 2026-12-28 |
| D63 | **Being in a call, or coming back to the app, counts as a sign of life,** so nobody on the phone with 112 is reported as not responding. | 2026-12-28 |
| D64 | **No SQLCipher on the phone.** Android already encrypts the storage and backups are off. A lost key would make Awaz forget the contacts, which is worse in an emergency. | 2026-12-28 |
| D65 | The owner asked for this work to be pushed. It went to `claude/adoring-ramanujan-j40yjj` only, after every commit was searched for keys, numbers and personal details. "Never push" stands for anything they have not asked for. GitHub runs the checks on every push and deploys nothing. | 2026-12-28 |
| D66 | On "Close all the open issues" the owner left the choices below to Claude, so D67 to D73 are sensible defaults and can be changed. Nothing that needs a phone, a person, a lawyer, money or an account counts as closed. | 2026-12-28 |
| D67 | **A live page needs a code from the operator,** so that strangers cannot file false reports. A code has a name, can end on a day, makes at most 10 reports a day unless told otherwise, and can be withdrawn at once. Production always asks for one. **Without a working code the SMS and the calls still go from the phone,** the SMS then carries no link, and the app says so. | 2026-12-28 |
| D68 | **Every report says whether it comes from a test build.** The web pages say 112 only when they were built for production and the report is not a test. A test report never lets the server ring anyone who is not on the list. | 2026-12-28 |
| D69 | **A second kind of build without the SMS permission** (`EXPO_PUBLIC_SMS=hand`), in case Google refuses it. The messages app opens with the text filled in, one person after another, and the person presses send. Calls still go by themselves. | 2026-12-28 |
| D70 | **The map service is a setting of the web build,** and the page's security rule follows it. | 2026-12-28 |
| D71 | **The server may ring every contact only if the operator says so** (`AWAZ_RELAY_ANYONE=yes`), only in production, and then only Indian mobile numbers. The caps and the block on emergency numbers stay. | 2026-12-28 |
| D72 | **A release is signed only with a key given by the environment.** Without one it comes out unsigned, never signed with the public test key. No key is in the repository. | 2026-12-28 |
| D73 | **The app icon is a draft** in the picture's own shapes: the hill, the lit window, the disc. Drawn by `scripts/draw-icon.py`. | 2026-12-28 |
| D74 | **Large headings stop growing at 48 sp.** Everything else follows the phone's text size up to double. At double size on a small phone "Listening" and "emergency" broke in the middle of the word. | 2026-12-28 |
| D75 | **Consent can be taken back.** Settings has "What Awaz may use". Location and health details switch off at once; the message then has the home address, or no health card. Taking back the voice asks once and deletes the recordings. Sending cannot be switched off by itself, because nothing would be left: the app says so and points to "Delete everything". Before this, a yes was for good, which the data protection rules do not allow. | 2026-12-28 |
| D76 | **"Awaz Test", an install file for looking at the app on a phone.** Asked for by the owner. `EXPO_PUBLIC_BUILD=try` gives a release that works alone, without a computer. It has no permission to send SMS, to call or to reach the internet, so Android itself lets nothing out; sending is shown as "Test only". GitHub builds it, signs it with a key made up there, installs that same file on an emulator and goes through setup and one SOS (`.github/workflows/test-app.yml`). The file hangs on that run for 30 days. | 2026-12-29 |
| D77 | **"Awaz Test" really texts and calls the person's own contacts.** The owner's words: "can actually call and contact people", but not 112, and an update must install over the old one. `EXPO_PUBLIC_BUILD=contacts` takes the place of `try` in D76. 112 stays "Simulated 112" with no number behind it, the emergency numbers stay refused as contacts in the app and in Kotlin, and the screen before Send says that the contacts are real and 112 is not told. It still has no internet permission. Updates: the build number rises with every run, and the key is worked out from one long password in a GitHub secret (`AWAZ_TEST_KEY`, `scripts/test-key.py`), so it is in no file, log or cache. Not for a store: that needs a real key (D72). | 2026-12-29 |
| D78 | The owner says that calls do not work on their phone. The cause is not known yet. What the code could get wrong is changed: calls wait at most ten seconds for a silent SMS; a call that is not made says why (not allowed, no SIM, flight mode, not started by the phone) and is never shown as "Rang"; a missing permission can be given on that same screen; the screen says when another call is waited for, and another app's sound holds calls back 20 seconds at most. In Awaz Test "Call Simulated 112" is a small button, as it reaches nobody. |
| D79 | Then the owner said: no SMS either, nothing happens. Awaz Test and a release now show, before Send and after it, what on this phone stops SMS or calls (no contact, no SIM, flight mode, SMS or calls not allowed), each with a button that helps. SMS allowed after Send goes out by itself. With no contact the screen says "No one was told" and not "This was a test". The installed version stands at the end of Settings. |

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
| 1 | `01-ui.md` | UI skeleton: Android app, caregiver page, dispatcher console, on mock data | Task by task | Built, waiting for the owner. Still open: 1.17 and 1.21 on a real phone and browser, and R2 |
| 2 | `02-report-schema.md` | Report schema, slot filler, message templates in three languages | Milestones | Built, D21 to D26. Wording needs native speakers |
| 3 | `03-native-sms-call.md` | Kotlin module: SMS from the SIM, call, speaker; delivery with retry | Milestones | Built, D32 to D37. The Android module has never run on a phone |
| 4 | `04-enrolment-tier1.md` | Real recording, quality checks, Tier 1 recogniser (server first, then on device) | Milestones | Built on the phone, D27 to D31. Untested on dysarthric speech and on a phone |
| 5 | `05-backend-incidents.md` | FastAPI, Firebase, live incidents wired to app and web | Milestones | Built without Firebase, D38. Not hosted |
| 6 | `06-relay.md` | Automated caregiver call with press-1 acknowledgement | Milestones | Built with a stand-in, D39, D71. Needs an account |
| 7 | `07-tier2.md` | Whisper LoRA experiment and the before/after chart | Milestones | Needs speech data and a GPU |
| 8 | `08-accessibility-rehearsal.md` | Full accessibility audit, ten rehearsals, demo safety | Milestones | Needs a phone and people |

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

## Open items (as of 2026-12-28)

Not fixed, because no task covered them. Take each up with the task or part it names.

- Nothing has run on a physical phone. The listening hill drew at 30 to 40 ms a frame in Expo Go on the emulator; measure on a release build (Part 8, sooner if a phone is available).
- TalkBack has been checked only through the accessibility tree, never by ear (task 1.5 onwards).
- Bengali and Hindi strings need a native speaker. Some Hindi lines from the PRD show both genders with a slash.
- The app icon is a draft (D73). The owner chooses the final one.
- The privacy notice, consent text and Google Play answers in `docs/drafts` need a lawyer or the owner. The app has no link to the notice yet, because it has no address.
- Portrait is locked; WCAG 1.3.4 advises against it. Decide in Part 8.
- "Remove animations" is read once at app start. Part 8.
- Not yet tested on a phone: a release build, the `awaz://` link, keyboard and switch access, a visible focus mark, predictive Back, and the new screens on Android and in a browser.
- Without the yes to health details the message says "Medical: Unknown". Whether it should say nothing instead is the owner's call.
- The foreground service that keeps sending going behind a call (D59) has not run on a phone. Without it, or after Android ends the app, sending waits until Awaz is opened again.
- The app fetches all 25 phrases' comparisons on the phone's one JavaScript thread, in slices. Timed only on a server (`docs/speech.md`).
