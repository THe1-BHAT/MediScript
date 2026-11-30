# MediScript AI — Implementation Plan & Team Ownership

**Event:** Wispr × Scaler Hackathon  
**Team Size:** 3 Teammates  
**Primary Demo Goal:** End-to-end closed-loop demonstration from **Wispr Flow doctor dictation** → **Doctor review & approval** → **Patient QR / multilingual audio / PDF** → **Voice teach-back mismatch** → **Doctor clarification resolution**.

**Pinned implementation choices:** [Implementation Decisions](Implementation-Decisions.md) defines the Prisma/Auth.js/OpenAI/PDF/local-storage stack, `.env.example`, shared Zod schema contents, and `rx_demo_01` fixture. Treat it as the shared contract for all three teammates.

---

## 1. Team Ownership (Exact 3-Way Split)

### Teammate 1 — AI Pipeline + Patient Comprehension Verification
- **Responsibilities:**
  - Voice-to-text (STT) adapter for doctor audio fallback (`POST /api/consultations/transcribe`) and patient teach-back answers.
  - Convert consultation transcripts (from Wispr Flow or STT) into structured prescription JSON + `uncertainFields[]` (`POST /api/prescriptions/draft` extraction service).
  - Plain-language simplification & multilingual translation (`en`, `hi`, `kn`) + TTS audio generation adapter.
  - Build the **teach-back evaluator** (`POST /api/patient/:token/teach-back`): transcribe patient voice/text and compare against approved `dose`, `frequency`, `duration`, `timing`, and `precautions`.
  - Return safe clarification flags (`understood`, `needs_clarification`, `unable_to_assess`)—**never** AI-made medical corrections.
  - Build the **doctor clarification queue** UI (`/doctor/clarifications`) and APIs (`GET /api/clarifications`, `POST /api/clarifications/:id/resolve`).
- **Owned Code / Modules:**
  - `src/lib/ai/` (STT, extractor, simplifier/translator, TTS, teach-back evaluator, plus `AI_PROVIDER_MODE=mock` fixtures)
  - `src/app/api/consultations/transcribe/route.ts`
  - `src/app/api/patient/[token]/teach-back/route.ts`
  - `src/app/api/clarifications/**`
  - `src/app/doctor/clarifications/page.tsx`

### Teammate 2 — Doctor Workflow + Backend Foundation
- **Responsibilities:**
  - PostgreSQL database setup, migrations, seed data, and shared TypeScript/Zod schemas (`PrescriptionContent`, `UncertainField`, `PatientPrescriptionView`, `TeachBackResult`).
  - Clinician authentication (`POST /api/auth/login`, session/JWT guard).
  - Doctor dashboard (`/doctor`, `GET /api/prescriptions`) showing recent drafts, approved prescriptions, and open clarification count.
  - Consultation recording & **Wispr Flow** transcript screen (`/doctor/consultations/new`) with sample consultation loader and audio fallback trigger.
  - Prescription editor, field-level validation, and amber uncertainty display (`/doctor/prescriptions/[id]`).
  - Approval workflow & state machine: `draft → needs_review (reviewed) → approved → shared → clarification_open → resolved` (`POST /api/prescriptions/draft`, `GET/PATCH /api/prescriptions/:id`, `POST /api/prescriptions/:id/approve`, `POST/DELETE /api/prescriptions/:id/share`, `audit_events`).
- **Owned Code / Modules:**
  - `prisma/` (Prisma migrations + seed script + `prisma/fixtures/rx_demo_01.json`)
  - `src/lib/schemas/`, `src/lib/auth/`, `src/lib/state-machine/`
  - `src/app/api/auth/**`, `src/app/api/prescriptions/**`
  - `src/app/doctor/page.tsx`, `src/app/doctor/consultations/new/page.tsx`, `src/app/doctor/prescriptions/[id]/page.tsx`

### Teammate 3 — Patient Experience + Accessibility
- **Responsibilities:**
  - Mobile-first patient prescription flow (`/p/[token]`): welcome screen, expired/revoked link screen, and **English, Hindi (हिन्दी), and Kannada (ಕನ್ನಡ)** language selection.
  - Simple, calm, accessible instruction cards (≥ 18 px body text, ≥ 48×48 px touch targets, high-contrast teal/mint/amber palette, `Noto Sans Devanagari` & `Noto Sans Kannada` fonts).
  - Audio playback controls (`Play` per medication card, `Play All Instructions`, and on-screen transcripts) consuming `GET /api/patient/:token/audio` (with browser `speechSynthesis` fallback if needed).
  - Downloadable PDF generation (`GET /api/prescriptions/:id/pdf`, `GET /api/patient/:token/pdf`) and scannable **QR-code** access flow.
  - Voice teach-back recorder UI (*"Check My Understanding"*: record → replay → submit + text demo fallback) wired to Teammate 1's `POST /api/patient/:token/teach-back`, plus supportive result screens.
