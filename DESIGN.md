---
name: Swasthya Vaani
description: A multilingual health companion kept the way Indian homes keep their days, on the wall-calendar leaf.
colors:
  kalnirnay-red: "hsl(355 74% 45%)"
  red-wash: "hsl(355 70% 95%)"
  on-red: "hsl(40 60% 99%)"
  marigold: "hsl(44 100% 48%)"
  marigold-wash: "hsl(44 100% 90%)"
  marigold-ink: "hsl(38 100% 34%)"
  leaf-green: "hsl(150 60% 30%)"
  green-wash: "hsl(150 40% 92%)"
  alarm-red: "hsl(358 78% 38%)"
  leaf-paper: "hsl(42 45% 96%)"
  leaf-white: "hsl(40 60% 99.5%)"
  calendar-black: "hsl(24 13% 9%)"
  ink-muted: "hsl(28 9% 37%)"
  dust: "hsl(40 30% 92%)"
  rule: "hsl(40 27% 85%)"
  field-stroke: "hsl(30 10% 62%)"
  shell-ink: "hsl(36 18% 74%)"
  shell-active: "hsl(44 100% 52%)"
  wall: "hsl(36 28% 88%)"
typography:
  display:
    fontFamily: "\"Anek Latin\", \"Anek Devanagari\", \"Anek Bangla\", \"Anek Telugu\", \"Anek Tamil\", \"Anek Kannada\", \"Anek Gujarati\", system-ui, sans-serif"
    fontSize: "7.5rem"
    fontWeight: 800
    lineHeight: 0.86
    letterSpacing: "-0.02em"
    fontFeature: "\"tnum\" 1, \"lnum\" 1"
    fontVariation: "\"wdth\" 78"
  headline:
    fontFamily: "\"Anek Latin\", \"Anek Devanagari\", \"Anek Bangla\", \"Anek Telugu\", \"Anek Tamil\", \"Anek Kannada\", \"Anek Gujarati\", system-ui, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.015em"
    fontVariation: "\"wdth\" 84"
  title:
    fontFamily: "\"Anek Latin\", \"Anek Devanagari\", \"Anek Bangla\", \"Anek Telugu\", \"Anek Tamil\", \"Anek Kannada\", \"Anek Gujarati\", system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.25
  body:
    fontFamily: "\"Anek Latin\", \"Anek Devanagari\", \"Anek Bangla\", \"Anek Telugu\", \"Anek Tamil\", \"Anek Kannada\", \"Anek Gujarati\", system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.375
    fontFeature: "\"tnum\" 1"
  dose-time:
    fontFamily: "\"Anek Latin\", system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.75rem
    fontFeature: "\"tnum\" 1"
  label:
    fontFamily: "\"Anek Latin\", \"Anek Devanagari\", system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
    letterSpacing: "0.08em"
rounded:
  sm: "10px"
  md: "12px"
  lg: "14px"
  dialog: "16px"
  pill: "999px"
spacing:
  gutter: "16px"
  leaf-inset: "20px"
  tile-gap: "10px"
  tap: "44px"
  control: "48px"
  control-hero: "56px"
  tab-bar: "72px"
