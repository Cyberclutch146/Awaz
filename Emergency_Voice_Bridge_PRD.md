# Emergency Voice Bridge — Product Requirements Document

| Field | Value |
|---|---|
| Product | Emergency Voice Bridge (working name; final name to be chosen) |
| Document type | Product Requirements Document (PRD) and build guide |
| Version | 1.0 (draft for hackathon build) |
| Date | 8 December 2026 |
| Owner | Swagata (RCCIIT, Kolkata) |
| Primary platform | Android phone app + web dispatcher console + Python ML service |
| Primary users | Adults with severe speech disabilities (dysarthria, apraxia of speech, speech loss after stroke) |
| Status | Ready to build. Section 6 lists constraints to verify in the first four hours. |

> **How to use this file with Claude Code.** Put this file at the root of an empty repo as `PRD.md`. Section 15 gives the repo layout and Section 19 gives the build order, written as prompts you can hand to Claude Code one at a time. Diagrams are written in Mermaid and render on GitHub. The PDF version of this document contains the same content plus rendered charts.

---

## Table of contents

1. One-line summary
2. The problem
3. Users and personas
4. Goals, non-goals and success metrics
5. Competitive landscape
6. Hard constraints found in research (read before building)
7. Solution overview
8. Functional requirements
9. Non-functional requirements
10. System architecture
11. Machine learning design
12. Emergency flow, incident lifecycle and channel logic
13. Data model and API
14. Technology stack
15. Repository layout
16. Hackathon fit analysis
17. 36-hour build plan and demo script
18. Risks, ethics, privacy and legal
19. Build order for Claude Code
20. Future scope
21. Appendices (phrase set, message templates, evaluation protocol)
22. References

---

## 1. One-line summary

**Emergency Voice Bridge is an Android app that lets a person whose speech is hard to understand report an emergency in seconds: it learns their own voice, turns a few spoken words into a clear structured emergency message, and delivers it to 112 and to their family by every channel that works.**

The one sentence a judge should repeat afterwards: *"It is an interpreter for people whose voice a 112 operator can't understand."*

---

## 2. The problem

### 2.1 The moment that fails

A 58-year-old man in Kolkata had a stroke two years ago. His speech is now slurred (dysarthria). His family understands him; strangers usually do not. One afternoon he is alone at home and feels chest pain. He dials 112. The call-taker hears sounds they cannot interpret, asks him to repeat, follows a script, and may assume he is drunk or that the call is a prank. Every second spent on "sorry, can you repeat that?" is a second without an ambulance.

This is the gap the product closes. It is not a convenience problem. When the person is alone, **no human is available to speak for them**, and the existing channels assume either a clear voice or fast, accurate typing.

### 2.2 Why existing channels are not enough

