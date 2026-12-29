# Handoff, 2026-12-28

Read this to resume. The plan stays the authority; this only adds what the plan does not say. Overwrite it at the next handoff.

## Where it stands

- Start with `docs/tech-spec.md`: how it works, what is unproven, and the ordered way to production.
- Branch `claude/adoring-ramanujan-j40yjj`, on GitHub since 2026-12-28 at the owner's word. `master` and `part-1-ui` are older.
- Parts 1 to 6 are built, on one day, without interviews (D20, D21). Every choice the owner would have been asked is a row in `00-overview.md`, D19 to D40. They have not looked at them yet.
- After that the owner approved a round of improvements from research: D41 to D50. Calls to contacts by themselves, 112 in the dialer, honest delivery states, larger targets, the readiness screen, the widget and the tile. State by state facts are in `docs/regions.md`.
- Then the backend was built out: D51 to D58, `docs/api.md`, and `docs/deploy.md` for putting it online. Nothing is online.
- Then D59 to D64, web security headers, and checks on GitHub.
- Last round, "Close all the open issues": D66 to D74. Codes against false reports, test reports, a build without the SMS permission, settings for the map and for who may be rung, release signing, a draft icon, drafts in `docs/drafts`. What is left needs a phone, a person, a lawyer, money or an account: `docs/tech-spec.md`, section 11.
- "Awaz Test", an install file for a phone that really texts and calls the person's contacts, never 112 (D77, `docs/run.md` step 0). On an emulator on GitHub it was set up and taken through one SOS by pictures: both SMS left, the first contact was rung, a stopped call was not made, eight emergency numbers were refused, and an update kept everything. The emulator ends a call at once, so what happens during a call is still untried, and so are the microphone and recognition.
- **Next:** a real phone. Then a person with dysarthric speech, because everything rests on whether the recogniser works for them.

## Where things are

| Piece | Where |
|---|---|
| Report, messages, call script | `packages/shared/src/report`, `packages/shared/schema/report.v1.json` |
| Recogniser and the cutting of sound into phrases | `packages/shared/src/speech`, accuracy test in `ml/tier1` |
| Delivery: every message, retry, restart, the end. No React in it | `packages/shared/src/delivery/office.ts` |
| What the app knows, and how it is wired together | `apps/mobile/src/state/AppState.tsx` |
| Everything that touches the phone: SMS, location, permissions, storage, settings of the build | `apps/mobile/src/lib` |
| Sending from the SIM | `apps/mobile/modules/awaz-native` (Kotlin) |
| Server | `services/api`, `docs/api.md` |
| Live or demo data on the web pages | `apps/web/src/state` |

## Check first on a phone

1. `docs/run.md`, step 1, then step 2. In Expo Go.
2. Record three phrases five times and speak them, in a quiet room and with a fan or TV on. Does it wait long enough after a slow speaker (2 s of silence, changeable in Settings)?
3. Home at font scale 2.0 in Hindi: no phrase may lose its last word (R2).
4. Typing in the forms: the keyboard must not cover the field or the main button.
5. TalkBack by ear on listening, confirm, sending and the question.
6. Whether the hill moves smoothly while it listens, and how long recognition takes (416 ms on a server for 25 phrases).
7. Which voices the phone has for Bengali and Hindi.
8. Only then the development build and one real SMS to a teammate: two SIMs, no signal, flight mode, a long message in Bengali.
9. Calls, to teammates who agreed: does the spoken message reach the other side through the speaker, or does the phone cancel it as echo? Does Awaz notice the end of a call? Does the next call wait while another is going on? Does the SMS turn from "Sent" to "Arrived"?
10. Sending behind a call: with the SOS sent and no signal, open another app for five minutes, get the signal back, and see whether the SMS goes. Then the same with the screen dark.
11. The widget and the Quick Settings tile, also from the lock screen and after a restart.

12. The build without the SMS permission (`EXPO_PUBLIC_SMS=hand`): do the messages open one after another, and does the call wait until Awaz is back on screen?

In a browser: the map tiles, the crop of the hill picture, the focus ring, and the console at 1280 and 1920.

## How it was checked

No emulator or phone was available. The app and the web pages ran in a real browser.

- 226 tests of the shared code, 5 that run it against the real server, 113 of the server and 5 of the Kotlin rules.
- After D41 to D50 every screen was photographed in a browser (React Native for the web) at 393 and 360 wide, light and dark, in three languages.
- A rig outside the repo ran the app's real code with stand-ins for the native modules, laid it out with Yoga (React Native's own layout engine) and drew it. It tapped through every flow, spoke to it with real people's recordings (ordinary speech), and ran it against the real server: no signal, no internet, the app closed half way, a moved position.
- The web pages ran from `next start` in jsdom against the same server.
- GitHub builds the whole Android app on every push, as a test build, as an unsigned release and as a release signed with a key made up on the spot, runs the Kotlin rules, and starts both server images together. The app has not been installed on a phone.
- Two reviews by a fresh reader found 12 and 15 faults. All were reproduced first and then fixed.

That is good at logic and layout. It says nothing about touch, sound, vibration, speed, real fonts, or whether a phone's SMS and GPS behave as documented.
