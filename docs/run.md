# Running Awaz

Nothing here contacts the real 112. No build can call or text it by itself: emergency and other short numbers are refused in the app, in the Android module and in the server.

## 0. The install file, without a computer

**"Awaz Test" really texts and calls the contacts you add.** Tell them first. It never reaches 112: that stays "Simulated 112" with no number behind it, and emergency numbers are refused as contacts. It has no internet permission, so there are no live pages. Practice sends nothing.

On GitHub: Actions, **test app**, the newest green run, `awaz-test.apk` under Artifacts. You must be signed in, and a file stays for 30 days.

- **SMS on Android 15 and later:** Android does not let an app from outside the store have the SMS permission at first. When it refuses: phone Settings, Apps, Awaz Test, the three dots at the top, **Allow restricted settings**. Then Permissions, SMS, Allow. The three dots may only show this after the first refusal.
- **Updates:** a newer file goes over the older one and keeps everything, as long as both were signed with the same key. That key comes from one GitHub secret, `AWAZ_TEST_KEY` (Settings, Secrets and variables, Actions): a random password of 24 characters or more, kept in a password manager and never changed. Without the secret the file is called `awaz-test-no-updates.apk`, and the next one needs an uninstall, which deletes the setup and the recordings.

## 1. Just the app, on a phone (nothing is sent)

Needs Node 22 and pnpm 10 on the computer, and **Expo Go** on the phone, both on the same Wi-Fi.

```
pnpm install
pnpm --filter mobile start
```

Scan the QR code with Expo Go. It opens as the made-up Arun Mukherjee, with a scripted voice and scripted deliveries (the **Dev** button changes them). To use it as yourself: **Settings, Delete everything**, then **Finish setup**, and record at least three phrases, three times each. From then on SOS really listens to you. Messages are shown as "Test only. Nothing was sent."

## 2. With the live pages

Find the computer's address on the Wi-Fi (`ipconfig`, for example 192.168.1.5) and use it in place of `COMPUTER` below. In three terminals, from the repo root, in PowerShell:

```
# the server
cd services/api
$env:AWAZ_DISPATCH_KEY="choose-a-key"; $env:AWAZ_RELAY="simulated"; $env:AWAZ_WEB_ORIGINS="http://COMPUTER:3000"
uv run python -m awaz_api --host 0.0.0.0

# the web pages
$env:NEXT_PUBLIC_API_URL="http://COMPUTER:8000"
pnpm --filter web build; pnpm --filter web start

# the app
$env:EXPO_PUBLIC_API_URL="http://COMPUTER:8000"; $env:EXPO_PUBLIC_WEB_URL="http://COMPUTER:3000"
pnpm --filter mobile start --clear
```

Send a report on the phone, then open `http://COMPUTER:3000/dispatch`. Until a dispatcher has been added, any name with the key as password opens it. To add one: `uv run python -m awaz_api.admin add-dispatcher Asha` in `services/api`. Questions asked there are read out on the phone. The caregiver's link is `http://COMPUTER:3000/i/` and the 22 letters; it is in the SMS.

Only a production server asks for a code. To try that at home, start the server with `$env:AWAZ_CODES="yes"`, make one with `uv run python -m awaz_api.admin add-code me`, and type it in on the phone under Settings, Code for the live page.

Windows may ask whether Python and Node may be reached from the network: allow private networks.

## 3. With real messages to a teammate

Only to people who have agreed, and never while anyone could take it for a real emergency. Add to the app's settings above:

| Setting | What it is |
|---|---|
| `EXPO_PUBLIC_SIMULATED_112` | A teammate's mobile number, with +91. It plays the part of 112 |
| `EXPO_PUBLIC_TEST_CONTACTS` | More mobile numbers that may be written to, separated by commas |

Every other number is only pretended. In Expo Go the message opens in the phone's own messages app and you tap send there ("Send it yourself").

To let Awaz send by itself, build it once with Android Studio's tools installed: `npx expo run:android` in `apps/mobile`, with the phone connected by USB. **The Android part (`modules/awaz-native`) builds and its rules are tested, but none of it, calls, widget and tile included, has ever run on a phone. Try it with one teammate first.**

## 4. With calls to caregivers

There are two ways, and never both for one report.

**From the phone's own SIM (no account needed).** On by default, in the Android build only. After Send, Awaz rings the contacts one after another: 8 seconds to stop it, the call on speaker with the message read aloud, then "Did they answer?". Two rounds. In a test build it rings only the numbers in the table above. Android gives no way of knowing whether a call was answered, so the person is asked.

112 is different: Android lets no ordinary app dial it. Awaz opens the phone with the number filled in and the person presses call. In a test build that is the simulated number.

**From a server.** Rings even when the phone is lost or off, and knows when someone answered.

Needs a Twilio account (the owner's), and a server that Twilio can reach over https. A trial account calls only numbers verified there.

`AWAZ_RELAY=twilio`, `AWAZ_RELAY_NUMBERS` (the only numbers ever called or texted), `AWAZ_PUBLIC_URL`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`. With any of the last four missing the server does not start; with no listed numbers it rings nobody.

## 5. For a store

Nothing here has been uploaded or tried on a phone.

**The settings** must be there both for `npx expo prebuild --platform android` and for Gradle:

| Setting | What it does |
|---|---|
| `EXPO_PUBLIC_BUILD=production` | The real thing: 112 in the dialer, any contact. **Never press Call in such a build to try it** |
| `EXPO_PUBLIC_SMS=hand` | For a store that refuses the SMS permission. The app does not have it. After Send the messages app opens with the text ready, one person after another, and the person presses send. Calls still go by themselves |
| `AWAZ_VERSION_CODE`, `AWAZ_VERSION` | The number must be higher with every upload. The version is what people see |
| `AWAZ_KEYSTORE`, `AWAZ_KEYSTORE_PASSWORD`, `AWAZ_KEY_ALIAS`, `AWAZ_KEY_PASSWORD` | The signing key. Without `AWAZ_KEYSTORE` the build comes out unsigned. The last one only if it differs from the second |

**The key** is made once, on your own computer, outside this folder: `keytool -genkeypair -v -keystore awaz-upload.jks -alias awaz -keyalg RSA -keysize 4096 -validity 10000`. Keep the file and its password in a password manager, in two places. Never commit it or send it to anyone, Claude included.

Then in `apps/mobile/android`: `gradlew :app:bundleRelease`. The bundle is in `app/build/outputs/bundle/release`.

**The icon** is a draft, drawn by `scripts/draw-icon.py`. To use your own, replace `icon.png`, `icon-front.png` (see-through, everything important in the middle two thirds) and `icon-plain.png` (white on see-through) in `apps/mobile/assets`, 1024 x 1024 each.

The texts for Google's forms are in `docs/drafts`.

## Checks

| What | Command |
|---|---|
| Types, tests, lint | `pnpm typecheck`, `pnpm test`, `pnpm lint` |
| Phone's delivery code against the real server | `pnpm --filter @awaz/shared test:live` |
| Server | `uv run pytest`, `uv run ruff check .` in `services/api` |
| Android module | `gradlew :awaz-native:testDebugUnitTest` in `apps/mobile/android`, after `npx expo prebuild` |
| Both server images, started together | `sh deploy/try.sh`, needs Docker |
| Many pages open at once | `uv run python tools/load.py` in `services/api` |
| Recogniser's accuracy | `docs/speech.md` |
