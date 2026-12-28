# Part 5 — backend and live incidents

**Status:** built 2026-12-28 with FastAPI and SQLite in place of Firebase (D38), `docs/api.md`. Built out the same day with sealed storage, sign-in, receipts, erasing and hosting files (D51 to D58). **Open:** a host and a domain, `docs/deploy.md`.

**Goal:** an incident sent from the phone appears live on the caregiver page and the dispatcher console, and questions flow back to the phone.

**PRD:** section 13 (lines 698–765), FR-52 (line 336), FR-60 to FR-64 (347–351), FR-70 to FR-71 (357–358), security and privacy rows (lines 378–379), build step 8 (line 986).

## Milestones

1. Settle the privacy and access design first (see open questions). Nothing real leaves the device until this is written down.
2. FastAPI service (`services/api`) with `uv`: health check, incident creation, events, messages, close.
3. Firebase project: Auth, Firestore structure for incidents, timeline and messages, and security rules with tests.
4. Unguessable incident links (128-bit) that expire 24 hours after close.
5. The app creates an incident on Send and posts quick replies and location updates.
6. The caregiver page and dispatcher console read live data in place of the Part 1 mock store.
7. Questions from the web arrive on the phone, are read aloud, and the answer is posted back.
8. Server logs carry no audio and no health data.

## Open questions for the interview

- The PRD says the medical card stays on the device, but the report sent to the server contains medical facts. Which facts may leave the device, when, and for how long are they kept?
- The caregiver page is opened from an SMS link. Is the link alone enough, or must the caregiver also verify by phone OTP?
- How is the dispatcher console protected? It lists every incident.
- Firestore listeners from the browser cannot be gated by a URL token unless the token is the document ID or reads go through the API. Which?
- Hosting for the API and the site.
