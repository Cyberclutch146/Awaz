# Awaz: technical spec

As of 2026-12-28. Written from the code on this branch; where a sentence could not be proven, it says so. Decisions are numbered D1 to D77 in `docs/plan/00-overview.md`.

**In one line:** the code for the whole path, from pressing SOS to a caregiver saying "I'm going", is written and tested on computers. As an installed app it has run on an Android emulator, where it sent SMS and placed a call on a made-up network. As far as is known it has not yet sent a real SMS, made a real call or heard a person with a speech disability. Nothing is online.

## 1. What it does

A person whose speech is hard to understand presses SOS, says a few of their own recorded phrases or taps pictures, checks the message, and sends it. Awaz then:

1. writes to their contacts by SMS from the phone's own SIM,
2. puts the report on a live web page whose link is in that SMS, if the person has a code from whoever runs the server,
3. rings the contacts one after another, from the server or else from the phone,
4. offers 112 in the phone's dialer, one press away,
5. shows questions from the other side, and sends the answers back.

Awaz cannot dial 112 by itself: Android does not let an ordinary app do that. It has no agreement with any emergency service.

## 2. The parts

```
 Phone (Android)                          Server (services/api)            Browser (apps/web)
 ┌──────────────────────────────┐  https  ┌───────────────────────┐ https  ┌───────────────────┐
 │ screens     apps/mobile/app  │ ──────► │ FastAPI, one process  │ ◄───── │ caregiver page    │
 │ state       AppState.tsx     │ ◄────── │ SQLite, sealed        │ ─────► │ /i/<link>         │
 │ delivery ┐                   │  long   │ relay: calls and SMS  │  long  │ dispatcher console│
 │ recogniser│ packages/shared  │  poll   └──────────┬────────────┘  poll  │ /dispatch         │
 │ report   ┘                   │                    │ optional            └───────────────────┘
 │ awaz-native (Kotlin)         │                    ▼
 └──────┬───────────────────────┘               Twilio ──► caregivers' phones
        └─ SMS and calls from the SIM ───────────────────► caregivers' phones
```

| Part | Where | Made with | Its job |
|---|---|---|---|
| App | `apps/mobile` | Expo 58, React Native 0.88 | Screens, recording, sending |
| Android module | `apps/mobile/modules/awaz-native` | Kotlin | SMS, calls, widget, quick settings tile, service that keeps sending |
| Shared code | `packages/shared` | TypeScript, no React | Report, texts, recogniser, delivery, state machine, all strings |
| Web pages | `apps/web` | Next.js 16 | Caregiver page and dispatcher console |
| Server | `services/api` | Python, FastAPI, SQLite | Live incidents, calls and SMS when the phone cannot |
| Hosting files | `deploy` | Docker, Caddy | https, two images, one compose file |

The phone works without the server, and without a code for it. The server only adds the live page, questions, and calls and SMS that do not depend on the phone.

## 3. The path of one emergency

1. **SOS** (button, widget or tile). The widget and tile carry a key that only this phone knows, so a web page cannot start an SOS. Nothing is sent yet. Location starts.
2. **Listening.** Up to three phrases. Each is compared with the person's own recordings: at 0.75 or more it is taken, from 0.15 to 0.75 the person picks from three, below that it was not understood. After two tries with nothing understood the pictures open.
3. **Report.** `fillReport` turns phrases, profile and position into one JSON report. Nothing is guessed: what was not said is "unknown". The words come from fixed templates in English, Bengali and Hindi. No language model is involved.
4. **Confirm.** The person sees the message and can hear it. Send, Change or Cancel. If they turned on the timer, it goes by itself after their silence, and the report says it was not confirmed.
5. **Delivery** (`office.ts`). Every channel starts at once and each keeps its own retry: 5 s, doubling to at most 60 s, until it works, cannot work, or is over.
6. **Calls.** If the server took the calls, it rings. If not, the phone does, after every SMS had a first try. Never both. Two rounds. On the phone Android cannot tell who answered, so the person is asked.
7. **Conversation.** Questions from a caregiver or dispatcher are shown large and read aloud. Answers go through the live page, or by SMS when there is no internet. Up to 12 phrases of the person's own can be answers too.
8. **The end.** "I'm OK now" or "It was a mistake". Everyone who got the start gets the end, also after a restart. The server hangs up a call that is still going on.

