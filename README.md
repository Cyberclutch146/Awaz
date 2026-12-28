# Awaz

**Emergency Voice Bridge.** An Android app and two web pages that let a person whose speech is hard to understand report an emergency to 112.

> [!WARNING]
> **This is not a working emergency service. Do not rely on it.**
> It has never run on a real phone or heard real dysarthric speech. Every build but a deliberate release uses a stand-in for the emergency number, labelled "Simulated 112", and no build can call or text the real 112 by itself.

## The problem

A person with dysarthria or post-stroke speech loss may be understood by family and not by strangers. Alone in an emergency, they have to make an unfamiliar call-taker understand them, or type a description quickly, which motor impairment can make just as hard.

Awaz is meant to act as an interpreter. It learns the person's own voice, turns a few spoken words into a clear structured message, and delivers it to 112 and to their family.

## How it is designed to work

1. Press **SOS**.
2. Say a few words, or tap pictures instead.
3. Check what the app understood.
4. Confirm. The report is sent.
5. Follow the incident: delivery state, replies and follow-ups.

The channels are an SMS from the phone's own SIM, a live page that the family opens from the SMS, and an automated call to each caregiver. How to run each, and what is only pretended by default: [docs/run.md](docs/run.md).

## Status

A complete prototype, checked by tests and by running the app's code on a computer, and waiting for its first real phone.

| Part | State |
|---|---|
| Android app: SOS, speech or pictures, confirm, send, conversation, setup, practice, history. English, Bengali, Hindi | Built |
| Speech recognition from the person's own recordings, on the phone, offline | Built. 94% right first on 25 ordinary words of 33 strangers ([docs/speech.md](docs/speech.md)). **Never tried on dysarthric speech** |
| Report, text messages and call script from fixed templates | Built. Bengali and Hindi need a native speaker |
| SMS from the SIM, call, location, retry | Built. The whole app builds on GitHub but has never run on a phone |
| Server, caregiver page, dispatcher console ([docs/api.md](docs/api.md)) | Built. Not hosted ([docs/deploy.md](docs/deploy.md)) |
| Calls to caregivers | Built with a simulated phone company. Needs an account |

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

```text
apps/
  mobile/        Android app (Expo)
  web/           Web pages (Next.js)
packages/
  shared/        Tokens, strings, fixtures, incident state machine
services/api/    Server (FastAPI, SQLite)
deploy/          Hosting files
ml/tier1/        Accuracy test of the recogniser
scripts/         paint-scene.py, which paints the app's scene pictures
docs/            Design direction and implementation plans
```

## Getting started

You need Node 22, pnpm 10, JDK 21 and the Android SDK with an emulator. Development so far has been on Windows 11.

```powershell
git clone https://github.com/Cyberclutch146/Awaz.git
cd Awaz
git switch claude/adoring-ramanujan-j40yjj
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
- Nobody but its author has checked its security, and no lawyer its privacy. Do not put real personal data into it.

## Documents

- [Technical spec and the way to production](docs/tech-spec.md)
- [Product requirements](Emergency_Voice_Bridge_PRD.md)
- [Plan overview and decisions](docs/plan/00-overview.md). Where it disagrees with the requirements, it wins.
- [Design direction](docs/design/direction.md)

## Licence

No licence has been chosen, so all rights are reserved.