components:
  button-primary:
    backgroundColor: "{colors.kalnirnay-red}"
    textColor: "{colors.on-red}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "48px"
  button-outline:
    backgroundColor: "{colors.leaf-white}"
    textColor: "{colors.calendar-black}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "48px"
  button-outline-hover:
    backgroundColor: "{colors.dust}"
  button-destructive:
    backgroundColor: "{colors.alarm-red}"
    textColor: "{colors.on-red}"
    rounded: "{rounded.md}"
    height: "48px"
  button-take:
    backgroundColor: "{colors.leaf-white}"
    textColor: "{colors.calendar-black}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "36px"
  button-voice:
    backgroundColor: "{colors.calendar-black}"
    textColor: "{colors.leaf-paper}"
    rounded: "{rounded.md}"
    size: "56px"
  button-voice-recording:
    backgroundColor: "{colors.kalnirnay-red}"
    textColor: "{colors.on-red}"
  input-field:
    backgroundColor: "{colors.leaf-white}"
    textColor: "{colors.calendar-black}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "48px"
  input-search:
    backgroundColor: "{colors.leaf-white}"
    textColor: "{colors.calendar-black}"
    rounded: "{rounded.md}"
    padding: "0 16px 0 48px"
    height: "56px"
  chip-symptom:
    backgroundColor: "{colors.leaf-white}"
    textColor: "{colors.calendar-black}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "48px"
  chip-symptom-selected:
    backgroundColor: "{colors.calendar-black}"
    textColor: "{colors.leaf-paper}"
  tag-prescription:
    backgroundColor: "{colors.red-wash}"
    textColor: "{colors.kalnirnay-red}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  tag-next:
    backgroundColor: "{colors.marigold}"
    textColor: "{colors.calendar-black}"
    rounded: "{rounded.pill}"
    padding: "1px 8px"
  leaf:
    backgroundColor: "{colors.leaf-white}"
    textColor: "{colors.calendar-black}"
    rounded: "{rounded.lg}"
    padding: "12px 20px 16px"
  sheet:
    backgroundColor: "{colors.leaf-white}"
    textColor: "{colors.calendar-black}"
    rounded: "{rounded.lg}"
    padding: "12px 16px"
  tile-scan:
    backgroundColor: "{colors.kalnirnay-red}"
    textColor: "{colors.on-red}"
    rounded: "{rounded.lg}"
    padding: "16px"
    height: "120px"
  urgent-band:
    backgroundColor: "{colors.kalnirnay-red}"
    textColor: "{colors.on-red}"
    rounded: "{rounded.lg}"
    padding: "16px 20px"
  tab-bar:
    backgroundColor: "{colors.calendar-black}"
    textColor: "{colors.shell-ink}"
    height: "72px"
  tab-bar-active:
    textColor: "{colors.shell-active}"
  dialog:
    backgroundColor: "{colors.leaf-white}"
    textColor: "{colors.calendar-black}"
    rounded: "{rounded.dialog}"
    padding: "24px"
---

# Design System: Swasthya Vaani

## Overview

**Creative North Star: "The Kalnirnay Day Leaf"**

Swasthya Vaani keeps medicines the way an Indian household keeps its days: on the wall-calendar leaf. The working surface is a warm white sheet with a thick red top edge, a monumental red date numeral, and the day's doses printed underneath as rows, each with a state mark. Red and calendar black do almost all the work. Marigold marks "today / next" and leaf green marks "taken". The whole app sits in a single phone-width column. On a desktop that column stands against a warm wall, with a small colophon in the margin.

It is dense the way a printed calendar is dense, not the way a dashboard is. There are few surfaces, the type is heavy and condensed for numbers and titles, figures are tabular everywhere, and hairline rules divide rows instead of boxing them. The system is built for older eyes first. Body text is at least 17px, controls are 48–56px tall, taps are never smaller than 44px, and large text and high contrast are full token sets, not afterthoughts. One Indic-wide type family (Anek, with a cut per script) carries all eight languages, so Hindi, Tamil or Bengali text has the same weight and voice as English.

It rejects the look it replaced: purple-to-teal gradient headers, a grid of same-size quick-action cards, and stock component-library cards.

**Key Characteristics:**
- Calendar leaf with a 6px red top edge as the signature surface
- Red and black on warm leaf paper; marigold = next, green = taken
- Condensed, extra-bold numerals and titles; tabular figures throughout
- Dose states shown as printed marks: filled disc, open ring, struck dash
- Phone-width column (max 440px) with a black bottom tab bar on every platform
- Large text and high contrast are complete token sets

## Colors

A printed-calendar palette: red and near-black ink on warm paper, with two signal colours (marigold, leaf green), each with one job.

### Primary
- **Kalnirnay Red** (`kalnirnay-red`): The calendar's voice. Used for the leaf top edge, the date numeral, the month strip, primary buttons, the Scan tile, the missed-dose dash and strike-through, the urgent-help band, the focus ring and the text caret. Text and icons on it use **On-Red** (`on-red`).
- **Red Wash** (`red-wash`): Tinted background behind red text on small tags such as "Prescription required".

### Secondary
- **Marigold** (`marigold`): "Today / next" only. Fills the "in 3 h" tag on the next dose and the text-selection tint. Calendar black text sits on it.
- **Marigold Ink** (`marigold-ink`): The darker marigold used for strokes that have to be visible on paper, above all the open-ring mark for the next dose. Plain marigold is too light to read as a thin line.
- **Marigold Wash** (`marigold-wash`): A soft marigold ground, used sparingly (the OTP-sent icon disc on login).