### States of the app

`idle → listening ⇄ grid → confirming → sending ⇄ retrying → active → closed | falseAlarm`, with `cancelled` before sending. The machine is `packages/shared/src/machine.ts`; an event that does not fit the state changes nothing. "Active" means at least one message left the phone or a caregiver answered. The live page alone does not count.

### What the screen may claim

| Shown | Means |
|---|---|
| Sent from this phone | Android handed the SMS to the network |
| Arrived | The other phone confirmed it (some networks never do) |
| Answered | A person pressed a key, asked, or said they are going |
| Test only | This build sent nothing |

## 4. Interfaces

The report is schema v1, `packages/shared/schema/report.v1.json`. The TypeScript type is generated from it and the server checks every report against the same file.

| Who | Path | What |
|---|---|---|
| Phone + code | `GET /v1/code` | Does this code work? Asked before it matters |
| Phone + code | `POST /v1/incidents` | Create. The phone makes the id (the link) and a secret key, and says whether it is a test build |
| Phone + key | `POST /v1/incidents/{id}/events` | Answers, deliveries, position, silence, end. Each has a `ref` and counts once |
| Phone + key | `POST /v1/incidents/{id}/erase` | Delete now |
| Link holder | `GET /v1/incidents/{id}?after=&wait=` | News. The server holds the question up to 25 s |
| Link holder | `POST …/questions`, `…/going`, `…/close` | Ask, "I'm going", end |
| Dispatcher | `POST /v1/dispatch/session`, `GET /v1/dispatch`, `…/take`, `…/questions`, `…/close` | Sign in for 12 hours, see and handle all |
| Twilio, signed | `POST /v1/relay/{call}/script`, `/pressed`, `/ended` | Calls |
| Operator | `/healthz`, `/readyz`, `/metrics` | Watching it |

Details and limits: `docs/api.md`.

Settings are environment variables. App: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_WEB_URL`, `EXPO_PUBLIC_SIMULATED_112`, `EXPO_PUBLIC_TEST_CONTACTS`, `EXPO_PUBLIC_BUILD`, `EXPO_PUBLIC_SMS`, and for a release `AWAZ_VERSION`, `AWAZ_VERSION_CODE`, `AWAZ_KEYSTORE` and its passwords (`docs/run.md`, step 5). Web: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_BUILD`, `NEXT_PUBLIC_MAP_TILES`, `NEXT_PUBLIC_MAP_CREDIT`, `NEXT_PUBLIC_MAP_ZOOM`. Server: `AWAZ_*` and `TWILIO_*`, listed in `services/api/awaz_api/config.py` and `deploy/.env.example`.

## 5. Data: what is kept, where, how long

| What | Where | How long | Protection |
|---|---|---|---|
| Voice | Phone only | Until deleted | Only loudness in 26 bands, 50 times a second. The sound itself is never written or sent |
| Profile, contacts, health card, last 50 incidents | Phone, `awaz.db` | Until deleted | The app's private folder, Android's own encryption, backups off |
| Report, conversation, caregivers' first names and numbers | Server | 24 hours after the end; 3 days without a change; at once on "Delete everything" | AES-GCM with `AWAZ_DATA_KEY` |
| Links, call tokens | Server | As above, then "expired" for 30 days | Only as keyed hashes |
| What dispatchers did | Server | 90 days | No words of any report |
| Codes, with a name the operator gave them | Server | Until removed | Only as keyed hashes |
| Dispatcher passwords | Server | Until removed | scrypt |

