# MediScript AI

**Beyond prescriptions. Towards understanding.**

**Theme:** Healthcare Access

MediScript AI is a multilingual, voice-first healthcare communication assistant designed for busy hospitals, private clinics, and rural healthcare centres in India. It enables doctors to naturally dictate consultation notes using voice into structured, doctor-approved digital prescriptions, then bridges the comprehension gap for patients—especially elderly and limited-literacy patients—by delivering plain-language instructions, audio prescriptions, downloadable PDFs, QR links, and voice-based teach-back verification in **English**, **Hindi (हिन्दी)**, and **Kannada (ಕನ್ನಡ)**.

MediScript AI is a **closed-loop communication and documentation aid**—not a diagnostic or prescribing engine.

---

## Unique Selling Proposition (USP)

Conventional AI medical scribes stop at clinical documentation. MediScript AI closes the loop between clinician and patient:

1. **Voice-powered documentation:** Doctors dictate naturally; spoken notes become structured prescription drafts with uncertain/missing fields visibly highlighted.
2. **Doctor-in-the-loop safety gate:** The doctor reviews, edits, and explicitly approves an immutable prescription version before anything reaches the patient.
3. **Multilingual & audio-first patient access:** Approved instructions are simplified and rendered in English, Hindi, and Kannada with spoken audio playback, downloadable PDF, and QR code access.
4. **Voice-based comprehension verification (Teach-Back):** Patients explain their understanding in their own words; AI compares their response strictly against the doctor-approved plan.
5. **Intelligent clarification queue:** Potential misunderstandings, missing details, or ambiguous responses are flagged for doctor review—never silently altered by AI.

---

## Core Journey (Closed-Loop Flow)

1. **Dictate:** Doctor opens a consultation and dictates naturally using voice dictation (or uploads/records consultation audio).
2. **Extract:** System parses the transcript into a structured **draft** prescription and marks any uncertain or missing fields (e.g., missing duration or ambiguous dosage).
3. **Verify & Approve:** Doctor edits any field, resolves missing-field warnings, and clicks **Approve** to lock an immutable prescription version.
4. **Generate Patient Package:** System derives plain-language instructions, localized translations (EN/HI/KN), audio (TTS), a printable PDF, and an expiring, revocable QR/share link exclusively from the approved version.
5. **Listen & Read:** Patient or caregiver scans the QR code (or opens the link), chooses English, Hindi, or Kannada, reads large-print instruction cards, and plays the audio prescription.
6. **Teach-Back:** Patient answers simple voice prompts explaining how they will take their medicines in their own words.
7. **Flag & Clarify:** AI compares the teach-back transcript to the approved prescription. Any mismatch or uncertainty creates a clarification flag in the doctor's queue; the AI never modifies treatment or gives unapproved medical advice.

---

## Project Documents

| Document | Purpose |
|---|---|
| [Requirements](requirements.md) | Functional, voice dictation, multilingual, safety, non-functional, and acceptance requirements |
| [Architecture](Architecture.md) | System components, voice/AI adapter pipeline, trust boundaries, state machine, security |
| [Product Design](Design.md) | Screen-by-screen UX flows, low-literacy & accessibility standards, design tokens, copy guidelines |
| [Database Design](Database.md) | PostgreSQL schema, column types, constraints, indexes, relationships, and data lifecycle rules |
| [API Design](Apidesign.md) | REST endpoints, auth model, JSON schemas, status enums, validation, and error contracts |
| [Implementation Plan](implementations.md) | 3-builder team split, integration order, voice dictation demo setup, test cases, and demo script |
| [Implementation Decisions](Implementation-Decisions.md) | Pinned stack/providers/storage, environment template, copy-ready Zod contracts, and synthetic `rx_demo_01` fixture |

## Local Application Setup

The Next.js application includes clinician sign-in, draft extraction, prescription editing/approval, and expiring share-link creation.

1. Install Node.js 20+ and PostgreSQL 15+; create a local `mediscript` database.
2. Run `npm install` and copy `.env.example` to `.env`. Set a unique `AUTH_SECRET` before starting the app.
3. Run `npx prisma generate`, `npm run db:migrate`, and `npm run db:seed`.
4. Run `npm run dev` and open `http://localhost:3000`.

The seed creates a synthetic clinician account using `DEMO_DOCTOR_EMAIL` and `DEMO_DOCTOR_PASSWORD` (default `doctor@mediscript.local` / `Demo-MediScript-2026!`) and the synthetic approved fixture `rx_demo_01`. Change these values outside local demos. `AI_PROVIDER_MODE=mock` works without API credentials; `live` extraction requires `OPENAI_API_KEY`. Keep real patient information out of the demo and external AI provider.

### Supabase database on Render

The app uses Prisma with standard PostgreSQL, so Supabase can host the database without changing the app's Auth.js clinician login. Create a Supabase project, open **Connect**, and copy **Session pooler** (port `5432`). For Render, the hostname must look like `aws-0-<region>.pooler.supabase.com` and the username like `postgres.<project-ref>`. Do not use the direct connection string whose hostname looks like `db.<project-ref>.supabase.co`; Render cannot reach Supabase's IPv6-only direct endpoint on its IPv4 network. Do not use the Supabase API keys here.

In Render, set `DATABASE_URL` to that connection string. Then run `npm run db:setup` before starting the web service; this applies all Prisma migrations and seeds the demo clinician and sample prescription. The Prisma CLI and `tsx` seeder are dev dependencies, so explicitly include them during the build. On paid Render services, use this Build Command and set `npm run db:setup` as the **Pre-Deploy Command**:

```bash
npm ci --include=dev && npx prisma generate && npm run build
```

On the Free plan, which doesn't provide a Pre-Deploy Command, use this Build Command instead:

```bash
npm ci --include=dev && npx prisma generate && npm run db:setup && npm run build
```

The seeded demo login defaults to `doctor@mediscript.local` / `Demo-MediScript-2026!`; set `DEMO_DOCTOR_EMAIL` and `DEMO_DOCTOR_PASSWORD` in Render to values you choose before deploying. The seed uses upserts, so rerunning setup is safe and updates the demo password to the configured value. Use only synthetic demo data with this shared demo account. Existing data in a previous Render PostgreSQL database is not copied automatically; this setup initializes a fresh Supabase database.

### Prescription email and SMS delivery

The prescription review screen can send an approved prescription link by email or SMS. Configure a [Resend](https://resend.com/) API key and a verified sender in `RESEND_API_KEY` and `SHARE_EMAIL_FROM`. For SMS, configure Twilio `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER`. Phone numbers must use international format (for example, `+919876543210`). Delivery sends only the expiring patient link, never prescription details. Without provider credentials, link and QR sharing remain available; the screen reports the delivery configuration error and still displays the generated link as a fallback. Revoke links from the same prescription screen.

---

## Non-Negotiable Guardrails

- **Doctor approval is mandatory:** Unapproved drafts must never be visible to patients or used to generate patient artifacts.
- **No autonomous clinical decisions:** AI cannot diagnose, recommend medicines, alter dosages, authorize refills, or perform clinical triage.
- **Immutable approved source:** Patient text, audio, PDF, and teach-back comparisons derive *only* from the approved prescription version.
- **Uncertainty is surfaced, not guessed:** Low-confidence extractions or unclear teach-back audio return `needs_review` / `unable_to_assess` and flag for clinician clarification.
- **Demo data hygiene:** Use only synthetic/mock/de-identified patient data during development and hackathon demos.