### Tertiary
- **Leaf Green** (`leaf-green`): Taken and safe. Used for the filled taken mark, the "Taken" word, the checked switch track, and the diamond bullets on health tips and remedies.
- **Green Wash** (`green-wash`): A soft green ground behind green text on confirmation pills (the scanner's read-confirmed tag).

### Neutral
- **Leaf Paper** (`leaf-paper`): The app column's background, a warm off-white.
- **Leaf White** (`leaf-white`): Leaves, sheets, fields, dialogs, the outline button fill. Slightly whiter than the paper, so a leaf reads as a separate sheet.
- **Calendar Black** (`calendar-black`): Body ink, outline-button strokes, the voice button, selected chips, and the tab bar (`shell`).
- **Ink Muted** (`ink-muted`): Secondary text such as dose detail, subtitles and Saka dates.
- **Dust** (`dust`): Muted fills. Hover on outline and ghost controls, category tags, skeletons.
- **Rule** (`rule`): Hairlines between dose rows, sheet borders, the rule under the date block.
- **Field Stroke** (`field-stroke`): The 1.5px border on resting inputs and unselected chips. Also the scrollbar thumb.
- **Shell Ink** / **Shell Active** (`shell-ink`, `shell-active`): Inactive and active tab-bar labels on the black shell. The active tab is marigold with a 3px marigold tick at the top edge.
- **Wall** (`wall`): The desktop backdrop behind the phone column.
- **Alarm Red** (`alarm-red`): Destructive actions only (delete a reminder, sign out). It is deeper than Kalnirnay Red so the two never get confused.

Dark mode keeps the same roles on warm charcoal. Red and green get lighter (`356 80% 62%`, `150 45% 52%`), marigold ink becomes plain marigold, and the shell turns almost black. High contrast switches to pure black on white with black borders, a deeper red (`355 90% 32%`) and a deeper green. In dark high contrast, yellow (`50 100% 55%`) takes over the primary and ring roles. All tokens are HSL triplets in `src/index.css`, and HSL is the canonical format.

### Named Rules
**The One Job Rule.** Each signal colour means one thing. Marigold means next or today. Green means taken. Red means the calendar's voice, missed, or urgent. Never use green for decoration or marigold for a generic highlight.

**The Ink Stroke Rule.** A thin mark or stroke in marigold uses Marigold Ink, never plain Marigold. Plain Marigold is only for fills under black text.

## Typography

**Display Font:** Anek (Latin, Devanagari, Bangla, Telugu, Tamil, Kannada, Gujarati cuts, variable `wdth` 75–125 and `wght` 400–800), falling back to system-ui
**Body Font:** The same Anek stack
**Label/Mono Font:** None. Figures use Anek's tabular numerals (`tnum`), which the body turns on globally.

**Character:** One family in every script, used two ways. Titles and numbers are narrow and extra-bold, like the type on a printed calendar. Body text stays at normal width so it reads easily.

### Hierarchy
- **Display** (800, 7.5rem, line-height 0.86, width 78%): The red date numeral on today's leaf (7rem on the 404 page). Only for a calendar date.
- **Headline** (800, 2.125rem on inner screens and 2.6rem on the medicine name and login, line-height 0.95–1, width 84%, tracking -0.015 to -0.02em): Page titles in the page header, medicine names, and result titles on the scanner and symptom leaves (1.9–2rem).
- **Title** (700, 1.25–1.75rem): Section heads such as "Health tips", the weekday on the leaf (1.75rem), and dialog titles (1.25rem).
- **Body** (400–600, 1.0625rem, line-height about 1.375): Medicine names in dose rows (600), descriptions, list text. Never smaller than 1rem for content meant to be read.
- **Dose time** (700, 1.125rem, tabular): The time column in dose rows. All times share one aligned column.
- **Meta** (400–700, 0.875–0.95rem): Dose detail, "2 of 3 taken", tile subtitles, tags (0.8–0.875rem, bold).
- **Label** (700, 0.8125rem, 0.08em tracking, uppercase): Used for exactly two things: the month and Saka-month strip at the top of the leaf, and the column heads of the dosage table.
- **Tab label** (600, 0.75rem): Bottom navigation only.

### Named Rules
**The Tabular Rule.** Every figure is tabular and lining. Times, dates, doses and counts always line up in a column.

**The Condensed-Is-For-Print Rule.** Narrow widths (78% and 84%) are only for the date numeral and headline titles. Body, labels and controls stay at normal width.

## Layout

The whole app is one column, at most 440px wide and at least the full viewport height, centred on the warm wall. From 640px up the column gets a 1px outline and a long soft drop shadow, so it reads as a phone on a desk. From 1024px up a colophon (monogram, condensed name, one-line description, the eight language names, reset link) fills the left margin, and the one-line demo banner at the top of the column is hidden. The column layout applies on every platform. There is no wide desktop layout.

Inside the column the side gutter is 16px. Leaves are inset 16px from the edges and have 20px of inner padding. Home reads from the top down: the header row (monogram, name and greeting, language chip, theme toggle), today's leaf, the search field with the voice button, then two action tiles side by side with a 10px gap. The tiles are deliberately different: Scan is red, Symptoms is a white sheet. Inner screens open with a page header, a full-width leaf with a red top edge and a condensed title. The black tab bar is fixed to the bottom of the column and is 72px tall plus the safe-area inset. Page content reserves 5.5rem plus the safe area below it.

Rows are separated by hairline rules, not by gaps between cards. Dose rows are a four-column grid (mark 1.25rem, time 3.25rem, name and detail, action) with 10px vertical padding. Large text scales the root font size to 118.75%. Every size is in rem, so the whole layout grows together.

## Elevation & Depth

The system is almost flat and uses tonal layers. Depth comes from paper on paper: leaf white on leaf paper, and the column on the wall. A leaf lifts slightly off the page with a 1px rule line below it and a soft, offset shadow. Floating layers (the suggestions list, dialogs) use one diffuse shadow each. Nothing else casts a shadow. There are no hard offset shadows and no glows, apart from the pulsing red ring on the voice button while it records.

### Shadow Vocabulary
- **Leaf lift** (`--shadow-leaf`: `0 1px 0 hsl(40 27% 85%), 0 8px 24px -16px hsl(24 30% 20% / 0.25)`): Calendar leaves only.
- **Column on wall** (`--shadow-column`: `0 0 0 1px hsl(36 20% 78%), 0 30px 80px -30px hsl(24 30% 20% / 0.35)`): The app column, 640px and up.
- **Popover** (`0 16px 40px -16px hsl(24 30% 10% / 0.4)`): The search-suggestion list.
- **Dialog** (`0 24px 60px -20px hsl(24 30% 10% / 0.45)`): Modal dialogs.
- **Page-header rule** (`0 1px 0 hsl(var(--border))`): Under the inner-screen page header. It is a printed rule, not a lift.

### Named Rules
**The Paper-On-Paper Rule.** Show depth with a whiter sheet and a rule line first. Add a shadow only for the leaf, the column and true overlays.

## Shapes

The shapes come from paper. A leaf has square top corners under its 6px red edge, like a page torn from a wall calendar, and 14px rounded bottom corners. Sheets are rounded 14px on all corners with a 1px rule border. Buttons, fields and the voice button are rounded 12px. The small Take button is 10px. Dialogs are 16px. Chips, tags, the language chip and the switch are full pills. Control borders are 1.5px, in calendar black at 80–85% for actions and field-stroke grey for resting inputs. This weight makes controls look printed, not etched.

The dose-state marks are a small set of printed glyphs, all 1.25rem. **Taken** is a filled leaf-green disc. **Next** is an open ring with a 3px marigold-ink stroke. **Upcoming** is an open ring with a 2.5px calendar-black stroke. **Missed** is a 3px red dash, and the medicine name is struck through in red. Bullets are also drawn shapes: a rotated green square (diamond) for tips and remedies, and a short rounded dash for warnings and urgent lists.

### Named Rules
**The Red Edge Rule.** A 6px Kalnirnay Red top border marks a calendar leaf: today's leaf, inner-screen page headers, the medicine-detail header, and the result leaves on the scanner and symptom checker. This is the system's signature. Put it on full leaves only. Never add it to buttons, tiles or small cards.

## Components

### Buttons
Solid and confident. Each looks like a printed stamp.
- **Shape:** Gently rounded (12px). Default height 48px, small 40px, large 56px, icon 44px square.
- **Primary:** Kalnirnay Red fill, On-Red text, 20px horizontal padding, 0.975rem semibold. Hover goes to 90% opacity.
- **Outline:** 1.5px calendar-black stroke at 80% opacity on leaf white. Hover fills with dust.
- **Destructive:** The trigger is a ghost button with Alarm Red text and a 10% Alarm Red hover wash. The solid Alarm Red fill appears only on the confirming action inside the alert dialog.
- **Hover / Focus / Active:** Background colour transitions. Pressing scales to 0.98. Focus shows a 3px ring-coloured ring with a 2px offset. The global `:focus-visible` is a 3px red outline, offset 2px.
- **Take (dose row):** A labelled outline button, 36px tall, 10px radius, 1.5px black stroke, with the bold word "Take". An invisible hit area extends 4px on every side. Its aria-label names the medicine and the time.

### Chips
- **Symptom chips:** Full pills, 48px tall, 1.5px field-stroke border on leaf white. When selected they fill calendar black with paper-coloured text and a leading check icon. Hover turns the border black.
- **Tags:** Small pills in 0.8–0.875rem bold. Category tags are dust. Prescription tags are red text on red wash. The next-dose countdown is black text on marigold. "From your scan" is marigold.

### Cards / Containers
- **Leaf:** Leaf white, 6px red top edge, square top corners, 14px bottom corners, leaf-lift shadow, 20px inner padding. It opens with a short leaf-turn animation (520ms, rotating -8deg on X, expo-out). Sections inside a leaf are divided by rules. A leaf never contains another card.
- **Sheet:** Leaf white, 1px rule border, 14px radius, no shadow. Used for search results, reminder rows, Help contact lists, the Symptoms tile and the profile row. Interactive sheets turn their border 50% black on hover.
- **Scan tile:** A solid red block, at least 120px tall. Camera icon at the top, bold title and subtitle at the bottom.
- **Urgent band:** A solid red block with On-Red text and a 14px radius. The headline "Get medical help now" is 1.35rem extra-bold with an alert icon, followed by the emergency advice and a dashed list. It sits above symptom results with `role="alert"`.
- **Shell slab:** The black shell also forms the camera viewport and the one-line demo banner.

### Inputs / Fields
- **Style:** 48px tall, 12px radius, 1.5px field-stroke border, leaf white fill, 1.05rem text, muted placeholder, red caret.
- **Search field:** 56px tall with a 1.5px black border (85% opacity) and a leading search icon. It sits beside a 56px black voice button. While recording, the voice button turns red and a red ring pulses outward (1.2s).
- **Focus:** The border turns calendar black, plus a 3px ring at 30% opacity.
- **Disabled:** 50% opacity.
- **Selects** follow the field style. **Switches** are 28×48px pills, green when on and field-stroke grey when off, with a leaf-white thumb.

### Navigation
- **Tab bar:** Black shell, fixed to the bottom of the column, 72px tall, five equal tabs (Home, Symptoms, Reminders, Profile, Help). Each tab has a 22px line icon above a 0.75rem semibold label. Inactive tabs are shell-ink. The active tab is marigold, its icon stroke thickens from 1.9 to 2.4, and a 3px marigold tick scales in at the top edge. It is the same on every platform.
- **Page header:** Back control (44px, arrow + "Back") and an optional action on one row, then the condensed headline and an optional muted subtitle.

### Day Leaf (signature)
Today's leaf on Home. At the top is the month and year strip on the left and the Saka month on the right, in red capitals. In English the Saka month also appears in Hindi. Below that is the red date numeral beside the weekday and, underneath it, the weekday in Hindi with the full Saka date. After a rule comes a "Today's doses" head with a "n of m taken" count, then the dose rows. Each row has its state mark, the tabular time, the medicine name on line one, and on line two the state word or countdown tag with dosage and food instruction, with the Take action or the green "Taken" at the end of the row.

## Do's and Don'ts

### Do:
- **Do** put a calendar leaf's 6px Kalnirnay Red top edge only on full-width leaves and page headers, with square top corners and 14px bottom corners.
- **Do** show dose state with the four printed marks (filled green disc, marigold-ink open ring, black open ring, red dash with red strike-through), always next to a word or an action label.
- **Do** set every figure tabular, and set dates and titles in condensed 800-weight Anek (78% width for numerals, 84% for titles).
- **Do** keep controls 48px tall (56px for the primary search row) with a 44px minimum tap area, and body text at 1.0625rem or larger.
- **Do** make the two Home action tiles different from each other (red Scan, white Symptoms sheet). Don't let them turn into a uniform grid.
- **Do** define every new colour token for light, dark, high contrast and dark high contrast, and size everything in rem so large text scales it.
- **Do** keep destructive actions in Alarm Red, behind a confirmation, and away from the primary actions.

### Don't:
- **Don't** use gradient headers, same-size quick-action card grids, or health-tip carousels. These are what the redesign replaced.
- **Don't** use plain marigold for strokes or text on paper. Use Marigold Ink.
- **Don't** use spaced capitals for anything other than the leaf's month strip and table column heads. They are not kickers or section eyebrows.
- **Don't** nest a card or sheet inside a leaf. Divide a leaf's content with rules.
- **Don't** add shadows beyond the leaf lift, the column, the popover and the dialog. No hard offset shadows, no glows.
- **Don't** bring in a second typeface or a script-specific fallback that changes the voice. The Anek stack covers all eight languages.