| Channel | What it assumes | Why it fails this user |
|---|---|---|
| Voice call to 112 | Caller can be understood by an untrained listener | Dysarthric speech is often unintelligible to strangers |
| SMS to 112 | Caller can type a full description quickly | Motor impairment (stroke, CP, Parkinson's, ALS) makes fast typing hard; stress makes it worse |
| 112 India app panic button | A one-tap alert is enough | Sends identity and location but no description of *what* is wrong |
| Family member makes the call | Someone is present | Fails exactly when the person is alone |
| Generic speech-to-text | Typical speech | Standard speech recognition performs poorly on dysarthric speech |

### 2.3 Evidence

- **Population.** India's 2011 Census counted 1,998,692 people with a speech disability, out of 26.8 million people with any disability [R1]. This is an undercount of the target group, because many people with dysarthria from stroke, Parkinson's or cerebral palsy are recorded under movement or multiple disability.
- **New cases every year.** A systematic review of Indian studies found crude stroke incidence between 108 and 172 per 100,000 people per year [R2]. Aphasia persists in 21–38% of stroke survivors [R3], and dysarthria is a separate, common consequence.
- **Emergency calls with communication problems are common.** A study of UK 999 ambulance calls found that more than a quarter had communication problems, with unclear or slurred speech as one recorded category [R9].
- **People with difficult-to-understand speech struggle with phone services.** A 2024 study found that speech recognition works less well for them, that phone operators are constrained by scripts, and that many rely on family to make calls [R8].
- **India's 112 system is expanding its channels.** ERSS-112 is described by the Ministry of Home Affairs as receiving distress signals over ten channels, including voice, SMS, SOS, email, web request, chatbot, WhatsApp and IoT signals [R4]. West Bengal launched ERSS-112 statewide on 10 October 2026 [R6]. This creates a realistic integration path for a structured, text-first emergency report.
- **Response time matters in Bengal specifically.** At the launch, the Chief Minister said the West Bengal Police average emergency response time was about 90 minutes, against 10–15 minutes for Kolkata Police [R6]. A report that is understood on the first attempt removes one avoidable source of delay.

### 2.4 Problem statement (for the pitch slide)

> People with severe speech disabilities in India cannot reliably report an emergency by voice, and often cannot type one quickly. When they are alone, nobody can speak for them. There is no tool that understands *their* voice and turns it into a report that 112 can act on.

---

## 3. Users and personas

### 3.1 Primary user

Adults (18+) with a **motor speech disability** who can hear and understand normally but are hard to understand when they speak:

- dysarthria after stroke or traumatic brain injury
- dysarthria from cerebral palsy
- hypokinetic dysarthria from Parkinson's disease
- progressive dysarthria from ALS / motor neurone disease (also benefits from voice banking)
- apraxia of speech

**Important design fact:** most of these users **hear and understand normally**. The problem is output, not input. The app therefore does not need to transcribe the operator; it needs to give the user a fast way to *answer*.

Out of scope for version 1: users who are Deaf (different needs; text and sign-language channels), and users with severe cognitive impairment who cannot confirm a message.

### 3.2 Personas

**P1 — Arun Mukherjee, 58, Behala, Kolkata (primary).** Post-stroke dysarthria and right-hand weakness. Speaks Bengali and some English. Wife works day shifts, so he is alone from 9 am to 6 pm. Uses a mid-range Android phone with large text. Can say short words and phrases slowly; family understands about 80%, strangers about 20%. Fear: "If something happens during the day, nobody will understand me on the phone."

**P2 — Rina Das, 24, Salt Lake (primary).** Cerebral palsy with spastic dysarthria. College graduate, uses a phone well with one hand but types slowly. Commutes alone. Fear: being unable to explain an accident or harassment to the police.

**P3 — Mitali Mukherjee, 52 (caregiver).** Arun's wife. Wants to know immediately if something happens, where he is, and what he said. Will call 112 on his behalf if needed.

**P4 — 112 call-taker (recipient).** Handles hundreds of calls a shift, follows a protocol, needs the core facts (what, where, who, how many, conscious, breathing) in the first seconds. Does not install anything; must receive the report through channels ERSS already accepts.

### 3.3 User stories

| ID | As a… | I want to… | So that… |
|---|---|---|---|
| US-1 | Person with dysarthria | train the app on my voice once, while I am well | it understands me in an emergency |
| US-2 | Person with dysarthria | start an emergency with one large button from the lock screen | I don't waste time unlocking and navigating |
| US-3 | Person with dysarthria | say two or three words like "chest… pain… alone" | the app builds a full emergency message for me |
| US-4 | Person with dysarthria | see and hear what the app understood and confirm with one tap | a wrong message is never sent |
| US-5 | Person with dysarthria | answer the operator's questions with big Yes / No / Repeat buttons | I can take part in the conversation |
| US-6 | Caregiver | get a call, SMS and live location within seconds | I can come or call 112 for them |
| US-7 | Caregiver | see a live page with what was said and what was sent | I can give accurate information to responders |
| US-8 | Dispatcher (simulated in demo; real via ERSS integration later) | receive a structured report with location, emergency type and medical notes | I can dispatch without a back-and-forth |
| US-9 | Person with dysarthria | use the app with no internet | it still works in a weak-signal area |

---

## 4. Goals, non-goals and success metrics

### 4.1 Goals

1. Turn the user's own unclear speech into a correct, structured emergency report **in under 20 seconds** from button press to "help requested".
2. Deliver that report through **at least two independent channels** (SMS to 112 and caregiver relay) so one failure does not stop help.
3. Never send a report the user has not confirmed (except in an explicit, opt-in "no response" escalation).
4. Work for Bengali, Hindi and English speakers (English and Bengali in the hackathon build).
5. Keep sensitive voice and health data on the device by default.

### 4.2 Non-goals (version 1)

- Not a general conversation app (Project Relate and Voiceitt already cover everyday communication).
- Not a medical device. It does not diagnose stroke or give medical advice.
- Not a replacement for 112. It is a way to reach 112.
- No full-duplex speech translation of the operator's voice.
- No iOS build in the hackathon (iOS is in future scope because of an API advantage; see Section 6).

### 4.3 Success metrics

| Metric | Hackathon target | Pilot target | How measured |
|---|---|---|---|
| Emergency-phrase recognition accuracy (closed set of 25 phrases, user's own voice) | ≥ 85% top-1, ≥ 95% top-3 | ≥ 92% top-1 | Held-out recordings, Section 21.3 |
| Open-vocabulary word error rate after personalisation (Tier 2) | Show a clear drop versus base model on a public dataset speaker | ≤ 20% WER | TORGO / UA-Speech held-out speaker, then consenting users |
| Time from trigger to message confirmed | ≤ 15 s median in demo | ≤ 20 s p90 | App telemetry (local) |
| Time from confirm to SMS sent and caregiver call started | ≤ 5 s | ≤ 8 s p90 | Server and app logs |
| Messages sent without user confirmation | 0 | 0 (except opt-in escalation) | Audit log |
| False trigger rate | n/a | < 1 per user-month | Pilot logs |
| Caregiver acknowledgement time | Demo only | median < 2 min | Relay call DTMF / app ack |
| Accessibility | Passes TalkBack walkthrough; touch targets ≥ 48 dp | WCAG 2.2 AA equivalent for mobile | Manual audit |

---

## 5. Competitive landscape

### 5.1 Who else is working on this

| Product | What it does | Strength | Gap for our user |
|---|---|---|---|
| **Google Project Relate** | Personal speech model for non-standard speech; Listen (live captions), Repeat (speaks your words in a clear voice), Assistant | Strong personalised recognition | Not currently accepting new sign-ups; English only; needs 500 recorded phrases; not emergency-specific [R10] |
| **Voiceitt** | Speech recognition for non-standard speech, translates to standard speech | Learns the user's speech; works best for mild to moderate impairment, claims up to three times better recognition than standard tools [R11] | Paid (USD 499.99/year via reseller) [R11]; English; not built for emergencies or 112 |
| **Apple Live Speech + Personal Voice** | Type text and have it spoken during phone and FaceTime calls; Personal Voice clones your voice from 15 minutes of audio [R12] | Built into iPhone; works inside phone calls | Requires typing; no recognition of the user's speech; no emergency structure |
| **accesSOS** (US nonprofit) | Icon-based app that turns a request into a voice call to 911 | Emergency-specific; converts text into a dispatcher call [R13] | US only; no speech input; icon-only |
| **Rylo (formerly Nagish)** | AI captioning and type-to-talk for phone calls; FCC-certified automated relay in the US [R14] | Production-grade call relay | US only; type-to-talk, not speech-to-speech for dysarthria |
| **Avaz AAC** | Picture and text communication app, made in India, Indian-language phrase banks [R15] | Indian languages; trusted by special educators | No speech recognition; not emergency-specific; paid |
| **112 India app (C-DAC / MHA)** | Panic alert with user details and location, generated call to 112, alerts emergency contacts and volunteers [R5] | Official; already connected to ERSS | No way to describe the emergency for someone who can't speak clearly |

### 5.2 Capability matrix

Legend: ● yes · ◐ partial · ○ no · ? not verified

| Capability | Relate | Voiceitt | Apple Live Speech | accesSOS | Rylo | Avaz | 112 India | **Emergency Voice Bridge** |
|---|---|---|---|---|---|---|---|---|
| Learns the user's own voice | ● | ● | ○ | ○ | ○ | ○ | ○ | **●** |
| Built for emergencies | ○ | ○ | ○ | ● | ○ | ○ | ● | **●** |
| Reaches emergency services | ○ | ○ | ◐ | ● | ◐ | ○ | ● | **◐ → ●** (SMS + relay now; ERSS integration later) |
| Works in India with 112 | ◐ | ? | ◐ | ○ | ○ | ○ | ● | **●** |
| Indian languages | ○ | ○ | ○ | ○ | ○ | ● | ○ | **◐** (EN + BN in MVP, HI next) |
| Structured dispatcher report | ○ | ○ | ○ | ● | ○ | ○ | ◐ | **●** |
| Works with weak or no internet | ◐ | ? | ● | ○ | ○ | ● | ○ | **◐** (on-device recogniser + native SMS) |
| Free for the user | ● | ○ | ● | ● | ● | ○ | ● | **●** |

### 5.3 Differentiation (the pitch in three points)

1. **Only tool that combines a personal speech model with emergency dispatch.** Relate and Voiceitt understand the voice but stop there; accesSOS and 112 India reach dispatch but cannot understand the voice.
2. **Built for India's 112.** It uses channels ERSS already accepts (SMS, and later chatbot / WhatsApp / web request), Indian languages, and works on cheap Android phones with weak data.
3. **Safe by design.** Structured slots instead of free text, mandatory confirmation, the raw recognition shown next to the interpreted message, and every claim traced to what the user actually said.

### 5.4 Prior hackathon signal

Projects in this space do win. A student team won "Best Hack for Social Good" at Columbia DevFest with an app that let speech- or hearing-impaired people make phone calls through text-to-speech and speech-to-text; that project became Nagish (now Rylo) [R31]. In Google's Gemma 3n Impact Challenge, third place went to a project that fine-tuned a model to turn pictograms into richer expressions for a user with cerebral palsy [R31]. Judges reward accessibility projects that are personal, technically real and demonstrably working.

---

## 6. Hard constraints found in research (read before building)

These findings change the architecture. Verify C1–C3 on your own phone in the first four hours (Section 17).

| # | Constraint | Evidence | Design consequence |
|---|---|---|---|
| C1 | **A normal Android app cannot inject audio into a cellular call.** The APIs that do this (`getCallUplinkInjectionAudioTrack`, `isPstnCallAudioInterceptable`) require `CALL_AUDIO_INTERCEPTION`, a system-level permission [R16]. Developers report it is not possible without root [R16]. | [R16] | Do not make "the app speaks directly into a 112 call" the core feature on Android. Treat speakerphone playback as an experiment only. |
| C2 | **Playing TTS through the speaker during a call is unreliable.** The phone's own echo cancellation is designed to remove speaker sound from the microphone signal. | Engineering reasoning; forum reports say it "works but not very well" | Speakerphone loop is P1 and experimental. The demo must not depend on it. |
| C3 | **Apps cannot record call audio**, so the app cannot transcribe the operator. | `VOICE_DOWNLINK` / `VOICE_CALL` sources require `CAPTURE_AUDIO_OUTPUT`, which is reserved for system components [R16] | Not needed: most users hear normally. Give them big quick-reply buttons instead. |
| C4 | **iOS has a supported API for this.** `AVSpeechSynthesizer.mixToTelephonyUplink` sends synthesised speech to an active call [R17]. | [R17] | iOS build is a strong future option. Verify it works on cellular calls (not only VoIP / CallKit) before relying on it. |
| C5 | **Internet (VoIP) calls to 112 are not a supported route in India.** TRAI has recommended that internet telephony providers be encouraged, not required, to offer emergency calling, and that users be told about the limitation [R18]. | [R18] | Do not try to call 112 from a cloud telephony provider. Use the user's own SIM for anything sent to 112. |
| C6 | **Bulk / application SMS in India needs DLT registration** (entity, sender ID and approved templates) [R19]. | [R19] | Send the SMS to 112 **from the user's own SIM** (`SmsManager`), not from a cloud SMS API. Use cloud voice/SMS only for caregiver relay, after DLT registration or with a provider that handles it. |
| C7 | **`SEND_SMS` and `CALL_PHONE` are restricted on Google Play.** Apps generally need to qualify for an exception. | Google Play SMS & Call Log policy (verify current exceptions) | Hackathon: sideload the APK. Before Play release: check the emergency/safety exception, or fall back to a pre-filled SMS intent that the user sends with one tap. |
| C8 | **Never place test calls or send test SMS to the real 112.** | Common sense and law | All demos use a "simulated 112" number (a teammate's phone) set in a debug build flag. |

### 6.1 Resulting delivery strategy: "fan-out, text first"

Because a voice call to 112 cannot carry the app's speech reliably on Android, the product sends the **same structured report over several channels at once**, ranked by reliability:

1. **SMS to 112 from the user's SIM** (works on any network, no data needed; ERSS accepts SMS).
2. **Caregiver relay**: push notification, SMS and an automated voice call (Exotel) that reads the report aloud and asks the caregiver to press 1 to confirm. The caregiver, a fluent speaker, can then call 112.
3. **Live incident page** (web link included in every message) with location, medical card, what the user said and the interpreted message.
4. **Voice call to 112** placed by the app on speakerphone, with quick-reply buttons and an *experimental* TTS loop (Android) or uplink TTS (iOS, future).
5. **Future: direct ERSS integration** through the chatbot / WhatsApp / web-request channels ERSS 2.0 already lists [R4][R7], via a C-DAC partnership.

---

## 7. Solution overview

### 7.1 Product principles

1. **Seconds matter.** Every screen in the emergency flow has one primary action and a large target.
2. **Understand the person, not the average speaker.** Personalisation is the core ML contribution.
3. **Interpret, never invent.** The app may only state facts the user said, confirmed or set in their profile. Unknown means "unknown".
4. **Confirm before sending.** The user sees and hears the message and taps Send. One exception: an opt-in timer escalation if the user stops responding.
5. **Text first, voice second.** Structured text travels reliably; voice is a bonus channel.
6. **Offline by default.** Recognition, composition and SMS work with no internet.
7. **Accessible everywhere.** Large targets, high contrast, TalkBack labels, switch access, one-handed use.

### 7.2 Core experiences

**A. Setup (once, while well, about 15–25 minutes, can be split across days)**
1. Profile: name, age, home address, languages, emergency contacts.
2. Medical card: conditions, medicines (for example, blood thinners), allergies, blood group, doctor. Optional and stored on device.
3. Voice enrolment: record 25 emergency phrases × 5 repetitions (Appendix A), with a caregiver able to help.
4. Optional: record 100–300 free sentences to unlock open-vocabulary recognition (Tier 2).
5. Pre-render: the app synthesises and caches audio for the user's name, address and medical summary, so they can be played with no internet.
6. Practice mode: a simulated emergency with a fake dispatcher.

**B. Emergency (target under 20 seconds)**
1. **Trigger:** large SOS button in the app, a home-screen widget, a lock-screen shortcut / Quick Settings tile, or a shake gesture (opt-in).
2. **Speak:** the app listens and shows live candidates. The user says up to three short phrases, for example "chest pain… alone".
3. **Confirm:** the screen shows the interpreted message in large text and speaks it. Buttons: **Send**, **Change**, **Cancel**. If recognition confidence is low, the top three candidates and a picture grid appear.
4. **Send:** fan-out (Section 6.1). The screen shows each channel's status.
5. **Stay connected:** quick-reply buttons (Yes, No, I don't know, Repeat my message, I can't breathe, Send help faster) that work inside the call (speaker) and on the incident page chat.
6. **Escalate:** if the user does not respond for a set time, the app resends with "person not responding" (opt-in).

**C. Caregiver**
- Receives push, SMS and an automated call reading the report. Presses 1 to acknowledge.
- Opens the live incident page: map, message, timeline, what the person said, and a button to call 112 with the report on screen to read out.

**D. Dispatcher console (demo stand-in for ERSS)**
- Web console that receives the structured report, shows the map and medical card, and lets the dispatcher type questions. The user's phone reads each question aloud and shows Yes / No / Other buttons. This demonstrates what a real ERSS chatbot or web channel integration would look like.

---

## 8. Functional requirements

Priority: **P0** = must exist in the hackathon demo · **P1** = should exist if time allows · **P2** = after the hackathon.

### 8.1 Onboarding and profile

| ID | Requirement | Priority |
|---|---|---|
| FR-1 | Create a profile with name, age, sex, home address, preferred language(s) | P0 |
| FR-2 | Add up to 5 emergency contacts with name, relation, phone, language | P0 |
| FR-3 | Medical card: conditions, medicines, allergies, blood group, doctor, notes; each field optional | P0 |
| FR-4 | Consent screens in plain language for voice data, health data, location and sending messages | P0 |
| FR-5 | Caregiver-assisted mode: a second person can drive setup screens while the user records | P1 |
| FR-6 | Import profile from a QR code generated by the caregiver web page | P2 |

### 8.2 Voice enrolment and personalisation

| ID | Requirement | Priority |
|---|---|---|
| FR-10 | Guided recording of the emergency phrase set (Appendix A), 5 takes each, with a visual level meter and automatic silence trimming | P0 |
| FR-11 | Quality checks per take: too quiet, clipped, too short, background noise; ask to re-record | P0 |
| FR-12 | Allow users to add their own phrases (for example, a medicine name or a neighbour's name) | P1 |
| FR-13 | Build the Tier 1 personal phrase model within 60 s of finishing enrolment | P0 |
| FR-14 | Show a "how well I understand you" score per phrase and suggest re-recording weak ones | P1 |
| FR-15 | Optional free-sentence enrolment (100–300 sentences) and server fine-tuning of Tier 2 open ASR | P1 (show results on a public dataset in the demo) |
| FR-16 | Continuous learning: when the user corrects a recognition, store the audio with the correct label and retrain Tier 1 | P1 |
| FR-17 | Re-enrolment reminders for progressive conditions (for example, every 3 months for ALS) | P2 |

### 8.3 Triggering an emergency

| ID | Requirement | Priority |
|---|---|---|
| FR-20 | Full-screen SOS button on app open | P0 |
| FR-21 | Home-screen widget that opens straight into listening | P0 |
| FR-22 | Quick Settings tile and lock-screen launch | P1 |
| FR-23 | Shake-to-trigger (opt-in, with 5 s cancel window) | P2 |
| FR-24 | Fall detection from accelerometer (opt-in) | P2 |
| FR-25 | Wear OS / smartwatch trigger | P2 |

### 8.4 Recognition and confirmation

| ID | Requirement | Priority |
|---|---|---|
| FR-30 | Voice activity detection; up to 3 utterances, each up to 4 s, in a single listening session | P0 |
| FR-31 | Tier 1 closed-set recognition returns top-3 phrases with calibrated confidence per utterance | P0 |
| FR-32 | If top-1 confidence ≥ threshold (default 0.75), preselect it; otherwise show top-3 as large buttons | P0 |
| FR-33 | Picture grid fallback (12 emergency icons) always one tap away | P0 |
| FR-34 | Tier 2 open-vocabulary transcript shown as "I also heard: …" when available | P1 |
| FR-35 | Confirmation screen shows: interpreted message (large), the recognised phrases (small, labelled "what I heard"), and Send / Change / Cancel | P0 |
| FR-36 | The confirmation message is also spoken aloud | P0 |
| FR-37 | Cancel within 10 s after Send recalls queued (not yet sent) messages and sends "false alarm" to channels already reached | P1 |

### 8.5 Message composition

| ID | Requirement | Priority |
|---|---|---|
| FR-40 | Slot filler maps recognised phrases + profile + location to the report schema (Section 11.5) | P0 |
| FR-41 | Deterministic templates render the schema into English and Bengali (Hindi P1); no free-form generation in what is sent | P0 |
| FR-42 | Optional LLM step only for mapping open-vocabulary transcripts to slots, validated against the schema; any slot without evidence stays "unknown" | P1 |
| FR-43 | SMS version ≤ 300 characters core + incident link; long version for the incident page | P0 |
| FR-44 | Every sent message includes the line "Sent by an assistive app for a person with a speech disability" | P0 |

### 8.6 Delivery channels

| ID | Requirement | Priority |
|---|---|---|
| FR-50 | Send SMS to the configured emergency number from the user's SIM; in debug builds this number is a "simulated 112" | P0 |
| FR-51 | Caregiver fan-out: push (FCM) + SMS + automated voice call reading the report (Exotel or Twilio), with press-1 acknowledgement | P0 (push + call), P1 (SMS) |
| FR-52 | Create a live incident page (unguessable URL) with map, report, timeline and chat | P0 |
| FR-53 | Place a voice call to the emergency number on speakerphone, show quick-reply buttons | P1 |
| FR-54 | Experimental: play TTS of the report through the speaker during the call (measure intelligibility at the far end) | P1 (experiment) |
| FR-55 | Retry policy per channel with exponential backoff; local queue survives app restart | P0 |
| FR-56 | Location: last known fix immediately, then refine for up to 30 s and send an update if accuracy improves by > 50 m | P0 |
| FR-57 | ERSS integration adapter (chatbot / WhatsApp / web request) behind a feature flag | P2 |

### 8.7 During the incident

| ID | Requirement | Priority |
|---|---|---|
| FR-60 | Quick replies: Yes, No, I don't know, Repeat my message, I can't breathe, I'm bleeding, Send help faster, I'm OK now | P0 |
| FR-61 | Quick replies post to the incident chat and, if a call is active, are spoken through the speaker | P0 (chat), P1 (speaker) |
| FR-62 | Dispatcher / caregiver text questions arrive on the phone, are read aloud and show Yes / No buttons | P0 |
| FR-63 | No-response escalation timer (opt-in): after N seconds of no interaction, send "person not responding" update | P1 |
| FR-64 | Close incident: by user ("I'm OK now" + confirm), caregiver or dispatcher | P0 |

### 8.8 Caregiver web and dispatcher console

| ID | Requirement | Priority |
|---|---|---|
| FR-70 | Caregiver page: map, report, medical card, timeline, chat, "call 112" button with script to read | P0 |
| FR-71 | Dispatcher console (demo): incident queue, report card in ERSS-style fields, map, chat | P0 |
| FR-72 | Caregiver can view and edit the user's profile and contacts with the user's permission | P2 |

### 8.9 Practice, history and settings

| ID | Requirement | Priority |
|---|---|---|
| FR-80 | Practice mode with fake dispatcher; never sends real messages | P0 |
| FR-81 | Incident history on device with export | P1 |
| FR-82 | Settings: emergency number (112 by default), languages, voice, speech rate, confidence threshold, escalation timer | P0 |

---

## 9. Non-functional requirements

| Area | Requirement |
|---|---|
| **Latency** | Tier 1 recognition ≤ 1.5 s after end of utterance on a mid-range phone (on-device) or ≤ 2.5 s via server; compose ≤ 300 ms; confirm-to-SMS-sent ≤ 3 s; caregiver call initiated ≤ 5 s |
| **Reliability** | Emergency flow must work with: no internet (SMS + on-device recognition + cached audio), no GPS fix (last known + home address), app killed (foreground service during incident) |
| **Accessibility** | Touch targets ≥ 48 × 48 dp (primary buttons ≥ 96 dp tall); contrast ≥ 4.5:1 for text, ≥ 3:1 for UI; TalkBack labels on every control; switch-access support; no time-limited interactions without a way to extend; font scaling to 200% |
| **Privacy** | Voice recordings and medical card stored encrypted on device; server receives audio only for Tier 2 training with explicit consent; data deletion in one tap; India's Digital Personal Data Protection Act, 2023 treated as the baseline |
| **Security** | Incident links are unguessable (128-bit), expire 24 h after close; caregiver accounts via phone OTP; all traffic TLS; secrets never on device |
| **Battery** | No always-on microphone; listening only after a trigger; location only during incidents |
| **Device support** | Android 9+ (API 28+), 3 GB RAM, ARM64; tested on one low-end and one mid-range phone |
| **Languages** | UI and templates: English + Bengali (MVP), Hindi (P1); recognition is language-agnostic for Tier 1 because it matches the user's own recordings |
| **Observability** | Local event log per incident; server logs without audio or health data; channel delivery receipts |

---

## 10. System architecture

### 10.1 Architecture diagram

```mermaid
flowchart LR
  subgraph Phone["Android app (React Native + Kotlin modules)"]
    UI["Emergency UI<br/>SOS, confirm, quick replies"]
    REC["Audio capture<br/>+ VAD"]
    T1["Tier 1 recogniser<br/>(on-device ONNX)"]
    SLOT["Slot filler<br/>+ templates"]
    TTS["Text-to-speech<br/>+ cached audio"]
    Q["Delivery queue<br/>(retry, offline)"]
    SMS["Native SMS<br/>(user SIM)"]
    CALL["Native call<br/>(speakerphone)"]
    LOC["Location"]
    STORE[("Encrypted local store<br/>profile, medical card,<br/>recordings, models")]
  end

  subgraph Cloud["Backend"]
    API["FastAPI gateway"]
    ML["ML service<br/>Tier 1 training, Tier 2 ASR,<br/>LoRA fine-tuning"]
    RT[("Firebase Firestore<br/>incidents, chat")]
    FCM["Firebase Cloud Messaging"]
    RELAY["Relay worker<br/>Exotel / Twilio voice"]
  end

  subgraph Web["Next.js web"]
    CG["Caregiver page"]
    DC["Dispatcher console<br/>(ERSS stand-in)"]
  end

  ERSS["112 / ERSS<br/>(SMS today,<br/>chatbot/WhatsApp later)"]
  CGPHONE["Caregiver phone"]

  UI --> REC --> T1 --> SLOT --> UI
  SLOT --> TTS
  UI --> Q
  Q --> SMS --> ERSS
  Q --> CALL --> ERSS
  Q --> API
  LOC --> SLOT
  STORE --- T1
  STORE --- SLOT
  API --> RT
  API --> ML
  API --> RELAY --> CGPHONE
  RT --> FCM --> CGPHONE
  RT <--> CG
  RT <--> DC
  RT <--> UI
```

### 10.2 Component responsibilities

| Component | Responsibility | Tech |
|---|---|---|
| Emergency UI | SOS, listening, confirmation, channel status, quick replies | React Native (Expo dev build), large-target design system |
| Audio capture + VAD | 16 kHz mono PCM, Silero VAD or sherpa-onnx VAD, max 3 × 4 s utterances | Kotlin native module or `react-native-sherpa-onnx` |
| Tier 1 recogniser | Few-shot classifier over the user's enrolled phrases | ONNX Runtime Mobile; SSL encoder + prototype classifier + DTW (Section 11) |
| Slot filler + templates | Map phrases to schema, render EN/BN/HI messages | TypeScript, pure functions, unit tested |
| TTS | Speak confirmations and quick replies; cache profile audio | Android system TTS offline; Indic Parler-TTS on server for pre-rendered Bengali/Hindi clips |
| Delivery queue | Persist, send, retry, record receipts | Kotlin `WorkManager` + foreground service during incident |
| Native SMS / call | Send SMS from SIM; place call; speakerphone | Kotlin module: `SmsManager`, `ACTION_CALL`, `AudioManager` |
| FastAPI gateway | Auth, incident creation, relay, ML endpoints | Python 3.11, FastAPI, Pydantic |
| ML service | Train Tier 1 prototypes (server fallback), Tier 2 Whisper LoRA, evaluation | PyTorch, Hugging Face Transformers + PEFT, onnxruntime |
| Realtime store | Incidents, timeline, chat | Firebase Firestore + Auth (phone OTP) |
| Relay worker | Automated voice call to caregiver with TTS + DTMF ack | Exotel (India) or Twilio (trial) |
| Web | Caregiver page, dispatcher console | Next.js 15, Tailwind, Leaflet / OpenStreetMap |

---

## 11. Machine learning design

### 11.1 Why ML is essential (judge question #1)

A generic speech recogniser fails on dysarthric speech; that is the starting problem. The system has to (a) learn one person's speech from very little data, (b) know when it is unsure, and (c) turn fragments into a complete, correct report. Each of those is an ML task, and removing any of them breaks the product.

### 11.2 Three-tier recognition strategy

```mermaid
flowchart TD
  A["Utterance audio<br/>16 kHz, ≤ 4 s"] --> B["VAD + trim + loudness normalise"]
  B --> C["Tier 1: closed-set personal phrase recogniser<br/>(25–40 enrolled phrases)"]
  B --> D["Tier 2: open-vocabulary ASR<br/>Whisper + per-user LoRA (server)"]
  C --> E{"Top-1 confidence ≥ 0.75?"}
  E -- yes --> F["Preselect phrase"]
  E -- no --> G["Show top-3 + picture grid<br/>(Tier 3: AAC fallback)"]
  D --> H["Transcript + word confidences"]
  H --> I["Slot extraction<br/>(rules first, LLM optional, schema-validated)"]
  F --> J["Slot filler"]
  G --> J
  I --> J
  J --> K["Report JSON"]
  K --> L["Deterministic templates<br/>EN / BN / HI"]
  L --> M["User confirmation"]
```

| Tier | What it recognises | Data needed | Where it runs | Why |
|---|---|---|---|---|
| **Tier 1** (P0) | A closed set of 25–40 emergency phrases the user recorded | 5 takes per phrase (≈ 2–3 minutes of speech) | On-device (server fallback in hackathon if needed) | Works with very little data, fast, offline, language-independent because it matches the user's own recordings |
| **Tier 2** (P1) | Open vocabulary (anything the user says) | 100–800 sentences of the user's speech | Server GPU for training and inference | Handles situations not covered by phrases; strong research evidence that per-user fine-tuning works (11.8) |
| **Tier 3** (P0) | Nothing to recognise; user taps icons | None | On-device | Guaranteed fallback for severe impairment or noisy settings |

### 11.3 Tier 1 — few-shot personal phrase recogniser

**Approach:** template matching on self-supervised speech features, combined with a prototype classifier. This is a well-known pattern for speaker-dependent isolated-word recognition and needs no GPU.

1. **Feature extractor (frozen):** a small self-supervised speech encoder exported to ONNX.
   - Default: `facebook/wav2vec2-base` or `microsoft/wavlm-base-plus`, take a middle transformer layer (layers 6–9 often carry the most phonetic information; choose by validation).
   - Lighter option: Whisper-tiny / base encoder.
   - For Bengali speakers, try `ai4bharat/indicwav2vec` features as an ablation.
2. **Two scorers per enrolled phrase:**
   - **DTW distance** between the utterance's frame features and each of the 5 enrolled takes (cosine distance, Sakoe–Chiba band 20%). Score = mean of the best 3.
   - **Prototype similarity:** mean-pooled embedding of the utterance against the mean (prototype) of that phrase's takes, cosine similarity.
3. **Fusion and calibration:** z-normalise both scores per user, combine with a weighted sum (weights tuned on leave-one-take-out), then apply temperature scaling so the softmax over phrases is calibrated. Report top-3 with probabilities.
4. **Open-set rejection:** if the best score is below a per-user threshold learned during enrolment (from distances between takes of the *same* phrase), return "not sure" and show the grid.
5. **Online learning:** every user correction appends a new take to that phrase (cap 15 takes; drop the oldest beyond that).

**Why not train a neural classifier end to end?** With 5 examples per class, DTW + prototypes are more stable, need no training run, and update instantly when a new take is added.

**Model size target:** ≤ 100 MB encoder (int8 quantised), ≤ 1.5 s total on a mid-range phone for a 3 s utterance.

### 11.4 Tier 2 — personalised open-vocabulary ASR

- **Base models:** `openai/whisper-small` or `whisper-medium` (English); `ai4bharat/IndicConformer` for Bengali / Hindi baseline [R26]. IndicWhisper (Vistaar) is an alternative.
- **Personalisation:** fine-tune per user. Evidence:
  - Fine-tuning Whisper with LoRA on 765 sentences from one speaker cut WER from 49.2% to 17.0% (medium) and from 30.4% to 12.4% (large-v3) [R20].
  - A Hungarian case study cut character error rate from 36–51% to 7.3% using a few minutes of the speaker's speech plus synthetic data [R21].
  - A 2026 case study found rank-8 LoRA performed 15–39% (relative) worse than full fine-tuning for the same data [R22]. **Plan:** start with LoRA (cheap, fits a free T4 GPU); if WER plateaus, try higher LoRA rank or partial fine-tuning of encoder layers.
- **Data augmentation:** speed perturbation (0.9×, 1.1×), noise and room impulse responses, and optionally synthetic dysarthric speech (research shows gains but quality varies; keep as P2).
- **Decoding constraints:** bias decoding towards the user's vocabulary (names, medicines, address words) with a prompt or hotword list.
- **Serving:** FastAPI + `faster-whisper` (CTranslate2) with the user's merged LoRA weights; cold-start the model when an incident opens.

### 11.5 From fragments to a report — slot filling, not free generation

**Report schema (v1):**

```json
{
  "schema_version": "1.0",
  "incident_id": "inc_7f3c...",
  "created_at": "2026-12-12T14:03:22+05:30",
  "person": { "name": "Arun Mukherjee", "age": 58, "sex": "male",
              "speech_disability": true, "languages": ["bn", "en"] },
  "emergency": {
    "category": "medical | fire | crime | accident | other | unknown",
    "subtypes": ["chest_pain"],
    "who": "self | other | unknown",
    "people_count": 1,
    "conscious": "yes | no | unknown",
    "breathing": "normal | difficulty | no | unknown",
    "bleeding": "yes | no | unknown",
    "alone": "yes | no | unknown",
    "danger_present": "yes | no | unknown"
  },
  "location": { "lat": 22.4989, "lon": 88.3185, "accuracy_m": 12,
                "address_hint": "Home: 14/2 Diamond Harbour Rd, Behala",
                "source": "gps | last_known | home_address" },
  "medical": { "conditions": ["previous stroke", "hypertension"],
               "medications": ["blood thinner"], "allergies": [], "blood_group": "B+" },
  "evidence": [
    { "utterance": 1, "phrase_id": "chest_pain", "confidence": 0.91, "tier": 1 },
    { "utterance": 2, "phrase_id": "alone", "confidence": 0.84, "tier": 1 }
  ],
  "user_confirmed": true,
  "contacts_notified": ["+91XXXXXXXXXX"],
  "incident_url": "https://evb.example/i/8Kq..."
}
```

**Rules:**

1. Each enrolled phrase maps to one or more slot values in a static table (`phrase_slots.json`). Example: `chest_pain → category=medical, subtypes+=chest_pain`; `alone → alone=yes`; `fire → category=fire, danger_present=yes`.
2. Profile and medical card fill `person` and `medical`.
3. Conflicts (for example, "alone" and "my husband is hurt") → keep both as evidence, set the conflicting slot to "unknown", and ask a Yes/No question on the confirmation screen.
4. **Tier 2 transcripts (P1):** a small LLM may propose slot values from the transcript using a JSON schema with `enum` fields only. The output is validated; any value without a supporting word span in the transcript is dropped. The LLM never writes the outgoing text.
5. Templates (Appendix B) render the JSON into SMS and long form. Templates are reviewed by a native speaker for each language.

This design means the message an operator receives can always be traced back to a specific recording or profile field. It also makes the system testable with ordinary unit tests.

### 11.6 Confidence, thresholds and safety

| Situation | Behaviour |
|---|---|
| Top-1 ≥ 0.75 | Preselect; user still confirms |
| 0.40 ≤ top-1 < 0.75 | Show top-3 large buttons |
| Top-1 < 0.40 or open-set reject | "I didn't catch that" + picture grid + "say it again" |
| Category unknown after 3 utterances | Send a generic "needs help, cannot speak clearly" report with location and medical card |
| No interaction for N s after trigger (opt-in) | Send generic report + "person not responding" |

Threshold defaults are tuned per user from enrolment data (leave-one-take-out) so that the false preselection rate is ≤ 5%.

### 11.7 Text-to-speech

- **Confirmations and quick replies:** Android system TTS (offline, low latency; Bengali voice availability varies by phone, so check on the demo device).
- **Pre-rendered clips:** at setup, the server renders the user's name, address, medical summary and each quick reply in each language using **Indic Parler-TTS** (supports 21 languages including Bengali, Hindi and English) [R27]; clips are cached on the phone.
- **Voice banking (P2):** for progressive conditions such as ALS, record the user's voice early and build a personal voice for the TTS.

### 11.8 Evidence chart (used in the pitch)

Word error rate before and after per-user fine-tuning of Whisper, from one published case study [R20]:

| Model | Before | After LoRA fine-tuning (765 sentences) |
|---|---|---|
| Whisper medium | 49.2% | 17.0% |
| Whisper large-v3 | 30.4% | 12.4% |

Your own demo should reproduce this *shape* on a public dataset speaker (TORGO or UA-Speech) with your own numbers.

### 11.9 Datasets

| Dataset | Content | Use | Access |
|---|---|---|---|
| **UA-Speech** | 765 isolated words per speaker, 19 speakers with dysarthria from cerebral palsy [R24] | Tier 1 evaluation (closed-set words fit perfectly) | Request from University of Illinois |
| **TORGO** | Speakers with dysarthria from CP or ALS, plus controls | Tier 1 + Tier 2 evaluation | Public download (University of Toronto) |
| **Speech Accessibility Project (SAP)** | ≈ 1,090 hours from ≈ 1,130 participants with ALS, cerebral palsy, Down syndrome, Parkinson's and stroke [R23] | Tier 2 pre-adaptation (future) | Data use agreement; check eligibility for Indian institutions |
| **SSNCE Tamil Dysarthric** | ≈ 8 hours, 20 dysarthric speakers, Tamil [R25] | Indian-language test | LDC licence |
| **Hindi Dysarthric Speech Database (HDSD)** | 60 speakers, IIT Roorkee, 2025 [R25] | Hindi test | By email request |
| **Indian English Dysarthric (AIKosh)** | 8.5 minutes, one speaker, 73 sentences [R25] | Quick smoke test with Indian accent | Open on AIKosh |
| **Your own consented recordings** | Teammates simulating slow, slurred speech (clearly labelled as simulated) + any real users with consent | Demo enrolment | Consent form |

**Never present simulated dysarthric speech as real.** Label it on slides.

### 11.10 Evaluation plan

| Experiment | Metric | Pass bar (hackathon) |
|---|---|---|
| E1: Tier 1 on UA-Speech, 25 words per speaker, 5 enrolment takes, rest as test | Top-1 / top-3 accuracy per severity group | Top-1 ≥ 80% for mild/moderate speakers; report severe honestly |
| E2: Ablation of features (wav2vec2 vs WavLM vs Whisper encoder) and scorer (DTW vs prototype vs fusion) | Top-1 accuracy, latency | Pick the best within latency budget |
| E3: Open-set rejection | False preselect rate at chosen threshold | ≤ 5% |
| E4: Tier 2 Whisper-small LoRA on one TORGO speaker | WER before / after | Visible drop; show chart |
| E5: End-to-end demo runs (10 scripted scenarios) | Correct category and slots, time to send | 10/10 correct category; median ≤ 15 s |
| E6: TTS-over-speaker experiment (FR-54) | Words correctly transcribed by a listener at the far end | Report result honestly either way |

---

## 12. Emergency flow, incident lifecycle and channel logic

### 12.1 Sequence

```mermaid
sequenceDiagram
  actor U as User
  participant App as Phone app
  participant API as Backend + Firestore
  participant R as Relay (Exotel)
  actor C as Caregiver
  actor D as 112 (simulated)

  U->>App: Press SOS
  U->>App: "chest pain" ... "alone"
  App->>App: Recognise, fill slots, render message
  App->>U: Show + speak message
  U->>App: Tap Send
  App->>D: SMS from user's SIM (report + link)
  App->>API: Create incident
  API->>R: Start caregiver voice call
  R->>C: Call reads report, press 1
  API->>C: Push notification + live page
  D->>API: Question "Is he conscious?"
  API->>App: New question
  App->>U: Read aloud + Yes / No buttons
  U->>App: Tap "Yes"
  App->>API: Answer posted
  C->>R: Press 1 (acknowledged)
  R->>API: Webhook ack, timeline update
```

### 12.2 Incident states

```mermaid
stateDiagram-v2
  [*] --> Listening: SOS pressed
  Listening --> Confirming: phrases recognised
  Listening --> Grid: low confidence
  Grid --> Confirming: icon chosen
  Confirming --> Listening: Change
  Confirming --> Cancelled: Cancel
  Confirming --> Sending: Send
  Listening --> Sending: no response timeout (opt-in)
  Sending --> Active: at least one channel delivered
  Sending --> Retrying: all channels failed
  Retrying --> Sending: backoff elapsed
  Active --> Active: Q&A, location updates
  Active --> Closed: I'm OK / caregiver / dispatcher closes
  Active --> FalseAlarm: Cancel within 10 s
  Cancelled --> [*]
  FalseAlarm --> [*]
  Closed --> [*]
```

### 12.3 Channel fallback logic

```mermaid
flowchart TD
  S["Report confirmed"] --> A{"SIM available<br/>and SMS permission?"}
  A -- yes --> A1["Send SMS to 112 number"]
  A -- no --> A2["Open pre-filled SMS intent<br/>(user taps send)"]
  S --> B{"Internet available?"}
  B -- yes --> B1["Create incident, push caregivers,<br/>start relay voice calls"]
  B -- no --> B2["SMS caregivers from SIM<br/>with report text, queue sync"]
  S --> C{"Call enabled in settings?"}
  C -- yes --> C1["Call 112 on speaker<br/>show quick replies"]
  C -- no --> C2["Skip call"]
  A1 --> L["Location refine loop 30 s<br/>send update if better by 50 m"]
  B1 --> L
```

---

## 13. Data model and API

### 13.1 Entities

```mermaid
erDiagram
  direction LR
  USER ||--|| PROFILE : has
  USER ||--o| MEDICAL_CARD : has
  USER ||--o{ CONTACT : has
  USER ||--o{ PHRASE : enrolls
  PHRASE ||--o{ RECORDING : has
  USER ||--o{ VOICE_MODEL : trains
  USER ||--o{ INCIDENT : raises
  INCIDENT ||--o{ INCIDENT_EVENT : logs
  INCIDENT ||--o{ CHANNEL_ATTEMPT : delivers
  INCIDENT ||--o{ MESSAGE : chat

  USER { string id PK string phone datetime created_at }
  PROFILE { string name int age string sex string home_address string languages }
  MEDICAL_CARD { string conditions string medications string allergies string blood_group string doctor }
  CONTACT { string id PK string name string relation string phone string language int priority }
  PHRASE { string id PK string label string slot_map bool custom }
  RECORDING { string id PK string path float duration_s float snr_db datetime created_at }
  VOICE_MODEL { string id PK string tier string version float val_accuracy datetime trained_at }
  INCIDENT { string id PK string status json report datetime created_at datetime closed_at }
  INCIDENT_EVENT { string id PK string type json payload datetime at }
  CHANNEL_ATTEMPT { string id PK string channel string target string status int attempt datetime at }
  MESSAGE { string id PK string author string text string reply_type datetime at }
```

Storage split: `PROFILE`, `MEDICAL_CARD`, `PHRASE`, `RECORDING` and Tier 1 models live **on the device** (encrypted SQLite / MMKV). The server stores `USER`, `CONTACT` (needed for relay), `INCIDENT` and its children, and Tier 2 models only for users who opted in.

### 13.2 REST API (FastAPI)

| Method | Path | Purpose |
|---|---|---|
| POST | `/v1/auth/verify` | Verify Firebase ID token, create user |
| PUT | `/v1/contacts` | Replace caregiver contact list |
| POST | `/v1/voice/tier1/train` | (Server fallback) upload enrolment features, return prototype pack |
| POST | `/v1/voice/tier1/recognize` | (Server fallback) audio → top-3 phrases + confidences |
| POST | `/v1/voice/tier2/jobs` | Start LoRA fine-tune job (consented audio) |
| GET | `/v1/voice/tier2/jobs/{id}` | Job status and WER on held-out set |
| POST | `/v1/voice/tier2/transcribe` | Audio → transcript + word confidences |
| POST | `/v1/compose` | Report JSON → rendered SMS and long text (same code as on device; for web) |
| POST | `/v1/incidents` | Create incident from confirmed report; returns `incident_url` |
| POST | `/v1/incidents/{id}/events` | Location update, quick reply, status change |
| POST | `/v1/incidents/{id}/messages` | Dispatcher / caregiver question |
| POST | `/v1/incidents/{id}/close` | Close or mark false alarm |
| POST | `/v1/relay/calls` | Start caregiver voice call(s) |
| POST | `/v1/relay/webhooks/exotel` | Call status and DTMF acknowledgement |
| GET | `/healthz` | Health check |

Real-time updates use Firestore listeners on `incidents/{id}` and `incidents/{id}/messages`.

### 13.3 Example: create incident

```http
POST /v1/incidents
Authorization: Bearer <firebase-id-token>
Content-Type: application/json

{ "report": { ...schema from 11.5... }, "client_sent_sms": true, "client_call_started": false }
```

```json
{ "incident_id": "inc_7f3c", "incident_url": "https://evb.example/i/8KqZ...", "relay": { "calls_started": 2 } }
```

---

## 14. Technology stack

Chosen to match the team's existing strengths (React, Next.js, Node/FastAPI, Python, Firebase) while covering the native Android features the product needs.

| Layer | Choice | Why | Alternative |
|---|---|---|---|
| Mobile app | **React Native with Expo (development build)** + TypeScript | Team knows React; Expo modules for location, haptics, notifications | Native Kotlin + Jetpack Compose (better for audio, slower for a React team) |
| Native modules | **Kotlin Expo modules** for `SmsManager`, `ACTION_CALL`, `AudioManager` speakerphone, foreground service | These features have no reliable JS-only path | — |
| On-device ML | **ONNX Runtime Mobile** (`onnxruntime-react-native`) for the encoder; DTW + prototypes in Kotlin; or **sherpa-onnx** RN SDK for VAD / ASR / TTS [R28] | Offline, fast, small | TensorFlow Lite |
| VAD | Silero VAD (ONNX) or sherpa-onnx VAD | Tiny, accurate | WebRTC VAD |
| Local storage | `react-native-mmkv` (encrypted) + `expo-sqlite`; recordings in app-private storage | Fast, encrypted | Realm |
| Backend API | **FastAPI** (Python 3.11), Pydantic v2, Uvicorn | ML lives in Python; team knows FastAPI | Node + separate Python worker |
| ML training | PyTorch, `transformers`, `peft` (LoRA), `datasets`, `librosa`, `torchaudio`, `dtw-python` or custom numba DTW | Standard, documented | — |
| ASR serving | `faster-whisper` (CTranslate2) | Fast CPU/GPU inference | Transformers pipeline |
| Indic models | `ai4bharat/IndicConformer` (ASR) [R26], `ai4bharat/indic-parler-tts` (TTS) [R27] | Open licences, Bengali support | Bhashini APIs |
| Realtime + auth | **Firebase** (Auth phone OTP, Firestore, Cloud Messaging) | Team knows it, realtime out of the box | Supabase |
| Telephony relay | **Exotel** voice API with TTS (India) [R33]; Twilio trial for demo if Exotel KYC is slow | Indian numbers and compliance | Plivo |
| Web | **Next.js 15** + Tailwind + shadcn/ui, Leaflet + OpenStreetMap | Team knows it; free maps | Mapbox |
| Hosting | Backend on Railway / Render / Google Cloud Run; GPU jobs on Kaggle or Colab (T4) for the hackathon | Free tiers | Hugging Face Spaces |
| CI / quality | GitHub Actions, `ruff`, `pytest`, `eslint`, `jest` | Standard | — |

---

## 15. Repository layout

```text
emergency-voice-bridge/
├── PRD.md                      # this document
├── README.md
├── apps/
│   ├── mobile/                 # React Native (Expo dev build)
│   │   ├── app/                # expo-router screens
│   │   │   ├── (onboarding)/   # profile, medical card, contacts, consent
│   │   │   ├── enroll/         # phrase recording flow
│   │   │   ├── sos/            # listening, confirm, sending, active incident
│   │   │   ├── practice/
│   │   │   └── settings/
│   │   ├── src/
│   │   │   ├── ml/             # tier1 recogniser (ONNX), VAD, calibration
│   │   │   ├── compose/        # phrase_slots.json, slot filler, templates (en/bn/hi)
│   │   │   ├── delivery/       # queue, channel adapters, retry
│   │   │   ├── tts/
│   │   │   ├── store/          # encrypted storage
│   │   │   └── ui/             # large-target components, theme
│   │   └── modules/
│   │       └── evb-native/     # Kotlin: SMS, call, speakerphone, foreground service
│   └── web/                    # Next.js: caregiver page + dispatcher console
│       └── app/
│           ├── i/[token]/      # caregiver incident page
│           └── dispatch/       # dispatcher console (demo)
├── services/
│   └── api/                    # FastAPI
│       ├── app/
│       │   ├── routers/        # incidents, relay, voice, compose
│       │   ├── relay/          # exotel.py, twilio.py
│       │   └── models/         # pydantic schemas (report v1)
│       └── tests/
├── ml/
│   ├── tier1/                  # feature extraction, DTW, prototypes, export to ONNX
│   ├── tier2/                  # whisper LoRA fine-tune + eval scripts
│   ├── data/                   # loaders for UA-Speech, TORGO (data not committed)
│   ├── eval/                   # E1–E6 experiments, plots
│   └── notebooks/
├── packages/
│   └── report-schema/          # JSON Schema + shared TS/Python types + templates
└── docs/
    ├── demo-script.md
    ├── consent-form.md
    └── architecture.md
```

---

## 16. Hackathon fit analysis

### 16.1 What judges score

Most hackathons score four to five criteria: innovation, technical execution, impact, presentation and design [R29]. Smart India Hackathon lists novelty, complexity, clarity, feasibility, practicability, sustainability, scale of impact, user experience and potential for future work [R30]. Indian judges reward a clearly named user, quantified impact and India-specific design (regional languages, low internet, affordability) [R30].

A judge who scored three hackathons in July 2026 wrote that winners separated on a working live demo, a plain first sentence about what the tool does and for whom, a scope matched to the time available, a one-line identity, and honest answers about what breaks [R29].

### 16.2 Self-assessment (estimate, not a measurement)

| Criterion | Score now (idea only) | Score with this plan executed | Why |
|---|---|---|---|
| Innovation / novelty | 4 / 5 | 4.5 / 5 | Personal speech model + emergency dispatch + India 112 is a combination no listed product offers. Overlap with Relate/Voiceitt must be addressed head-on. |
| Technical execution | 2 / 5 | 4 / 5 | Few-shot recogniser, calibration, LoRA fine-tune chart, native SMS, relay calls, real-time console — real engineering, all demoable |
| Impact | 4.5 / 5 | 5 / 5 | Life-safety problem, named user group, population data, Bengal launch of 112 is timely |
| Feasibility / practicability | 3 / 5 | 4 / 5 | Honest telephony constraints and a channel strategy that works today; ERSS integration path |
| Presentation / demo | 3 / 5 | 4.5 / 5 | Two-screen live demo (user phone + dispatcher console) with a real phone receiving an SMS and a call |
| Design / UX | 3 / 5 | 4 / 5 | Accessibility-first UI is itself a scoring point |

### 16.3 Strengths

- Passes the "does it need software?" test: when the person is alone, no human can do this job.
- One-line identity: an interpreter between a person's voice and 112.
- Demo is visual and emotional: a phone in someone's hand, a message appearing on another phone, a caregiver's phone ringing.
- Clear ML story with a before/after chart.
- Strong India angle: 112 expansion, West Bengal launch, Bengali support, SMS-first for weak networks.

### 16.4 Weak spots and how to handle them

| Judge question | Prepared answer |
|---|---|
| "Google Project Relate already does this." | Relate is a general communication app, English-only, not taking new sign-ups, and does not contact emergency services. We focus on one moment it does not cover, in Indian languages, with dispatch. |
| "Why not just use the 112 app's panic button?" | It sends who and where, not what. A stroke, a fire and a break-in need different responses. We send a structured description the person produced themselves. |
| "Can your app speak into the 112 call?" | Not reliably on Android: the OS blocks apps from the call audio. So we send text first (SMS, which ERSS accepts) and relay through family. iOS has an API for it, which is our next platform. (This honesty scores points.) |
| "What if recognition is wrong?" | It never sends without confirmation, shows what it heard, uses fixed phrases with calibrated confidence, and falls back to a picture grid. |
| "Did you test with real users?" | Be truthful. Show the public-dataset results and any consented tester. State that a speech-language pathologist partnership is the next step. |
| "Is your demo speech real dysarthric speech?" | Say exactly what it is: public dataset audio for the model results, and a teammate for the live flow, clearly labelled. |

### 16.5 Verdict

**Strong candidate for a social-impact or AI track win, provided the demo works end to end and the team is upfront about the telephony limits.** The biggest risk is not the idea; it is an over-scoped build that cannot be demoed live. Section 17 keeps scope tight.

---

## 17. 36-hour build plan and demo script

### 17.1 Team roles (4 people)

| Role | Owns |
|---|---|
| Mobile lead | RN app, Kotlin native module, emergency UI |
| ML lead | Tier 1 recogniser, evaluation, Tier 2 LoRA chart |
| Backend lead | FastAPI, Firebase, Exotel relay |
| Web + pitch lead | Caregiver page, dispatcher console, slides, demo script |

### 17.2 Timeline

```mermaid
gantt
  title 36-hour build plan
  dateFormat YYYY-MM-DD HH:mm
  axisFormat Day %e %H:%M
  section Verify
  Phone spike - SMS, call, speaker TTS test :crit, v1, 2026-01-01 00:00, 4h
  section ML
  Tier 1 on UA-Speech or TORGO            :m1, 2026-01-01 00:00, 10h
  Export encoder to ONNX, on-device test  :m2, after m1, 8h
  Tier 2 Whisper LoRA on Kaggle T4         :m3, 2026-01-01 04:00, 14h
  Charts and evaluation numbers            :m4, after m3, 4h
  section Mobile
  Onboarding, enrolment recorder           :a1, 2026-01-01 00:00, 10h
  SOS, confirm, slot filler, templates     :a2, after a1, 8h
  Native SMS + call + queue                :a3, 2026-01-01 04:00, 10h
  Active incident, quick replies           :a4, after a2, 6h
  section Backend and web
  FastAPI + Firebase incidents             :b1, 2026-01-01 00:00, 8h
  Exotel or Twilio relay call + ack        :b2, after b1, 8h
  Caregiver page + dispatcher console      :b3, 2026-01-01 06:00, 14h
  section Ship
  End-to-end rehearsals x10                :crit, s1, 2026-01-02 04:00, 5h
  Pitch deck and video backup              :s2, 2026-01-02 06:00, 6h
```

**Hour 0–4 spike (critical):** on your own Android phone, confirm (1) `SmsManager` sends to a teammate's number, (2) the app can place a call and switch to speaker, (3) what the far end hears when TTS plays during the call. Write down the result; it decides whether FR-54 appears in the demo.

**Scope cut list (in order) if behind schedule:** Tier 2 live inference → Hindi → speaker TTS experiment → on-device Tier 1 (use server) → caregiver SMS (keep push + call).

### 17.3 Three-minute demo script

| Time | What happens | Who |
|---|---|---|
| 0:00–0:20 | One sentence: "Emergency Voice Bridge lets people whose speech is hard to understand report an emergency to 112 by speaking." Show the problem: play a 5-second clip of dysarthric speech from a public dataset; ask the room what was said. | Pitch lead |
| 0:20–0:40 | Show what a normal speech recogniser produces from that clip (garbage), then what Tier 1 produces (correct). | ML lead |
| 0:40–1:40 | **Live:** teammate (labelled "simulated speech") presses SOS, says "chest pain… alone". Confirmation screen speaks the message. Tap Send. On stage: the "simulated 112" phone receives the SMS; the caregiver phone rings and reads the report; the dispatcher console lights up with a map. | Mobile + backend |
| 1:40–2:10 | Dispatcher types "Is he conscious?"; the user's phone reads it aloud; user taps **Yes**; the console updates. | Web lead |
| 2:10–2:40 | Evidence: chart of word error rate before and after personalisation; Tier 1 accuracy on a public dataset; latency numbers from rehearsals. | ML lead |
| 2:40–3:00 | Honest limits and path: Android blocks call audio, so we lead with text; ERSS already accepts SMS and is adding chatbot and WhatsApp; next step is a pilot with a speech therapy clinic in Kolkata. | Pitch lead |

Record a backup video of the full flow the night before.

---

## 18. Risks, ethics, privacy and legal

### 18.1 Risk register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Recognition wrong in a real emergency | Medium | High | Confirmation step, calibrated thresholds, show raw evidence, grid fallback, generic "needs help" report |
| SMS to 112 not handled in a given state | Medium | High | Always fan out to caregivers too; check ERSS status per state; ERSS integration in future scope |
| Play Store rejects SMS/call permissions | High | Medium | Sideload for hackathon; apply for exception; pre-filled intent fallback |
| Speakerphone TTS unintelligible | High | Low | Treated as experiment; demo does not depend on it |
| False alarms burden 112 | Medium | Medium | Confirmation, 10-second cancel, practice mode, no auto-trigger by default |
| Data breach of health data | Low | High | On-device storage, encryption, minimal server data, deletion |
| Over-claiming in pitch | Medium | High (credibility) | Label simulated speech, show real numbers only, state limits |
| Exotel KYC / DLT delay | High | Medium | Use Twilio trial for the demo; document production path |

### 18.2 Ethics and consent

- **Nothing about us without us.** Involve people with speech disabilities and speech-language pathologists before any pilot. Recruit through hospitals, CP associations and Parkinson's support groups in Kolkata.
- **Consent forms** for every recording: purpose, storage, deletion, whether used for training.
- **Autonomy:** the user decides what is sent. Caregivers see only what the user allows.
- **Dignity:** messages say "speech disability", never "patient" or "victim"; the user's name comes first.

### 18.3 Legal notes (not legal advice)

- **Rights of Persons with Disabilities Act, 2016, Section 42** places a duty on the government to make information and communication technology accessible [R32]. A 2026 Delhi High Court order described this obligation as clear and affirmative and applied it to mobile apps offering essential services [R32]. Use this in the pitch as the policy hook, not as a claim about what ERSS must do.
- **Digital Personal Data Protection Act, 2023:** treat voice and health data as personal data; get explicit consent; allow deletion.
- **Not a medical device:** avoid diagnosis claims; describe it as an assistive communication aid.
- **Misuse of 112:** never test against the live number; build flags must make that impossible in debug builds.

---

## 19. Build order for Claude Code

Hand these to Claude Code one at a time. Each step ends with something you can run.

1. **Scaffold the monorepo** from Section 15 with pnpm workspaces: `apps/mobile` (Expo, TypeScript, expo-router), `apps/web` (Next.js 15, Tailwind), `services/api` (FastAPI, uv), `packages/report-schema`. Add lint, format and test commands to the root.
2. **Report schema package:** write JSON Schema for report v1 (Section 11.5), generate TS and Pydantic types, implement `phrase_slots.json` (Appendix A), the slot filler and EN/BN templates (Appendix B), with unit tests for conflicts and unknowns.
3. **Kotlin native module** `evb-native`: `sendSms(number, text)`, `placeCall(number, speaker)`, `setSpeaker(on)`, `startIncidentService()`, with permission handling and a debug-only `SIMULATED_112_NUMBER` override.
4. **Enrolment flow:** recorder with level meter, VAD trimming, per-take quality checks, storage of 16 kHz WAV in app-private storage.
5. **Tier 1 (Python first):** in `ml/tier1`, feature extraction with wav2vec2/WavLM, DTW + prototype scorers, fusion, calibration, open-set threshold; evaluate on UA-Speech or TORGO (E1–E3) and save plots.
6. **Tier 1 serving:** FastAPI endpoints `/v1/voice/tier1/train` and `/recognize`; then export the encoder to ONNX and port DTW + prototypes to Kotlin for on-device use.
7. **SOS flow:** listening → candidates → confirm (speak aloud) → send, using the delivery queue with retries.
8. **Backend incidents:** Firebase Auth verification, `/v1/incidents`, events, messages, Firestore structure, security rules.
9. **Relay:** Twilio (trial) or Exotel voice call that reads the SMS text and gathers DTMF "1"; webhook updates the timeline.
10. **Web:** caregiver page `/i/[token]` and dispatcher console `/dispatch` with Leaflet map, report card, chat; questions flow to the phone and are spoken aloud.
11. **Tier 2:** Kaggle notebook to LoRA fine-tune `whisper-small` on one TORGO speaker; produce the before/after WER chart (E4).
12. **Accessibility pass:** TalkBack labels, target sizes, contrast, font scaling, switch access test.
13. **Rehearse** E5 ten times, fix, and record the backup video.

---

## 20. Future scope

| Horizon | Item |
|---|---|
| 0–3 months | Pilot with 10–20 users through a Kolkata speech therapy clinic; Hindi; on-device Tier 1 everywhere; Play Store release with policy exception |
| 0–3 months | iOS app using `mixToTelephonyUplink` to speak the report directly into the 112 call (verify on cellular) |
| 3–6 months | **ERSS integration**: work with C-DAC / state ERSS to deliver structured reports through the chatbot, WhatsApp or web-request channels ERSS 2.0 already supports |
| 3–6 months | Bengali dysarthric speech dataset with consent and SLP annotation (none exists publicly; the SSNCE Tamil and HDSD Hindi corpora show the format) |
| 6–12 months | Pre-adapted dysarthric ASR (for example, from SAP data) so new users need fewer recordings; meta-learning for zero/few-shot personalisation |
| 6–12 months | Wearables: smartwatch SOS, fall detection, heart-rate alerts as context |
| 6–12 months | Voice banking for ALS / MND users, so the app speaks in their own voice |
| 12+ months | Integration with AAC apps (for example, Avaz) and hospital stroke-discharge programmes; daily-communication mode; relay-centre partnership for live human backup |
| Research | Publish Tier 1 results on Indian-language dysarthric speech; study operator comprehension of structured reports |

---

## 21. Appendices

### Appendix A — Emergency phrase set (v1)

Record each phrase 5 times. Bengali and Hindi translations must be checked by a native speaker before use.

| ID | English | Bengali | Hindi | Slots |
|---|---|---|---|---|
| help | Help me | আমাকে সাহায্য করুন | मेरी मदद करो | category=unknown (needs help) |
| ambulance | Ambulance | অ্যাম্বুলেন্স | एम्बुलेंस | category=medical |
| police | Police | পুলিশ | पुलिस | category=crime |
| fire | Fire | আগুন | आग | category=fire, danger_present=yes |
| chest_pain | Chest pain | বুকে ব্যথা | सीने में दर्द | medical, subtypes+=chest_pain |
| cant_breathe | I can't breathe | শ্বাস নিতে পারছি না | साँस नहीं आ रही | medical, breathing=difficulty |
| fell | I fell | আমি পড়ে গেছি | मैं गिर गया / गिर गई | medical, subtypes+=fall |
| stroke | Stroke | স্ট্রোক | स्ट्रोक | medical, subtypes+=suspected_stroke |
| bleeding | Bleeding | রক্ত পড়ছে | खून बह रहा है | medical, bleeding=yes |
| seizure | Fit / seizure | খিঁচুনি | दौरा | medical, subtypes+=seizure |
| dizzy | Dizzy | মাথা ঘুরছে | चक्कर आ रहा है | medical, subtypes+=dizziness |
| pain | Pain | ব্যথা | दर्द | medical, subtypes+=pain |
| accident | Accident | দুর্ঘটনা | दुर्घटना | accident |
| someone_hurt | Someone is hurt | কেউ আহত | कोई घायल है | who=other |
| alone | I am alone | আমি একা | मैं अकेला / अकेली हूँ | alone=yes |
| not_alone | Someone is with me | আমার সাথে কেউ আছে | मेरे साथ कोई है | alone=no |
| at_home | At home | বাড়িতে | घर पर | location.source=home_address |
| outside | Outside | বাইরে | बाहर | location.source=gps |
| danger | I am in danger | আমি বিপদে আছি | मैं खतरे में हूँ | danger_present=yes |
| thief | Thief / break-in | চোর | चोर | crime |
| yes | Yes | হ্যাঁ | हाँ | (reply) |
| no | No | না | नहीं | (reply) |
| repeat | Repeat | আবার বলুন | फिर से बोलो | (reply) |
| fast | Come fast | তাড়াতাড়ি আসুন | जल्दी आओ | (reply) |
| ok | I'm OK now | আমি এখন ঠিক আছি | मैं अब ठीक हूँ | (close) |

Users can add up to 15 custom phrases (for example, a medicine name, a family member's name, "gas leak").

### Appendix B — Message templates

**SMS to 112 (English, ≤ 300 characters core):**

```text
EMERGENCY (sent by assistive app for a person with a speech disability).
{name}, {age}{sex_short}. {category_text}: {subtypes_text}. {alone_text}. {breathing_text}
Location: {address_hint} ({lat},{lon} ±{accuracy_m}m)
Medical: {medical_short}
Live details: {incident_url}
```

Rendered example:

```text
EMERGENCY (sent by assistive app for a person with a speech disability).
Arun Mukherjee, 58M. Medical: chest pain. Person is ALONE. Breathing: unknown
Location: 14/2 Diamond Harbour Rd, Behala (22.4989,88.3185 ±12m)
Medical: previous stroke, on blood thinner
Live details: https://evb.example/i/8KqZ
```

**Caregiver relay call script (spoken by TTS):**

```text
This is an emergency alert from the Emergency Voice Bridge app for {name}.
{name} reported: {category_text}, {subtypes_text}. {alone_text}.
Location: {address_hint}. An SMS has been sent to 112.
Press 1 if you are going to help. Press 2 to hear this message again.
```

**Bengali SMS template (check with a native speaker):**

```text
জরুরি অবস্থা (কথা বলতে অসুবিধা আছে এমন ব্যক্তির জন্য সহায়ক অ্যাপ থেকে পাঠানো)।
{name}, {age}। {category_text_bn}: {subtypes_text_bn}। {alone_text_bn}।
ঠিকানা: {address_hint} ({lat},{lon})
বিস্তারিত: {incident_url}
```

### Appendix C — Evaluation protocol for Tier 1

1. For each speaker, choose 25 words or phrases. Use 5 takes for enrolment and the remaining takes for testing.
2. Repeat with 5 random splits; report mean and standard deviation.
3. Report top-1, top-3, open-set false-accept rate (using held-out words as "unknown"), and latency on the target phone.
4. Report separately by severity group (mild, moderate, severe) where the dataset provides it.
5. Save the confusion matrix; the most confused pairs suggest phrases to rename (for example, "fire" vs "fit").

### Appendix D — Demo-safety checklist

- [ ] Debug build: emergency number locked to the simulated-112 phone.
- [ ] Relay calls go only to team phones.
- [ ] Practice mode banner visible on all screens in the demo build.
- [ ] Simulated speech labelled on slides.
- [ ] Backup video ready.

---

## 22. References

| ID | Source |
|---|---|
| R1 | National Health Profile 2018 (Census 2011 table): disabled persons by type — https://cbhidghs.mohfw.gov.in/Ebook/National%20Health%20Profile-2018%20(e-Book)/files/assets/basic-html/page-181.html |
| R2 | Kalkonde et al., Stroke in India: a systematic review of the incidence, prevalence and case fatality (2021) — https://pmc.ncbi.nlm.nih.gov/articles/PMC8821978 |
| R3 | Pauranik et al., Aphasia in India: action plans (2019) — https://talkbank.org/aphasia/publications/2019/Pauranik19.pdf |
| R4 | Ministry of Home Affairs, Emergency Response Support System — https://www.mha.gov.in/en/commoncontent/emergency-response-support-system-erss |
| R5 | 112 India app (App Store listing, C-DAC) — https://apps.apple.com/in/app/112-india/id1441951304 |
| R6 | ThePrint / PTI, West Bengal launches ERSS-112 (10 Oct 2026) — https://theprint.in/india/working-to-reduce-police-response-time-to-emergencies-suvendu/3067600/ and https://theprint.in/india/bengal-govt-working-to-reduce-police-response-time-to-emergencies-cm-suvendu/3067822/ |
| R7 | GKToday, 112 emergency helpline set for nationwide expansion — https://www.gktoday.in/112-emergency-helpline-set-for-nationwide-expansion/ |
| R8 | Dokovova et al., Experiences of telephone communication with difficult-to-understand speech (2024) — https://strathprints.strath.ac.uk/90114/ |
| R9 | Communication problems in 999 ambulance calls (BMJ) — https://pmc.ncbi.nlm.nih.gov/articles/PMC57355 |
| R10 | Google Project Relate help centre — https://sites.research.google/relate/help/ |
| R11 | Voiceitt FAQ and RAZ Mobility pricing — https://www.voiceitt.com/faq ; https://www.razmobility.com/product/voiceitt-annual/ |
| R12 | Apple accessibility: Live Speech and Personal Voice — https://www.apple.com/accessibility/speech |
| R13 | accesSOS (App Store; DRK Foundation profile) — https://apps.apple.com/us/app/accessos/id1578050242 ; https://www.drkfoundation.org/?p=27431 |
| R14 | FCC certification of Nagish (DA 26-566) and Rylo accessibility statement — https://docs.fcc.gov/public/attachments/DA-26-566A1.pdf ; https://rylo.com/legal/accessibility |
| R15 | Avaz AAC — https://apps.apple.com/in/app/avaz-aac/id909574843 |
| R16 | Android call audio APIs require CALL_AUDIO_INTERCEPTION; developer reports — https://gitlab.e.foundation/e/os/android_frameworks_base/-/commit/78eef3ab9d636383cb46078b1c038b397ccb2665 ; https://github.com/naveenmnp71-lgtm/ivrcalling/pull/1 |
| R17 | Apple Developer: AVSpeechSynthesizer.mixToTelephonyUplink — https://developer.apple.com/documentation/avfoundation/avspeechsynthesizer/3132070-mixtotelephonyuplink |
| R18 | TRAI recommendations on Internet Telephony (2017) — https://moneylife.in/article/trai-issues-recommendations-for-internet-telephony/51984.html |
| R19 | TRAI DLT registration for SMS (Exotel support) — https://support.exotel.com/support/solutions/articles/3000096504 |
| R20 | DIY Customized Speech Recognition for a Person with Speech Disabilities (arXiv 2611.11327) — https://arxiv.org/pdf/2611.11327 |
| R21 | Improved Dysarthric Speech to Text Conversion via TTS Personalization (arXiv 2508.06391) — https://arxiv.org/abs/2508.06391 |
| R22 | Adapting Foundation ASR Models to Dysarthric Speech: A Case Study (arXiv 2606.31722) — https://arxiv.org/pdf/2606.31722 |
| R23 | Speech Accessibility Project data catalogue — https://catalogue.yorvoice.york.ac.uk/catalogue/EH8W5F7A |
| R24 | Hasegawa-Johnson et al., Community-Supported Shared Infrastructure in Support of Speech Accessibility (JSLHR 2024) — https://pubs.asha.org/doi/10.1044/2024_JSLHR-24-00122 |
| R25 | SSNCE Tamil dysarthric corpus (LDC2021S04); Hindi Dysarthric Speech Database (IIT Roorkee); Indian English Dysarthric dataset (AIKosh) — https://catalog.ldc.upenn.edu/LDC2021S04 ; https://www.iitr.ac.in/manojtripathy/Advertisement/database_info-MT.pdf ; https://aikosh.indiaai.gov.in/home/datasets/details/indian_english_dysarthric_speech_dataset.html |
| R26 | AI4Bharat IndicConformer — https://github.com/AI4Bharat/IndicConformerASR |
| R27 | AI4Bharat Indic Parler-TTS — https://huggingface.co/ai4bharat/indic-parler-tts |
| R28 | sherpa-onnx React Native SDK — https://github.com/XDcobra/react-native-sherpa-onnx |
| R29 | Builder Base, How judging works; "What judges actually score" (DEV, 2026) — https://intercom.help/builderbase/en/articles/14836129-builder-s-guide-ch-15-how-judging-works ; https://dev.to/kurbaitaev/what-judges-actually-score-notes-from-a-year-of-hackathon-judging-3p4l |
| R30 | Smart India Hackathon evaluation criteria; Reskilll judging breakdown — https://www.sih.gov.in/pdf/IdeasubmissionprocessSIH2020.pdf ; https://blogs.reskilll.com/?p=436 |
| R31 | Google for Education, Nagish at Columbia DevFest; Google blog, Gemma 3n Impact Challenge winners — https://edu.google.com/latest-news/stories/columbia-university-nagish ; https://blog.google/technology/developers/developers-changing-lives-with-gemma-3n/ |
| R32 | RPwD Act 2016 Section 42; Delhi High Court order (2026) — https://courtbook.in/rights-of-persons-with-disabilities-act-2016/section-42 ; https://www.livelaw.in/pdf_upload/2026/04/23/59616042026cw147352023132857-669576.pdf |
| R33 | Exotel voice API and TTS configuration — https://developer.exotel.com/docs/advanced-config/tts-config |
