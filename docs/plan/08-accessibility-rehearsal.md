# Part 8 — accessibility audit, rehearsal and demo safety

**Status:** every milestone still needs a phone or a person. On 2026-12-28 a computer went through 25 screens and states of the app at 360 wide, in three languages, at ordinary and double text size, and through the caregiver page at 320 wide and at double text size: names, sizes of targets, overlaps, cut or broken words, headings, keyboard focus. It found words that broke in the middle, a cut hint under SOS in Bengali and labels outside their buttons; all are fixed (D74).

 What a computer can check is checked in every run (contrast, 48 dp targets, overlaps, large text, labels).

**Goal:** the finished product passes a full accessibility audit on real hardware and survives ten end-to-end rehearsals.

**PRD:** accessibility row (line 377), success metrics (lines 148–157), experiment E5 (line 619), demo script (lines 929–940), Appendix D (lines 1095–1101), build steps 12 and 13 (lines 990–991).

## Milestones

1. TalkBack walkthrough of every flow on a real phone.
2. Switch-access walkthrough of the emergency flow.
3. Font scale 2.0, dark theme and all languages on one low-end and one mid-range phone.
4. Timing: trigger to confirmed, and confirmed to SMS sent, measured across ten scripted scenarios.
5. Ten full rehearsals with a simulated 112 phone and a caregiver phone; fix what breaks.
6. Demo safety checklist: emergency number locked to the simulated phone, relay calls to team phones only, practice banner visible, simulated speech labelled.
7. Backup video of the full flow.

## Open questions for the interview

- Which phones are available for testing?
- Can a person with a speech disability, or a speech-language pathologist, take part in testing, and with what consent form?
