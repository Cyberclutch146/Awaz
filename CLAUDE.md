# Awaz (Emergency Voice Bridge)

An Android app and two web pages that let a person whose speech is hard to understand report an emergency to 112. A long-running build; the owner works mostly solo with Claude writing the code.

## Where things are, in order of authority

1. `docs/plan/00-overview.md` — settled decisions and corrections to the PRD.
2. `docs/design/direction.md` — the design direction. It wins over any skill's default taste.
3. `docs/plan/0N-*.md` — the part being built. Part 1 (`01-ui.md`) is task by task; later parts are milestones.
4. `Emergency_Voice_Bridge_PRD.md` — the PRD. Read only the line ranges a task cites; it is 1,100 lines.

## Interview before changes

Before changing any file, interview the owner with the `grilling` skill and wait for them to confirm a shared understanding, when any of these is true:

- A new plan part is starting. Parts 2 to 8 are milestones only and each lists open questions.
- The change is non-trivial and is not already specified as a task in a plan file.
- The change departs from a plan file, from `direction.md`, or from a decision in `00-overview.md`.

No interview is needed for a task already specified in a plan file, or for a trivial fix (a typo, a failing check with an obvious cause). When unsure, ask.

After an interview, record what was settled as a new row in the Decisions table of `00-overview.md` before writing code.

## Working a plan

- One task at a time, in order. Follow "How to work" at the top of the part file.
- Trust installed package types over what a plan remembers about an API. Never downgrade a package to match the plan.
- Run the task's acceptance checks and look at the screenshots before calling it done.
- One task, one commit, on the part's branch. Never push.
- Stop at every Checkpoint and wait for the owner.

## Design work

For any UI work in this project these skills are required, which overrides the global "no skills unless asked" rule:

- `impeccable`: read its `reference/craft-floor.md` before any UI edit, and `reference/android.md` for app screens.
- `unslop`: run its checklist against screenshots at each Checkpoint.
- `animate-expo` for motion in the app; `mobile-native` for the caregiver page.
- `design:accessibility-review` at the end of each UI part.
- `design-taste-frontend` only if a marketing page is ever built. It does not apply to the app or the two tool pages.

Anthropic's `frontend-design` skill is not installed.

## Safety

- Never call or text the real 112, and never write code that could in a non-production build. The emergency number in every such build is a simulated one, labelled "Simulated 112" on screen.
- In Part 1 there are no `tel:` or `sms:` links at all.
- Never present simulated speech as real dysarthric speech.
- Voice recordings and medical details are personal data. Do not log them or send them anywhere a plan has not explicitly approved.
- Bengali and Hindi strings need review by a native speaker before release.

## Machine

- Windows 11, PowerShell. Node 22, pnpm 10, JDK 21, Python 3.13, uv.
- `adb` is not on PATH: use `& "$env:ANDROID_HOME\platform-tools\adb.exe"`. Emulator: `medium_phone`.
- Do not capture emulator screenshots with `>` redirection in PowerShell; it corrupts the file. Use `screencap` to the device and `adb pull`.

## Commands

Run from the repo root.

| What | Command |
|---|---|
| Install | `pnpm install` |
| App (starts Metro, opens on the emulator) | `pnpm --filter mobile android` |
| Site at localhost:3000 | `pnpm --filter web dev` |
| Type check | `pnpm typecheck` |
| Tests | `pnpm test` |
| Lint | `pnpm lint` |

Add Expo packages with `npx expo install <name>` from `apps/mobile`.
