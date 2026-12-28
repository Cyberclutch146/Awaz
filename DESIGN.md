---
name: Awaz
description: Emergency reporting for people whose speech is hard to understand. Read once, fast, under stress.
colors:
  bg: "#E9EFEC"
  surface: "#FFFFFF"
  raised: "#D9E3DE"
  hairline: "#10231C24"
  border: "#5F7469"
  text: "#10231C"
  text-secondary: "#3B4F47"
  text-muted: "#4E6259"
  action: "#1B4637"
  action-edge: "#0A2018"
  on-action: "#FFFFFF"
  sos: "#CE1B35"
  sos-pressed: "#A81229"
  sos-edge: "#7A0A1B"
  on-sos: "#FFFFFF"
  lamp: "#FFC247"
  on-lamp: "#10231C"
  sign: "#1B4637"
  on-sign: "#FFFFFF"
  ok: "#0E6B37"
  warn: "#964300"
  info: "#1D4ED8"
  dark-bg: "#0B1322"
  dark-surface: "#152037"
  dark-raised: "#1F2D49"
  dark-hairline: "#EEF2F824"
  dark-border: "#7888A6"
  dark-text: "#EEF2F8"
  dark-text-secondary: "#BAC5D8"
  dark-text-muted: "#9AA7BF"
  dark-action: "#EEF2F8"
  dark-action-edge: "#8E9BB3"
  dark-on-action: "#0B1322"
  dark-sos: "#D9203B"
  dark-sos-pressed: "#A81229"
  dark-sos-edge: "#7A0A1B"
  dark-on-sos: "#FFFFFF"
  dark-lamp: "#FFC247"
  dark-on-lamp: "#10231C"
  dark-sign: "#1B4637"
  dark-on-sign: "#FFFFFF"
  dark-ok: "#55CB93"
  dark-warn: "#FFA264"
  dark-info: "#8AB4FF"
typography:
  sos: { fontFamily: "Atkinson Hyperlegible Next", fontSize: "72px", lineHeight: "80px" }
  message: { fontFamily: "Atkinson Hyperlegible Next", fontSize: "32px", lineHeight: "40px" }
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
  button-neutral: { backgroundColor: "{colors.surface}", textColor: "{colors.text}", rounded: "{rounded.control}", height: "64px" }
  button-disabled: { backgroundColor: "{colors.raised}", textColor: "{colors.text-muted}" }
  tile: { backgroundColor: "{colors.surface}", rounded: "{rounded.card}", height: "104px" }
  sign: { backgroundColor: "{colors.sign}", textColor: "{colors.on-sign}", rounded: "{rounded.card}" }
  card: { backgroundColor: "{colors.surface}", rounded: "{rounded.card}", padding: "20px" }
  field: { backgroundColor: "{colors.surface}", textColor: "{colors.text}", rounded: "{rounded.control}", height: "64px" }
---

# Design System: Awaz

A record of what is built. **`docs/design/direction.md` is the authority**: where the two differ, it wins and this file is fixed. Values in code come from `packages/shared/src/tokens.ts`, and its contrast test decides colour changes.

## Overview

**Creative North Star: "The emergency sign", in the colours of the painted hill.** Public-safety signage and emergency equipment: things made to be read once, fast, by someone under stress. Steady, blunt, legible. Never alarmist, never cute.

**Key characteristics:**
- Hill green, night blue and window yellow, with one red
- Buttons are keys with a solid edge; what cannot be pressed has none
- The message sits on a sign plate, the same on every screen and on the web
- Very large targets, one primary action per screen
- English, Bengali and Hindi, all at font scale 2.0

## Colors

- **Signal red** (`sos`): the SOS control and Send. Nowhere else, in either theme.
- **Hill green** (`action`; ink white at night): every other primary button.
- **Sign green** (`sign`): the message plate only, the same in both themes.
- **Window yellow** (`lamp`): heard, chosen, or waiting for a look. Always behind dark text.
- **Green** (`ok`), **rust** (`warn`), **blue** (`info`): delivered; unsure or failed; listening, links and focus.

**The Reserved Red Rule.** Cancel, delete and errors are never red.

**The Never-Alone Rule.** Every status has an icon and a word.

**The Night Rule.** Listening and recording are always dark.

## Typography

Atkinson Hyperlegible Next for Latin, Noto Sans Bengali and Noto Sans Devanagari for the other scripts, Atkinson Hyperlegible Mono for coordinates, times, phone numbers and IDs.

Weights 400 and 500 for reading, 600 for labels, 700 for headings, SOS and the message. Sentence case, no italics. Sizes are in sp. Bengali and Devanagari multiply line height by 1.25.

## Layout

4 dp grid. Screen edge 20. At least 12 between touch targets, 16 around Send. Primary actions are full width and pinned to the bottom. Every screen scrolls at font scale 2.0, where only the first action stays pinned (both rows on listening and recording); tile grids drop from three columns to two at 1.5. Nothing tappable is under 48 × 48.

## Elevation & Depth

Flat, except that anything pressable stands on a solid lower edge (4, or 8 for SOS) that closes when pressed. The only shadow is on a bottom sheet in light theme.

## Shapes

Controls 12, cards and tiles 16, sheet top corners 28.

## Components

All are in `apps/mobile/src/ui`; the web versions are in `apps/web/src/ui`. Screens use these for text and touch. `/dev/gallery` shows each one.

- **Touchable:** the key under every button, tile, chip and row: `border` outline, solid lower edge, ripple. A second press within 600 ms is ignored, and presses are held when a screen appears.
- **Button:** `sos`, `action`, `neutral`, `quiet`; 64 or 96 high. Disabled is flat, with no edge and a muted label, never faded. `slab` is the SOS control on home, with the hill lines pressed into it.
- **Sign:** the message plate, with an inner line and the picture of the problem. A chosen chip lights its line in yellow.
- **Pictogram:** the twelve pictures of the problem. Yellow marks the place.
- **Tile:** picture over a wrapping label. Chosen: yellow with a tick.
- **Group, Row, RowButton:** joined rows for lists and settings.
- **Choice:** one of a few, as joined keys. No sliders.
- **Chip:** hugs its label. Chosen: yellow with a tick. Without `onPress` it is a plain label, not a button.
- **Card:** `surface`, no outline and no edge, because it cannot be pressed. Never nested.
- **Field:** 2 px `border` outline, blue focused, rust with icon and words on error.
- **StatusRow:** channel icon, name, then status icon and word in its tone; optional retry button.
- **Banner:** full-width `raised` strip with icon and label; optional text action.
- **Sheet:** closes on system Back and outside tap.
- **TopBar:** title and Back.
- **VoiceHill:** the line drawing and microphone meter, on listening and recording only, always at night. With animations removed it shows a level bar.
- **HillStill:** the painted picture (day or night by theme) for welcome, intros and empty states.

**Icons:** our own pictures for the problem, Material Design Icons (outline, 24) for everything else. No emoji.

**Motion:** one curve, `cubic-bezier(0.22, 1, 0.36, 1)`. 120 ms press, 300 ms state change, 400 ms hill flattening. Nothing loops except the hill while the microphone is open.

## Do's and Don'ts

- **Do** write plain, calm labels: a verb, or a verb and an object. No exclamation marks.
- **Do** show "Unknown" as a word, never a blank, dash or guess.
- **Don't** use swipe, long-press, double-tap, drag or a time limit the user cannot stop.
- **Don't** put the hill or the picture on confirm, sending, active incident, forms, settings or the report card.
- **Don't** use dynamic colour, gradients or glow in the interface.