Health details leave the phone only if the person said yes. Every yes can be taken back under Settings, What Awaz may use; taking back the voice deletes the recordings (D75). The backup SMS through a phone company never has them (D54).

## 6. Security and privacy

- **Emergency numbers.** 100, 112 and the like are refused in three places: the app (`numbers.ts`), Kotlin (`Numbers.kt`) and the server (`relay.py`), and so are Uttar Pradesh's two long numbers. A test build texts and calls only the numbers on its list. The one exception is the install file "Awaz Test", which reaches the contacts the person adds, and still no emergency number (D77). Reports from test builds are marked as a test on the web pages, which say "Simulated 112" unless both the app and the pages were built for production (D68). Only a build made with `EXPO_PUBLIC_BUILD=production` knows the real 112, and then only to open the dialer, or the messages app in states whose own service says it takes SMS. The person presses the last button.
- **The link is the key.** 128 random bits. Whoever has it can read, ask and close. It is never logged, the web pages tell other sites only the site's name, and search engines are told to stay away.
- **The web pages** may load scripts only from their own site and cannot be framed. Scripts written into the page are allowed, because Next.js needs them for pages made ahead of time.
- **Dispatchers** have a name and a password of 12 characters or more. Ten wrong tries from one address in 15 minutes are the limit.
- **Limits:** 240 requests a minute a link, 12 questions a minute, 6 calls and 6 SMS an hour to one number, 200 of each a day.
- **Production mode** refuses to start without a data key and https, or with a shared console key or the pretend phone company.
- **Codes against false reports (D67).** There are no accounts. In production the server takes a report only with a code the operator made. A code has a name, may end on a day, makes at most 10 reports a day unless set otherwise, and can be withdrawn at once. What remains: somebody who has a code can misuse it until then. A person without a working code loses the live page and the server's calls, never the SMS and calls from their own phone, and the app says so.
- **Whom the server may ring (D71).** Only listed numbers, unless the operator sets `AWAZ_RELAY_ANYONE=yes`. Then any Indian mobile number, still never an emergency number, never for a test report, and within the limits.
- **The map service** (OpenStreetMap until `NEXT_PUBLIC_MAP_TILES` names another; the page's security rule follows the setting) sees roughly where the map is centred, because it serves the picture tiles.

## 7. When something fails

| What fails | What happens |
|---|---|
| No internet | SMS goes from the SIM. The live page is made later, by itself. Answers go by SMS |
| No signal | Each message is tried again. The person can also send by hand |
| No code, or it was withdrawn | No live page. SMS and calls go from the phone, and the screen says so |
| Google refuses the SMS permission | A build with `EXPO_PUBLIC_SMS=hand` opens the messages app with the text ready, one person after another (D69) |
| Server down | The phone rings the contacts itself and catches the server up later |
| Phone cannot text the contacts | The server writes to them, after a failure or 45 s of silence. Needs Twilio |
| Phone dies or is lost | After 75 s both pages say it is out of touch. The server's calls go on |
| Android closes the app | The incident is on disk. It goes on when Awaz is opened again |
| A call covers the app, or the screen goes dark | A foreground service keeps sending alive, three hours at most. **Not yet tried on a phone** |
| Microphone refused or broken | The pictures open |
| Not understood | Pick from three, or pictures |
| The person falls silent | With the timer on, contacts are told "not responding". Being in a call does not count as silence |
| No position | The home address and "Unknown". The search goes on |
| Phone's database broken | The app opens and works, and forgets |
| Server restarts | Calls and texts that were still missing go on |

## 8. Design choices worth knowing

- **Template matching, not a speech model.** No download, any language, works from three recordings, offline. The price: the person must say a phrase roughly the same way each time.
- **Long polling, not WebSockets or push.** Works behind any proxy and needs no Google account.
- **SQLite and one process.** Enough for a pilot. A second machine would need another database.
- **Fixed templates, not generated text.** A wrong word in an emergency is worse than a stiff one.
- **No backups of the server.** Everything there is deleted in three days; a backup would undo that.
- **No SQLCipher on the phone** (D64), and no Firebase (D58).

## 9. Tests, and what they do not show

| Checked | How | Result |
|---|---|---|
| Shared code | 226 tests | Pass |
| Phone's delivery code against the real server | 5 tests over real HTTP, codes included | Pass |
| Server | 113 tests, ruff | Pass |
| Many at once | `tools/load.py`: 200 incidents and 2,000 open pages for a minute on one small machine | Nothing lost. Half the news within 22 ms, all within 3.3 s |
| Kotlin rules | 5 tests | Pass |
| Both web pages with the server, in a real browser | One script through a whole incident | Pass |
| Every app screen, in a browser, three languages | Pictures looked at by eye | Done |
| 25 app screens and states at 360 wide, ordinary and double text size, three languages; the caregiver page at 320 wide and double text size | A script: names, target sizes, overlaps, cut and broken words, keyboard focus | Faults found and fixed (D74). One screen, recording in Bengali at double size, has little room and scrolls |
| "Awaz Test", the installed app on an Android 15 emulator | `scripts/try-app.py`: setup, refused emergency numbers, SMS, a call, a stopped call, the false alarm, an update that keeps everything | Pass. The emulator ends a call at once, so nothing during a call is shown |
| GitHub, on every push | `.github/workflows/checks.yml` | Tests, a whole test build of the Android app, an unsigned and a signed release, the load test, and both server images started together behind Caddy and tried from outside |

**Not shown by any of this:**

- Touch, sound, vibration, speed and real fonts on a phone.
- SMS, calls, location, widget, tile and the foreground service on a real phone.
- Whether a caregiver can understand the phone's voice through its own speaker.
- Speech by people with dysarthria. The 94% (right first, 25 words, 33 people) is ordinary English speech, `docs/speech.md`.
- Screen readers by ear, and a full accessibility audit.
- Bengali and Hindi, by a native speaker.
- The two images on a real host: they have run together only on GitHub's machine. Twilio. Many users over a real network.
- The release builds and the build without the SMS permission: they are built and their permissions checked, but have never been installed.
- An attack by someone other than the author.

## 10. Built, and left out on purpose

Every P0 line of the PRD has code, with two differences: nothing is pushed through Firebase, because SMS, calls and the live page do that job; and a release does not text 112 by itself, it offers the message by hand where the state is known to take one.

Of P1, not built: free-sentence training, "I also heard", and the language-model step (FR-15, FR-34, FR-42), which all need speech data and a graphics card; and measuring what the far end of a call hears (FR-54), which needs phones. A person's own phrases (FR-12) are answers only, never what the emergency is (D60).

Left out: shake, fall and watch triggers (false alarms, and they need phones), the ERSS adapter (no public interface), QR import and editing by a caregiver, iPhone sending (Apple does not allow it).

## 11. The way to production

In this order. "You" is the owner. "Claude" can do it in a session when what stands before it is there. ☑ done, ◐ Claude's part is done and yours is not, ☐ open.

### Step 1: does it work at all? (free)

| | What | Who |
|---|---|---|
| ☑ | Code, tests, hosting files, checks on GitHub | done |
| ☐ | Run it in Expo Go on an Android phone, `docs/run.md` step 1 and 2 | You |
| ☐ | Build it onto the phone by USB. One real SMS and one call to a teammate who agreed. `docs/HANDOFF.md` has the list | You, with Claude for the faults |
| ☐ | Try it with a call on screen and the screen dark, one hour, on two makes of phone: Xiaomi, Vivo and others stop apps on their own | You |
| ☐ | One person with a speech disability, with consent, a quiet room, no emergency. **If recognition does not work for them, stop here and change it** | You, ideally with a speech therapist |

### Step 2: make it fit to use

| | What | Who | Costs |
|---|---|---|---|
| ◐ | Claude read the Bengali and Hindi a second time and corrected slips. **A Bengali and a Hindi speaker** still have to read every sentence, `packages/shared/src/strings` and `report/words.ts` | You find them | Perhaps |
| ☐ | TalkBack by ear, large text, switch access | You or a tester, Claude fixes | No |
| ◐ | App icon: a draft is in, `docs/run.md` step 5 says how to replace it | You choose | No |
| ☑ | The web pages have real wording in a production build and test wording in every other (D68) | done, read it over | No |
| ☑ | Codes against false reports (D67) | done. You hand them out | No |

### Step 3: the law and the emergency services

| | What | Who | Costs |
|---|---|---|---|
| ◐ | Privacy notice, consent and a named contact under India's DPDP Act. Drafts are in `docs/drafts`; **someone who knows the law must check them**, then the app needs a link to the notice | You, a lawyer | Yes |
| ☐ | Ask West Bengal's 112 service, by ordinary enquiry and never through 112, whether it takes SMS and who reads it | You | No |
| ☐ | Who are the dispatchers? Without somebody awake, leave the console off and rely on family | You | - |

### Step 4: put the server online

| | What | Who | Costs |
|---|---|---|---|
| ☐ | A small Linux machine in India and a domain with two names | You | Yes, monthly and yearly |
| ☐ | `docs/deploy.md`. Keep `AWAZ_DATA_KEY` in a password manager | You, Claude guides | No |
| ☐ | An outside monitor on `/readyz` that wakes somebody | You | Often free |
| ◐ | A map service whose terms allow this use, in place of OpenStreetMap's free tiles. It is now a setting (D70) | You choose one | Perhaps |
| ☐ | A security test by someone else | You | Yes |
| ☐ | Twilio account and number. First only `AWAZ_RELAY_NUMBERS` | You | Yes, each call and SMS |
| ☐ | SMS to India from a company need sender and template registration (DLT). A free-form emergency text does not fit easily. Until settled, count on the phone's SMS | You with Twilio | Perhaps |
| ◐ | Decide whether the server may ring every contact. It is a setting now, off (D71) | You decide | - |

### Step 5: the app store

| | What | Who | Costs |
|---|---|---|---|
| ☐ | Google Play developer account | You | Yes, once |
| ◐ | A signing key, kept safe. The build takes one from the environment (D72); none exists | You make and keep it, `docs/run.md` step 5 | No |
| ☐ | Ask Google's permission for `SEND_SMS`. Google lists emergency alerts as a possible exception and decides case by case; the review can take weeks. The text is drafted. **If refused, the build without the permission is ready (D69)** | You | No |
| ◐ | Declare the foreground service (`specialUse`). The text is drafted, the video is not made | You | No |
| ◐ | Data safety form: the answers are drafted. Privacy notice at a public address: not yet | You | No |
| ☐ | A new personal account needs a closed test with 12 people for 14 days | You | No |
| ☐ | Build with `EXPO_PUBLIC_BUILD=production`, `docs/run.md` step 5. Test it only with the dialer closed again before calling | You and Claude | No |

### Step 6: a small pilot

Five to ten people, each with a contact who knows that this is a trial, and the plain sentence "keep your usual way of calling for help". Look at `/metrics` and the readiness check weekly. Only then more.

## 12. Sources for the outside rules

Found by search on 2026-12-28; read them again before you apply, because they change.

- [Google Play: SMS and call log permissions](https://support.google.com/googleplay/android-developer/answer/10208820?hl=en)
- [Google Play: foreground services](https://support.google.com/googleplay/android-developer/answer/13392821?hl=en)
- [Google Play: testing for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)
- [Twilio: SMS in India](https://www.twilio.com/en-us/guidelines/in/sms)
