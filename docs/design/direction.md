# Awaz — design direction

Confirmed by the owner on 2026-12-08. This file wins over any skill's default taste and over the PRD where they differ on look or layout. Change it only after an interview (see `CLAUDE.md`).

## The five lines

- **Product.** Awaz lets a person whose speech is hard to understand report an emergency to 112 by saying a few words.
- **Character.** Steady, blunt, legible. Never alarmist, never cute.
- **World.** Public-safety signage and emergency equipment: wayfinding signs, the labelled switch on a fire panel, ambulance livery. Things made to be read once, fast, by someone under stress.
- **Moments.** (1) The confirmation message, set very large. The message is the hero, not the button. (2) The voice hill (below): a painted picture where the app is calm, and a line drawing as the microphone level meter.
- **Signature.** The "what I heard" strip: each recognised phrase is a chip, and selecting a chip marks the line of the message it produced. Used on the confirm screen, the caregiver page and the dispatcher console. Nowhere else.

## The surreal hint: the voice hill

One motif, used sparingly. A landscape drawn by the user's own voice, with one out-of-place object in it. It has two forms.

**The picture** (D11): a painted surreal scene in the manner of Magritte. A calm hill under a wide sky, one lit window standing alone with no house, and the disc low on the horizon. Matte paint, real light and texture, no people, no text in the image. Used on the welcome screen, enrolment intro, practice intro, empty states and the web not-found / expired-link / empty-queue states. Wherever a plan says "the hill as a still", it means this picture. Its window is always lit. Day sky in the light theme, night sky in the dark one; painted by `scripts/paint-scene.py`.

**The line drawing:** the live level meter on the listening and recording screens. The rest of this section describes it.

- **Contours.** Seven thin horizontal lines. While the user speaks, the lines rise into a ridge whose height follows the microphone level. When the app recognises a phrase, the lines flatten into evenly spaced rules, like ruled paper, and the recognised words sit on them. Unclear sound becomes a readable line: that is the product, drawn.
- **The disc.** A flat circle low on the horizon, one third hidden behind the front ridge. Its colour is the state: neutral when idle, blue while listening, green when understood, amber when unsure.
- **The window.** A small rectangle with a cross mullion standing alone on the front ridge, with no house around it. It is lit (amber fill) while the app is listening or once someone has acknowledged, and unlit otherwise. Someone is home; someone is listening.

Rules for the motif:

- The line drawing is geometry only: lines, one circle, one rectangle. No gradients, glow, blur, grain or particles.
- Flat fills from the tokens. Stroke width 1.5.
- **Allowed:** the places listed above for the picture and the line drawing, and nowhere else.
- **Never:** confirm, sending, active incident, forms, settings, the dispatcher report card, or anywhere a person is reading facts in a hurry.
- With "remove animations" on, the hill does not move: lines stay flat and a plain level bar shows the microphone level.

## Colour

Neutral graphite surfaces. Colour means something or it is absent. The meanings follow safety-sign convention.

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#FAFAFA` | `#141415` | Page |
| `surface` | `#FFFFFF` | `#18181A` | Cards, sheets |
| `raised` | `#F1F1F2` | `#232325` | Inputs, pressed rows, chips |
| `hairline` | text at 10% | text at 10% | Borders, dividers |
| `text` | `#171717` | `#EDEDED` | Primary text |
| `textSecondary` | `#4A4A4A` | `#B4B4B8` | Supporting text |
| `textMuted` | `#6B6B6B` | `#8E8E94` | Meta, captions and disabled button labels |
| `action` | `#171717` | `#EDEDED` | Ordinary primary buttons |
| `onAction` | `#FFFFFF` | `#141415` | Label on `action` |
| `sos` | `#C8102E` | `#C8102E` | SOS and Send only |
| `sosPressed` | `#A50D26` | `#A50D26` | Pressed state of the above |
| `onSos` | `#FFFFFF` | `#FFFFFF` | Label on `sos` |
| `ok` | `#147F3C` | `#4CC38A` | Delivered, acknowledged, understood |
| `warn` | `#B35208` | `#F2A93B` | Retrying, unsure, needs attention |
| `info` | `#1D4ED8` | `#8AB4FF` | Listening, links, focus ring |

- **Red is reserved.** `sos` appears on the SOS control and the Send button and nowhere else. Cancel, delete and errors are never red: Cancel is neutral, errors use `warn` with an icon and words.
- The same red in both themes, like a physical sign.
- These values are starting points. The contrast test in `packages/shared` decides: text pairs must reach 4.5:1, UI boundaries 3:1. If a pair fails, change the token, never the threshold.
- Colour never carries meaning alone. Every status has an icon and a word.
- Light theme is designed first. Dark follows the system setting and gets its own screenshots.
- No Material You dynamic colour: the palette is fixed so red always means the same thing.

## Type

- **Latin:** Atkinson Hyperlegible Next. Built for low vision; letterforms are hard to confuse.
- **Bengali:** Noto Sans Bengali. **Hindi:** Noto Sans Devanagari.
- **Figures and codes** (coordinates, times, phone numbers, incident IDs): Atkinson Hyperlegible Mono, tabular.
- Weights: 400 and 500. 600 only on primary action labels and the confirmation message.
- Sentence case everywhere. No uppercase labels, no italics, no letter spacing on Bengali or Devanagari.

