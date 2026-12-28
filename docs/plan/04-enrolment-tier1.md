# Part 4 — enrolment audio and the Tier 1 recogniser

**Status:** milestones 1, 2, 6, 7 and 9 built on 2026-12-28, on the phone and without a server (D27 to D31). Milestones 3, 5 and 8 are replaced by the on-device matcher. **Milestone 4 is open: no dysarthric speech has been tested.** Everything else in `docs/speech.md`.

**Goal:** the app records the user's real voice, and a recogniser built from those recordings replaces the scripted scenarios.

**PRD:** section 11.2 to 11.3 (lines 465–508), 11.6 (568–578), 11.9 to 11.10 (597–620), FR-10 to FR-16 (lines 287–293), FR-30 to FR-32 (311–313), Appendix C (1087–1093).

## Milestones

1. Recording in the app: 16 kHz mono WAV in app-private storage, voice activity detection and trimming, the real microphone level driving the voice hill.
2. Per-take quality checks (too quiet, clipped, too short, noisy) replacing the Part 1 mock results.
3. Tier 1 in Python (`ml/tier1`): frozen speech encoder features, prototype similarity, DTW, score fusion, temperature calibration, open-set rejection. With the correction from `00-overview.md`: shortlist the top 5 phrases by prototype, then DTW only those.
4. Evaluation on a public dysarthric speech dataset, reported by severity group, with a confusion matrix. Results labelled honestly.
5. Server recogniser: FastAPI endpoints to train from enrolment audio and to recognise an utterance, returning the top three with calibrated confidence.
6. Wire the listening screen to the server recogniser. The active phrase set depends on state: emergency phrases while listening, reply phrases during an incident.
7. Per-user thresholds from leave-one-take-out, and a "how well I understand you" score per phrase.
8. On-device: export the encoder to ONNX, port scoring to Kotlin, measure latency on a mid-range phone.
9. Corrections become new takes (cap 15 per phrase).

## Open questions for the interview

- Which dataset: TORGO (public) or UA-Speech (needs a request, and has only three repetitions of each repeated word)?
- Is a server recogniser acceptable for a first version, given the offline requirement?
- Where does the server run, and does any audio leave the device without explicit consent?
- Who records the demo enrolment, and how is simulated speech labelled?
