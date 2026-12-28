# Part 6 — caregiver relay call

**Status:** built 2026-12-28 with a simulated phone company and an untried Twilio adapter (D39), and backup SMS, hanging up and caps (D54, D56). **Open:** an account, how the voices sound, a real call.

**Goal:** when an incident is created, each caregiver's phone rings, a voice reads the report, and pressing 1 records an acknowledgement on the timeline.

**PRD:** constraints C5 and C6 (lines 212–213), FR-51 (line 335), Appendix B relay script (lines 1071–1076), build step 9 (line 987). Correction: no push notification.

## Milestones

1. Choose the provider and open an account. Calls go only to verified team numbers until release.
2. Relay worker: start a call per contact, in contact priority order, reading the script in the contact's language.
3. Collect key presses: 1 acknowledges, 2 repeats. A webhook updates the incident timeline.
4. Retry rules for no answer and busy.
5. Caregiver SMS with the report and the live link.
6. The app's sending screen and both web pages show the real call status and acknowledgement.

## Open questions for the interview

- Twilio trial or Exotel? Exotel needs KYC and DLT registration; a Twilio trial plays a trial notice and calls only verified numbers.
- Does the call read Bengali and Hindi, and with which voice?
- How many caregivers are called at once, and what happens when nobody presses 1?