Mobile scale (sp, so it follows the system font size):

| Role | Size / line height | Use |
|---|---|---|
| `display` | 40 / 48 | Confirmation message. Steps down to 32 / 40 past 90 characters. Never below 28 |
| `headline` | 28 / 36 | Screen titles, "Help requested" |
| `title` | 22 / 28 | Card titles, button labels on 96 dp actions |
| `bodyLarge` | 18 / 26 | Default body text |
| `body` | 16 / 24 | Supporting text |
| `caption` | 14 / 20 | Meta. Nothing in the app is smaller than this |

- Bengali and Devanagari multiply line height by 1.25 and are tested for clipped marks at font scale 2.0.
- Web uses the same roles. The dispatcher console may add a 12 / 16 mono role for dense meta; nothing else goes below 14.

## Layout and touch

- 4 dp grid. Scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 96.
- Screen edge padding 20. Gap between any two touch targets at least 12; between Send and anything else at least 16.
- Heights: emergency primary actions 96 dp; other primary actions 64; secondary 64; quick-reply tiles at least 88; picture-grid tiles at least 104. Nothing tappable under 48 × 48.
- Primary actions are full width and sit at the bottom, so either hand reaches them. Nothing important lives only in a corner.
- One primary action per screen.
- Every screen scrolls when content overflows at font scale 2.0. Nothing is truncated with an ellipsis if it is part of the message.
- Radius: controls 12, cards and tiles 16, bottom sheets 28 on the top corners. Nested radius = outer minus padding, never under 4.
- Depth: hairlines and surface steps. A soft neutral shadow is allowed on a floating sheet in the light theme only.

## Interaction

- **No precise or timed gestures.** No swipe-to-confirm, no long-press, no double-tap, no drag. Every action is one tap on a large target.
- **Accidents are cheap to undo, not hard to make.** SOS opens listening, not sending, so a mistaken press costs one tap on Cancel.
- **Tremor guard.** Every button ignores a second press within 600 ms. Send can never fire twice.
- **No time limits.** Nothing disappears or auto-advances on a timer the user cannot stop, except the opt-in no-response escalation, which shows its countdown and an "I'm here" button.
- **Structure is Material 3.** Top app bar for context, system Back always works, bottom sheets and snackbars behave as Android users expect. The brand shows through colour, type and shape, not through invented navigation.
- **Back during an incident** returns to home, where the SOS control is replaced by "Return to incident". It never ends the incident.
- Haptic on SOS press and on "Help requested".

## Icons

- One set on both platforms: Material Design Icons (`MaterialCommunityIcons` from `@expo/vector-icons` in the app, `@mdi/js` paths on the web).
- Outline variants in chrome at 24 dp (18 px on the dispatcher console). Filled variants in the picture grid at 40 dp, where recognisability matters most.
- Icons take the colour of their text role. A status icon takes its status colour.
- No emoji anywhere in the interface.

## Motion

- One curve, `cubic-bezier(0.22, 1, 0.36, 1)`. Press feedback 120 ms; sheets and state changes 300 ms; the hill flattening 400 ms.
- Press is a scale to 0.98 plus the Android ripple. State changes cross-fade. Nothing bounces, pulses or loops, except the hill while the microphone is open.
- Animate transform and opacity only.
- Respect the system "remove animations" setting everywhere.

## Words

- Three languages from the start: English, Bengali, Hindi. More will be added, so no layout may depend on English word lengths.
- Plain, short, calm. "Help requested", not "Emergency alert dispatched successfully!". No exclamation marks.
- Buttons are a verb, or a verb and an object: "Send", "Say it again", "Show pictures".
- Dignity: "person with a speech disability". Never "patient" or "victim". The user's name comes first.
- Unknown is shown as the word "Unknown", never as a blank, a dash or a guess.
- In any non-production build the emergency number is labelled "Simulated 112" wherever it appears.

## Web surfaces

- **Caregiver page** (`/i/[token]`): phone first, 360 to 430 wide, because it opens from an SMS link. Same tokens and type as the app. One primary action: call 112 with the script on screen.
- **Dispatcher console** (`/dispatch`): desktop, 1280 and up. Denser: 14 px body, 32 to 36 px rows, a queue on the left, the report in the middle, the conversation on the right. It is an operator's tool, so precision and scanability outrank expression.
- Both carry a quiet banner in non-production builds: "Demo. Not connected to 112."

## Never

- Gradients, gradient text, glows, coloured shadows, glass, blur, grain, blobs.
- Violet, lavender or indigo anywhere.
- Emoji, sparkles, badges like "New" or "AI".
- A circular SOS button with a pulsing halo.
- Cards inside cards. Shadows on the dark theme.
- Default Tailwind palette classes, default shadcn components, Inter, Roboto as a brand choice.
- Uppercase tracked labels, centred body text, greeting headlines.
- Invented facts, numbers, reviews or claims in any copy.
- Anything that moves because the user scrolled.
