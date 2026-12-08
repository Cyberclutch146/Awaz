---
name: Awaz
description: Emergency reporting for people whose speech is hard to understand. Read once, fast, under stress.
colors:
  bg: "#FAFAFA"
  surface: "#FFFFFF"
  raised: "#F1F1F2"
  hairline: "#1717171A"
  text: "#171717"
  text-secondary: "#4A4A4A"
  text-muted: "#6B6B6B"
  action: "#171717"
  on-action: "#FFFFFF"
  sos: "#C8102E"
  sos-pressed: "#A50D26"
  on-sos: "#FFFFFF"
  ok: "#147F3C"
  warn: "#B35208"
  info: "#1D4ED8"
  dark-bg: "#141415"
  dark-surface: "#18181A"
  dark-raised: "#232325"
  dark-hairline: "#EDEDED1A"
  dark-text: "#EDEDED"
  dark-text-secondary: "#B4B4B8"
  dark-text-muted: "#8E8E94"
  dark-action: "#EDEDED"
  dark-on-action: "#141415"
  dark-ok: "#4CC38A"
  dark-warn: "#F2A93B"
  dark-info: "#8AB4FF"
typography:
  display: { fontFamily: "Atkinson Hyperlegible Next", fontSize: "40px", lineHeight: "48px" }
  headline: { fontFamily: "Atkinson Hyperlegible Next", fontSize: "28px", lineHeight: "36px" }
  title: { fontFamily: "Atkinson Hyperlegible Next", fontSize: "22px", lineHeight: "28px" }
  body-large: { fontFamily: "Atkinson Hyperlegible Next", fontSize: "18px", lineHeight: "26px" }
  body: { fontFamily: "Atkinson Hyperlegible Next", fontSize: "16px", lineHeight: "24px" }
  caption: { fontFamily: "Atkinson Hyperlegible Next", fontSize: "14px", lineHeight: "20px" }
rounded:
  control: "12px"
  card: "16px"
  sheet: "28px"
spacing:
  "4": "4px"
  "8": "8px"
  "12": "12px"
  "16": "16px"
  "20": "20px"
  "24": "24px"
  "32": "32px"
  "40": "40px"
  "48": "48px"
  "64": "64px"
  "96": "96px"
components:
  button-action: { backgroundColor: "{colors.action}", textColor: "{colors.on-action}", rounded: "{rounded.control}", height: "64px" }
  button-sos: { backgroundColor: "{colors.sos}", textColor: "{colors.on-sos}", rounded: "{rounded.control}", height: "96px" }
  button-sos-pressed: { backgroundColor: "{colors.sos-pressed}" }
  button-neutral: { backgroundColor: "{colors.raised}", textColor: "{colors.text}", rounded: "{rounded.control}", height: "64px" }
  button-disabled: { backgroundColor: "{colors.raised}", textColor: "{colors.text-muted}" }
  tile: { backgroundColor: "{colors.raised}", rounded: "{rounded.card}", height: "104px" }
  card: { backgroundColor: "{colors.surface}", rounded: "{rounded.card}", padding: "20px" }
  field: { backgroundColor: "{colors.raised}", textColor: "{colors.text}", rounded: "{rounded.control}", height: "64px" }
---

# Design System: Awaz

A record of what is built. **`docs/design/direction.md` is the authority**: where the two differ, it wins and this file is fixed. Values in code come from `packages/shared/src/tokens.ts`, and its contrast test decides colour changes.

## Overview

**Creative North Star: "The emergency sign".** Public-safety signage and emergency equipment: things made to be read once, fast, by someone under stress. Steady, blunt, legible. Never alarmist, never cute.

**Key Characteristics:**
- Neutral graphite surfaces; colour carries meaning or is absent
- Very large targets, one primary action per screen
- English, Bengali and Hindi, all at font scale 2.0
- One surreal motif, only where nobody is reading facts in a hurry

## Colors

Graphite neutrals plus four meanings from safety-sign convention. Dark follows the system setting.

- **Signal red** (`sos`): the SOS control and Send. Nowhere else, in either theme.
- **Ink** (`action`): every other primary button.
- **Green** (`ok`): delivered, acknowledged, understood.
- **Amber** (`warn`): retrying, unsure, needs attention, errors. Dark rust in light theme so it passes as text.
- **Blue** (`info`): listening, links, focus.

**The Reserved Red Rule.** Cancel, delete and errors are never red.

**The Never-Alone Rule.** Every status has an icon and a word.

## Typography

Atkinson Hyperlegible Next for Latin, Noto Sans Bengali and Noto Sans Devanagari for the other scripts, Atkinson Hyperlegible Mono for coordinates, times, phone numbers and IDs.

Weights 400 and 500; 600 only on primary action labels and the confirmation message. Sentence case, no italics. Sizes are in sp. Bengali and Devanagari multiply line height by 1.25.

## Layout

4 dp grid. Screen edge 20. At least 12 between touch targets, 16 around Send. Primary actions are full width and pinned to the bottom. Every screen scrolls at font scale 2.0; tile grids drop from three columns to two at 1.5. Nothing tappable is under 48 × 48.

## Elevation & Depth

Flat. Depth comes from surface steps (`bg`, `surface`, `raised`) and hairlines. The only shadow is on a bottom sheet in light theme.

## Shapes

Controls 12, cards and tiles 16, sheet top corners 28.

## Components

All are in `apps/mobile/src/ui`. Screens use these for text and touch. `/dev/gallery` shows each one.

- **Button:** `sos`, `action`, `neutral`, `quiet`; 64 or 96 high. Disabled is a flat `raised` step with a muted label, never faded. The `slab` size is the SOS control on home: radius 16, the lower 45% of the screen, a `display` label over a `title` hint.
- **Press (all touchables):** scale 0.98 over 120 ms plus Android ripple; a second press within 600 ms is ignored.
- **Tile:** icon at 40 over a wrapping label. Selected: 2 px ink border and a green tick.
- **Chip:** hugs its label. Selected: 2 px ink border. Without `onPress` it is a plain label, not a button.
- **Card:** `surface` with a hairline. Never nested.
- **Field:** 2 px outline, muted at rest, blue focused, amber with icon and words on error.
- **StatusRow:** channel icon, name, then status icon and word in its tone; optional retry button.
- **Banner:** full-width `raised` strip with icon and label; optional text action.
- **Sheet:** closes on system Back and outside tap.
- **TopBar:** title and Back.
- **VoiceHill:** the line drawing and microphone meter, on listening and recording only. Sits on `bg`. With animations removed it shows a level bar.
- **HillStill:** the painted picture (day or night by theme) for welcome, intros and empty states.

**Icons:** Material Design Icons. Outline at 24 in chrome, filled at 40 in the picture grid. No emoji.

**Motion:** one curve, `cubic-bezier(0.22, 1, 0.36, 1)`. 120 ms press, 300 ms state change, 400 ms hill flattening. Nothing loops except the hill while the microphone is open.

## Do's and Don'ts

- **Do** write plain, calm labels: a verb, or a verb and an object. No exclamation marks.
- **Do** show "Unknown" as a word, never a blank, dash or guess.
- **Don't** use swipe, long-press, double-tap, drag or a time limit the user cannot stop.
- **Don't** put the hill or the picture on confirm, sending, active incident, forms, settings or the report card.
- **Don't** use dynamic colour, gradients or glow in the interface.
