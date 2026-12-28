# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

The Android app is the product. Two web pages support it: the caregiver page (`/i/[token]`, phone) and the dispatcher console (`/dispatch`, desktop).

## Users

- A person with a speech disability, whose speech is hard to understand, who needs to report an emergency to 112 under stress.
- A caregiver who opens the incident page from an SMS link on a phone.
- A dispatcher reading the report on a desktop console.

## Product Purpose

Awaz ("Emergency Voice Bridge") lets a person whose speech is hard to understand report an emergency to 112 by saying a few words. Success is a report that is understood, confirmed by the user and delivered.

## Operating Context

Emergencies: read once, fast, by someone under stress. Either hand may be used, with tremor possible. The app listens, shows what it heard, lets the user confirm the message, then sends it and shows the incident state.

## Capabilities and Constraints

- Languages: English, Bengali, Hindi. Adding one must be one strings file plus one registry entry. Bengali and Hindi need native-speaker review before release.
- Part 1 is UI on mock data. No ML, microphone capture, SMS, calls, storage or backend.
- No non-production build may contact the real 112. The number is labelled "Simulated 112".
- Voice recordings and medical details are personal data.
- Open: privacy and access control for the medical card, incident page and `/dispatch` (Part 5).

## Brand Commitments

- Name on screen: Awaz.
- Character: steady, blunt, legible. Never alarmist, never cute.
- Plain, short, calm words. No exclamation marks. "Person with a speech disability", never "patient" or "victim".
- The binding visual direction is `docs/design/direction.md`; it wins over any skill's default taste.

## Evidence on Hand

None. No real dysarthric recordings, user testing, testimonials or performance figures exist in the project. Never invent them, and never present simulated speech as real dysarthric speech.

## Product Principles

- The confirmed message matters more than the button that sends it.
- Accidents are cheap to undo, not hard to make.
- No precise or timed gestures; one tap on a large target.
- Unknown is shown as "Unknown", never guessed.

## Accessibility & Inclusion

Speech disability is the core need. Targets at least 48 x 48, font scale 2.0 without truncating the message, text contrast 4.5:1 and UI boundaries 3:1, colour never the only signal, "remove animations" respected, no time limits.
