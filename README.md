# Awaz

**Emergency Voice Bridge.** An Android app and two web pages that let a person whose speech is hard to understand report an emergency to 112.

> [!WARNING]
> **This is not a working emergency service. Do not rely on it.**
> The current build runs on mock data. It does not listen, recognise speech, send messages, place calls or contact anyone. Every non-production build shows a simulated emergency number, labelled "Simulated 112", and must never contact the real one.

## The problem

A person with dysarthria or post-stroke speech loss may be understood by family and not by strangers. Alone in an emergency, they have to make an unfamiliar call-taker understand them, or type a description quickly, which motor impairment can make just as hard.

Awaz is meant to act as an interpreter. It learns the person's own voice, turns a few spoken words into a clear structured message, and delivers it to 112 and to their family.

## How it is designed to work

1. Press **SOS**.
2. Say a few words, or tap pictures instead.
3. Check what the app understood.
4. Confirm. The report is sent.
5. Follow the incident: delivery state, replies and follow-ups.

The planned channels are an SMS from the phone's own SIM, a call with spoken output, and an automated call to a caregiver. None of these is built yet.

## Status

Early development. Part 1, the interface on mock data, is in progress.

**The app code is on the [`part-1-ui`](https://github.com/Cyberclutch146/Awaz/tree/part-1-ui) branch.** The `master` branch holds the planning documents.

| Done on `part-1-ui` | Not built yet |
|---|---|
| Workspace, design tokens with contrast tests | Picture grid, confirm, sending and active-incident screens |
| Interface strings in English, Bengali and Hindi | Onboarding, voice enrolment, practice, settings |
| Incident state machine and fixtures | Caregiver page and dispatcher console (the web app is a placeholder) |
| App theme, fonts and UI primitives | Microphone capture and speech recognition |
| Home screen, listening screen, developer panel | SMS, calls, storage and backend |

### Roadmap

| Part | Delivers |
|---|---|
| 1 | Interface for the app, caregiver page and dispatcher console, on mock data |
| 2 | Report schema and message templates in three languages |
| 3 | Native Android module: SMS, calls, speaker, delivery with retry |
| 4 | Voice enrolment and the first recogniser |
| 5 | Backend and live incidents |
| 6 | Automated caregiver call with acknowledgement |
| 7 | Whisper fine-tuning experiment |
| 8 | Accessibility audit and rehearsals |

## Design principles

- The confirmed message matters more than the button that sends it.
- Accidents are cheap to undo, not hard to make.
- No precise or timed gestures. One tap on a large target.
- Unknown is shown as "Unknown", never guessed.
- Plain, short, calm words.

Accessibility targets: touch targets of at least 48 x 48, text contrast of 4.5:1, font scale 2.0 without truncating the message, colour never the only signal, and the system "remove animations" setting respected. These are targets; a full accessibility audit has not been done.

## Tech stack

| Area | Tools |
|---|---|
| App | Expo SDK 58, React Native, Expo Router, Reanimated, TypeScript |
| Web | Next.js 16, React 19, Tailwind CSS 4 |
| Shared | TypeScript package for tokens, strings, fixtures and the state machine, tested with Vitest |
| Workspace | pnpm |

## Repository layout

On `part-1-ui`:

```text
apps/
  mobile/        Android app (Expo)
  web/           Web pages (Next.js)
packages/
  shared/        Tokens, strings, fixtures, incident state machine
scripts/         paint-scene.py, which paints the app's scene pictures
docs/            Design direction and implementation plans
```

## Getting started

You need Node 22, pnpm 10, JDK 21 and the Android SDK with an emulator. Development so far has been on Windows 11.

```powershell
git clone https://github.com/Cyberclutch146/Awaz.git
cd Awaz
git switch part-1-ui
pnpm install
```

Run the app (starts Metro and opens it in Expo Go on a running emulator or connected device):

```powershell
pnpm --filter mobile android
```

Run the web app at `localhost:3000`:

```powershell
pnpm --filter web dev
```

Checks:

```powershell
pnpm typecheck
pnpm test
pnpm lint
```

## Known limitations

- The app has not been run on a physical phone.
- Screen reader behaviour has not been checked by ear.
- Bengali and Hindi strings need review by a native speaker.
- There is no real dysarthric speech data or user testing behind the project yet.
- Privacy and access control for medical details and the incident pages are still to be designed. Do not put real personal data into it.

## Documents

- [Product requirements](Emergency_Voice_Bridge_PRD.md)
- [Plan overview and decisions](docs/plan/00-overview.md). Where it disagrees with the requirements, it wins.
- [Design direction](docs/design/direction.md)

## Licence

No licence has been chosen, so all rights are reserved.
