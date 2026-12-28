# How Awaz recognises speech

Written 2026-12-28, for the first working version. Code: `packages/shared/src/speech/`, `apps/mobile/src/speech/`. Measured with `ml/tier1/evaluate.ts`.

## In short

Awaz does not know any language. The person records each phrase five times, and later what they say is compared with those recordings. That suits speech that others find hard to understand, as long as the person says a phrase roughly the same way each time.

It is about 400 lines of plain arithmetic. There is no model to download, it works without internet, it runs in Expo Go, and no sound leaves the phone. The phone keeps loudness in 26 bands, 50 times a second, and not the recording itself.

## What was measured, and what was not

**It has not been tested on dysarthric speech.** The public recordings (TORGO, UA-Speech) could not be reached from the computer this was built on. Every number below is for ordinary voices and single English words. Do not quote them as results for the people Awaz is for.

Data: Speech Commands v0.02 (Google, CC BY 4.0). 33 people who were not used to set any constant, 20 or more words each, 4 takes learned and the fifth tested, each take in turn.

| Test | Right first | Right one among three | Picked a wrong one by itself |
|---|---|---|---|
| 25 words, 4 takes | 93.9% | 98.0% | 0.3% |
| 25 words, 2 takes | 88.5% | 94.7% | 0.5% |
| 15 words, noise at 10 dB | 91.6% | 97.7% | 0.3% |
| 15 words, noise at 5 dB | 87.5% | 96.1% | 0.4% |
| 25 words, pace altered by computer | 94.4% | 98.3% | 0.0% |

- People differ: the worst of the 33 got 72% right first, the middle one 97%.
- A word it never learned was picked in about 5% of tries, and asked about in half. The person always sees and hears the message before it goes.
- "Altered pace" is ordinary speech stretched unevenly. It is a stress test, not dysarthric speech, and must not be shown as such.
- Cut from a continuous stream with 2 s between words, it heard 98% of words in a quiet room and about 90% beside noise at 15 dB. Clattering dishes were the worst.

For comparison, Google's small speech embedding model (1.3 MB) with the same matching got 93.6% on the 16 tuning people, where this got about 94%. So a neural model was not worth a native build and a download yet. That may change on dysarthric speech: it is the first thing to test.

## How it works

1. `listener.ts` cuts the microphone's stream into phrases. A pause has to last 2 s (1.1 or 3 s in settings), because slow speech stops and starts.
2. `trim.ts` finds the speech in it, and `quality.ts` says what to change if a recording is poor.
3. `features.ts` turns sound into 24 numbers every 20 ms: its shape, and how that is changing.
4. `match.ts` lines two recordings up however fast each was said (dynamic time warping).
5. `recognise.ts` compares with all takes at half detail, then the best 8 phrases in full. Confidence is shared between the phrases and "none of these".
6. Noise in the room is measured from the quiet around the phrase and added to the clean recordings before comparing. At 10 dB this took "right first" from 76% to 92%.
7. A phrase the person confirmed by sending is learned as a new take. 15 are kept per phrase.

| Confidence | What the app does |
|---|---|
| 0.75 or more (0.60 to 0.90 in settings) | Takes it. It is still shown and read out before sending |
| 0.15 to 0.75 | Shows three buttons |
| Under 0.15 | "I didn't catch that", with the pictures |

The PRD had 0.40 for the lower line. When Awaz asks, the right phrase is among the three 94 times in 100, so asking beats giving up.

## Speed

25 phrases with 5 takes and a 1.9 s phrase: 416 ms in Hermes 0.12 on the build server, in steps of 23 ms at most so the screen keeps moving. A mid-range phone may take two or three times that. The work starts 0.4 s into the pause that ends a phrase, so most of it is hidden. **Not measured on a phone.** 125 takes are about 1.6 MB on disk.

## Next

1. TORGO or UA-Speech through `evaluate.ts`, by severity.
2. Real use by a person with a speech disability, with consent.
3. If accuracy falls short: a small neural encoder (native build), or more takes for the phrases it mixes up.