- **Owned Code / Modules:**
  - `src/lib/pdf/`, `src/lib/qr/`
  - `src/app/api/patient/[token]/route.ts`, `src/app/api/patient/[token]/audio/route.ts`, `src/app/api/patient/[token]/pdf/route.ts`, `src/app/api/prescriptions/[id]/pdf/route.ts`
  - `src/app/p/[token]/**` and `src/components/patient/**`

---

## 2. Clean Handoff Contracts (Zero-Overlap Parallel Work)

| Boundary | Producer | Consumer | Contract |
|---|---|---|---|
| **Shared Types & Seed Fixture** | Teammate 2 | Teammate 1 & 3 | Committed first in `src/lib/schemas/` + `rx_demo_01` approved JSON fixture |
| **Transcript → Draft JSON** | Teammate 1 (`extractPrescription(transcript)`) | Teammate 2 (`POST /api/prescriptions/draft`) | Returns `{ draft, uncertainFields }` matching `PrescriptionDraftSchema` |
| **Approval → Localized Artifacts** | Teammate 2 (`POST /api/prescriptions/:id/approve`) | Teammate 1 (`simplifyAndTranslate`) & Teammate 3 (`GET /api/patient/:token`) | Approval locks `prescription_versions` and caches EN/HI/KN `localized_text` + TTS audio in `artifacts` |
| **Teach-Back → Clarification Queue** | Teammate 3 (recorder UI) → Teammate 1 (`POST /api/patient/:token/teach-back`) | Teammate 1 (`/doctor/clarifications`) & Teammate 2 (dashboard badge) | Creates `teach_back_sessions` + `clarification_flags`; flips prescription to `clarification_open` |

