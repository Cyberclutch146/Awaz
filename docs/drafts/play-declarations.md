# Google Play: SMS permission and background service

> **DRAFT for the owner to check.** Google decides case by case. The pages to read first: [SMS and call log](https://support.google.com/googleplay/android-developer/answer/10208820?hl=en), [foreground services](https://support.google.com/googleplay/android-developer/answer/13392821?hl=en).

## `SEND_SMS`

**Use:** physical safety and emergency alerts, to send SMS.

**Core purpose of the app:** Awaz lets a person whose speech is hard to understand ask for help in an emergency. They press SOS, say a few recorded words or tap pictures, check the message and press Send.

**Why this permission:** the person may be unable to use their hands well, may be alone, and may have no internet. After one press Awaz sends the message to the contacts they chose beforehand. Opening the messages app instead asks for several more precise presses for every contact, which is what these people cannot do. SMS also works where there is no internet.

**What it does not do:** it reads no SMS and no call log and asks for no such permission. It writes only to numbers the person typed in, only about an emergency they started, and never for advertising. It never texts 112 by itself.

**If Google refuses:** build with `EXPO_PUBLIC_SMS=hand` (`docs/run.md`, step 5). That build does not have the permission.

## Foreground service, type `specialUse`

**What it does:** keeps trying to send the person's emergency messages, and receives the answers, while a phone call covers the app or the screen is off.

**When it starts and stops:** only when the person asks for help. It stops when the emergency is over and everyone has been told, and after three hours in any case. A notification shows all the while.

**Why no other type fits:** it is not a call, not media, not a data copy that may wait. Put off by minutes, a call for help is worthless.

**Why not scheduled work:** Android may delay that when the battery is saved, which is when phones are often used in an emergency.

**The video** (the owner films it, with a test build and a teammate's number, never with 112): press SOS, choose a picture, Send; the call to the teammate covers the app; show the notification; come back, and show the message as sent; end it, and show that the notification is gone.

## `CALL_PHONE` and `RECORD_AUDIO`

If asked: calls go to the person's own contacts after Send, with 8 seconds to stop them, and emergency numbers are refused in the code. The microphone is open only on the listening and recording screens.
