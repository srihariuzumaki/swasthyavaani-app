# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(The same React codebase ships as an Android/iOS app through Capacitor and as a browser version on Vercel. Its design language is web, not native Material or iOS.)

## Users

Everyday families in India, including older adults and less tech-confident people. They check a medicine, look up a symptom, or keep track of doses in their own language, often on behalf of a parent or another family member.

Secondary audience, and the current priority for the browser version: visitors to the author's portfolio (recruiters, peers) who open the live demo on a laptop and judge the project in about a minute.

## Product Purpose

Swasthya Vaani ("health voice") is a multilingual health companion. It helps people:

- understand a medicine: what it is for, dosage, side effects and warnings
- identify a medicine from a label photo
- check symptoms, get home remedies and know when to see a doctor
- never miss a dose

It does all of this in their own language, by voice or text. Success means a family member can find trustworthy medicine information and set up a parent's reminders without help, and a portfolio visitor sees that working within a minute.

## Positioning

Built for Indian languages and voice first, not translated afterwards:

- eight languages (English, Hindi, Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada)
- speech input and read-aloud through Sarvam voices
- label scanning tuned for Indian brand names (Dolo, Crocin, Combiflam)

## Operating Context

Used on a phone, often one-handed, sometimes by someone reading aloud to an elder. Visitors coming from the portfolio see it in a desktop browser, where it should present as a phone app in a phone-sized column.

## Capabilities and Constraints

Features that must be preserved:

- **Medicine search:** typing, voice, autocomplete, and live lookup through RxNav and Gemini.
- **Medicine detail:** uses, dosage (adult and child), side effects, contraindications, warnings and storage; read-aloud with a choice of voice.
- **Label scanner:** camera or upload. Gemini Vision reads it, with in-browser Tesseract as the fallback. It extracts dosage, expiry, batch and manufacturer.
- **Symptom checker:** pick from 10 seeded symptoms, or describe a symptom freely for AI analysis. Results give medicines, home remedies and when to see a doctor, in the user's language.
- **Reminders:** multiple times a day, frequencies, food instructions, mark as taken. Notifications offer Take / Snooze / Skip.
- **Profile:** language, theme (light/dark), large text, high contrast, and notification preferences.
- **Sign-in and entry:** OTP login (simulated in the browser build), guest mode, onboarding, a disclaimer, health tips and an assistant dialog.

Constraints:

- Stack: Vite, React 18, Tailwind, shadcn/Radix, react-i18next and Capacitor 7.
- The browser build keeps user data in localStorage and calls `/api` serverless functions.

## Brand Commitments

- The name **Swasthya Vaani** is kept exactly.
- The Devanagari **स्व** monogram stays the logo mark. It may be redrawn.
- Everything else (colour, typography, layout) is free to replace. The previous look (purple-to-teal gradients, stock shadcn cards) is what the redesign moves away from. It reads the same as the author's other app, TaskMate.

## Evidence on Hand

- Symptom library with translations in 8 languages: `src/demo/data/symptoms.json`
- Seed medicines: `src/demo/data/medicines.json`
- Translations: `src/locales/*/common.json`

No user counts, testimonials, clinical validation or certifications exist, and none may be invented.

## Product Principles

1. **Your language, your voice.** Every core task works in any of the eight languages, by voice as well as by typing.
2. **Legible before clever.** Older eyes and unfamiliar hands come first: large targets, plain words, obvious next steps.
3. **Information, not diagnosis.** Be clear about what to do and when to see a doctor. Never overstate medical authority.
4. **Show the work in one minute.** A first-time visitor should meet search, scan, symptoms and reminders without digging.

## Accessibility & Inclusion

- Large-text and high-contrast modes are product features and must keep working.
- Aim for WCAG 2.2 AA contrast and 44px+ touch targets.
- Scripts in 8 languages need fonts that render Devanagari, Tamil, Telugu, Bengali, Gujarati and Kannada well.
