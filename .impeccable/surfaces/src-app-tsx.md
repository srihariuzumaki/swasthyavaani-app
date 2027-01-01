---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/pages/Home.tsx","src/pages/Symptoms.tsx","src/pages/Reminders.tsx","src/pages/Profile.tsx","src/pages/MedicineDetail.tsx"]
---

# Swasthya Vaani app shell (all routes)

Scope: the whole app, Home first (Home, Symptoms, Reminders, Profile, Help, Medicine detail, Scanner, Login). Mode: operate. On desktop the app renders as a phone-width column (max 440px) on a tinted backdrop.

Audience: Indian families and elders managing medicines; portfolio visitors evaluating the build in one minute. Job: know today's doses, look up or scan a medicine, check a symptom, in their own language and by voice.

## Direction contract

THESIS: Medicines kept the way Indian homes keep their days, on the wall-calendar leaf. Refuses the gradient header, the quick-action grid of same-size cards and the health-tip carousel.

OWN-WORLD: Kalnirnay red (#C81E2C) and calendar black on warm white leaf paper, marigold for "today / next", leaf green for taken. One Indic-wide family (Anek, per-script cuts) everywhere; condensed heavy numerals for dates and times; tabular figures. Leaves: white sheets with a 6px red top edge; black bottom tab bar.

STORY: Visitors see today's date and today's doses before anything, understand what is done, missed and next, then search, scan or speak.

FIRST VIEWPORT: Top row monogram + language chip. Today's leaf: month and Indian month name, monumental red date numeral, weekday in English and the chosen script, the day's doses as rows with printed state marks. Search field + voice button under it, two action tiles (Scan red, Symptoms white), black tab bar.

FORM: Kalnirnay Day Leaf, candidate 3 of 7 (assigned). seed:07f7600130c7277c. Raises: tabular figures on one aligned column; states as printed marks (filled = taken, struck = missed, open ring = upcoming); destructive actions isolated.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
