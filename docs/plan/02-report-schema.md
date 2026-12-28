# Part 2 — report schema, slot filler and templates

**Status:** built on 2026-12-28 without an interview (D21). The answers chosen are D22 to D26. Code: `packages/shared/src/report/`, tests: `report.test.ts`. Still open: a native speaker for the Bengali and Hindi in `words.ts`.

**Goal:** the hand-written fixture messages from Part 1 are replaced by a real, tested composer: recognised phrases plus profile plus location become a report, and the report becomes text in three languages.

**PRD:** section 11.5 (lines 521–566), FR-40 to FR-44 (lines 324–328), Appendix A (1013–1045), Appendix B (1047–1085).

## Milestones

1. JSON Schema for report v1, with TypeScript types generated from it. Lives in `packages/shared` (or a new `packages/report-schema` if Python needs it; decide in the interview).
2. `phrase_slots.json`: every phrase mapped to slot values, with the corrections from `00-overview.md` (GPS always sent; `at_home` adds a hint only).
3. Slot filler: a pure function with tests for conflicts, unknowns, the generic "needs help" report and the three-utterance limit.
4. Templates for English, Bengali and Hindi: SMS form and long form. `+/-` instead of `±`.
5. A test that the English SMS uses only GSM-7 characters, and a segment count for each language against an agreed budget.
6. Evidence links: the composer returns, for each message line, the phrase or profile field it came from. This feeds the "what I heard" strip.
7. Swap the composer into the app and both web pages; delete `fixtures/messages.ts`.

## Open questions for the interview

- Which language does the SMS to 112 use: English only, or English plus the user's language? (It changes the segment count.)
- Who reviews the Bengali and Hindi templates?
- What is the SMS segment budget?
- Does the schema need Python types now, or only when the backend starts?