> **Note on Approval States:** In UI copy, a prescription under doctor review may be referred to as *draft / reviewed / approved*; in the database and API state machine, this maps to `draft → needs_review → approved` (see [Architecture](Architecture.md#5-prescription-state-machine)).

---

## 3. Integration Order (Phased Execution)

1. **Phase 1 — Shared Contracts & Seed Fixture (Hour 0–2):**
   - Teammate 2 creates DB schema, shared Zod types, and `rx_demo_01` approved fixture.
   - Teammate 1 & 3 build against the shared types and fixture immediately in parallel.
2. **Phase 2 — Core Vertical Slices (Hour 2–8):**
   - **Teammate 2:** Doctor login, dashboard, Wispr Flow consultation input, editor, and `approve` / `share` gate.
   - **Teammate 1:** Extraction adapter, mock & live LLM/STT, teach-back evaluator, and `/doctor/clarifications`.
   - **Teammate 3:** `/p/[token]` EN/HI/KN cards, audio player, PDF & QR generation, and teach-back recorder UI.
3. **Phase 3 — Integration & Wiring (Hour 8–12):**
   - Wire Teammate 1's extractor into Teammate 2's `/api/prescriptions/draft`.
   - Wire Teammate 1's translator/TTS into Teammate 2's `/approve` and Teammate 3's `/api/patient/[token]`.
   - Wire Teammate 3's teach-back recorder to Teammate 1's `/teach-back` and `/doctor/clarifications`.
   - Complete the four cross-owner integration gates below before calling the backend handoff complete.
4. **Phase 4 — End-to-End Verification & Demo Polish (Hour 12+):**
   - Run all 6 verification test cases below and rehearse the 3-minute hackathon pitch demo.

### Backend integration gates (T1 ↔ T2)

These are explicit handoffs, not permanent demo implementations. Mock mode and the `rx_demo_01` fixture remain available for offline demos, while the live application paths use persisted, approved records.

| Gate | Owner / handoff | Required implementation | Acceptance condition |
|---|---|---|---|
| **Patient token → approved version** | T2 provides persistence lookup; T1 integrates it in `src/app/api/patient/[token]/teach-back/route.ts` | Replace `DEMO_APPROVED_PRESCRIPTION` on the request path with a lookup by `SHA-256(token)` against `share_links.token_hash`; reject revoked or expired links; load only the linked, approved `prescription_versions` snapshot. | Two share tokens linked to different approved versions yield evaluations against their own versions; invalid, expired, revoked, and unapproved links reveal no prescription data and create no teach-back evaluation. |
| **Persist teach-back and clarification data** | T2 owns Prisma models/repository; T1 calls the persistence service from the teach-back evaluator/route | Replace in-memory `src/lib/ai/clarification-store.ts` as the authoritative store. Persist every submission in `teach_back_sessions`, mismatch/uncertainty items in `clarification_flags`, prescription state changes in `prescriptions.status`, and append-only records in `audit_events`, in a transaction where applicable. | A submitted teach-back and resulting flags remain available after process restart; status and audit records agree with the result; repeated reads do not depend on process memory. |
| **Draft extraction** | T1 exports `extractPrescription()`; T2 wires it into `POST /api/prescriptions/draft` | T2 calls the shared AI service with the submitted transcript, validates its result using the committed Zod contracts, then persists the draft and uncertainty fields. Keep doctor approval as a separate mandatory action. | A transcript request creates a persisted `draft` or `needs_review` prescription with matching `uncertainFields`; extraction never directly creates an approved version or patient artifact. |
| **Doctor auth guard** | T2 supplies the shared doctor-session guard; T1 applies it to clarification routes | Guard `/doctor/clarifications` and every `/api/clarifications/**` handler with T2's authenticated doctor session check. Filter reads and writes by the authenticated doctor's authorization scope. | Unauthenticated requests receive `401`; a different doctor's session cannot read or resolve another doctor's flags; authorized doctor access continues to work. |

**Remove the temporary paths only after these gates pass:** the `DEMO_APPROVED_PRESCRIPTION` constant and in-memory clarification store must not serve as fallback sources in live mode. Mock adapters may still supply deterministic AI results, but patient and clarification state must use the database in both modes.

---

## 4. Wispr Flow Demo Setup

1. Ensure **Wispr Flow** is installed and active on the demo laptop with microphone permissions granted.
2. Open `/doctor/consultations/new` and place cursor in the **Consultation Transcript** textarea.
3. Trigger Wispr Flow hotkey and dictate a realistic Indian outpatient consultation, e.g.:
   > *"Patient Ramesh, 64 years old, prefers Kannada. Prescribe Paracetamol 500 mg, one tablet twice daily after food for 3 days. Also prescribe Cetirizine 10 mg, one tablet at night for 5 days. Precautions: avoid alcohol and driving after Cetirizine. Follow up after 3 days."*
4. Click **Extract Prescription Draft** to show instant structured parsing.
5. *(Backup)* Keep a 1-click **"Load Sample Consultation"** button and `AI_PROVIDER_MODE=mock` ready in case of noisy stage audio or Wi-Fi drops.

---

## 5. Verification Test Matrix

| Test Case | Input / Action | Expected Outcome |
|---|---|---|
| **TC-1: Unapproved Draft Isolation** | Request `/api/patient/:token` or `/share` on a `draft` prescription | Blocked (`400`/`404`); no draft data leaked |
| **TC-2: Missing Field Detection** | Dictate *"Paracetamol 500 mg after food"* (missing frequency & duration) | Status is `needs_review`; amber badges on `frequency` and `duration`; `Approve` disabled until filled |
| **TC-3: Multilingual Patient View** | Approve prescription, scan QR, switch EN → HI → KN | Plain-language cards, audio playback, and PDF reflect approved version only; `clinicianNotes` absent |
| **TC-4: Teach-Back Mismatch** | Patient says *"I will take Paracetamol once at night"* (approved: twice daily) | Returns `needs_clarification`; patient sees supportive double-check prompt; doctor sees open flag in `/doctor/clarifications` |
| **TC-5: Unclear Audio / Uncertainty** | Patient submits silent or garbled audio | Returns `unable_to_assess`; system does **not** guess; flags for clinic follow-up |
| **TC-6: Link Revocation** | Doctor revokes share link and patient refreshes `/p/[token]` | Patient sees friendly expired/inactive link screen |

---

## 6. Hackathon Demo Script (3 Minutes)

1. **Hook (0:00–0:25):** Frame the India healthcare comprehension gap—prescriptions are written in English jargon, patients leave unsure, and existing scribes stop at documentation.
2. **Wispr Flow Dictation (0:25–1:00):** Dictate a consultation live with **Wispr Flow**; show structured extraction with an intentional amber warning (e.g., missing duration) that the doctor fixes and **Approves**.
3. **Patient Multilingual Experience (1:00–1:45):** Scan the generated QR code on a phone; switch to **Kannada (ಕನ್ನಡ)** / **Hindi (हिन्दी)**; play the audio prescription and show the downloadable PDF.
4. **Closed-Loop Teach-Back (1:45–2:30):** Patient records a deliberately wrong frequency (*"once a day"* instead of *"twice a day"*). Show the supportive patient message (no AI dosage edits) and switch to the doctor's **Clarification Queue** where the mismatch is flagged and resolved.
5. **Closing (2:30–3:00):** Reiterate safety guardrails (doctor-approved source of truth, zero autonomous prescribing) and tagline: **"MediScript AI — Beyond prescriptions. Towards understanding."**
