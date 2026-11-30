# MediScript AI — Implementation Plan & Demo Runbook

**Event:** Wispr × Scaler Hackathon  
**Team Size:** 3 Builders  
**Primary Demo Goal:** End-to-end closed-loop demonstration from **Wispr Flow doctor dictation** → **Doctor approval** → **Patient QR/multilingual audio/PDF** → **Voice teach-back mismatch** → **Doctor clarification resolution**.

---

## 1. Team Ownership (3 Builders)

### Builder 1 — Doctor Workflow & Safety Gate
- **Owns:** Shared TypeScript/Zod schemas (`src/lib/schemas/`), database setup & migrations, clinician auth, `/doctor` dashboard, `/doctor/consultations/new` (Wispr Flow-ready dictation + sample loader), `/doctor/prescriptions/[id]` (review, amber uncertainty badges, approval gate, QR/link sharing, revocation).
- **Key Deliverable:** Enforced state machine (`draft → needs_review → approved → shared → clarification_open → resolved`) + one approved seed prescription fixture so Builder 2 & 3 can work in parallel immediately.

### Builder 2 — Patient Accessibility, Audio & PDF
- **Owns:** `/p/[token]` mobile-first patient flow, language switcher (`en`, `hi`, `kn`), large-print medication cards, audio player (`Play` / `Play All` + transcript), downloadable PDF generation, QR code rendering, and voice teach-back recorder UI.
- **Key Deliverable:** Calm, ≥ 18 px accessible mobile UI in English, Hindi, and Kannada with zero exposure of `clinicianNotes` or unapproved drafts.

### Builder 3 — AI Adapters, Localization & Teach-Back Engine
- **Owns:** Modular AI adapter layer (`AI_PROVIDER_MODE=live|mock`) covering:
  1. Consultation STT fallback (`POST /api/consultations/transcribe`)
  2. Structured prescription extraction + `uncertainFields` detection (`POST /api/prescriptions/draft`)
  3. Plain-language simplification + EN/HI/KN translation
  4. TTS audio generation (EN/HI/KN)
  5. Teach-back transcription & semantic comparison (`POST /api/patient/:token/teach-back`) returning `understood | needs_clarification | unable_to_assess`
  6. `/doctor/clarifications` queue & `POST /api/clarifications/:id/resolve`
- **Key Deliverable:** Deterministic mock providers for every adapter + live provider integration, ensuring 100% reliable live demos.

---

## 2. Integration Order (Phased Execution)

1. **Phase 1 — Shared Contracts & Seed Fixture:**
   - Lock `PrescriptionContent`, `UncertainField`, `PatientPrescriptionView`, and `TeachBackResult` TypeScript/Zod schemas.
   - Commit one complete approved prescription fixture (`rx_demo_01`) with EN/HI/KN translations.
2. **Phase 2 — Doctor Approval Safety Gate:**
   - Implement DB tables, `POST /api/prescriptions/draft`, `PATCH /api/prescriptions/:id`, and `POST /api/prescriptions/:id/approve`.
   - Verify unapproved drafts cannot be shared or fetched via `/api/patient/:token`.
3. **Phase 3 — Patient Experience & Artifacts:**
   - Connect `/p/[token]` to `GET /api/patient/:token`, render EN/HI/KN cards, TTS playback, QR generation, and PDF download.
4. **Phase 4 — Wispr Flow & AI Adapters:**
   - Test live **Wispr Flow** dictation into `/doctor/consultations/new` textarea.
   - Connect live LLM extractor/translator/TTS with `AI_PROVIDER_MODE=mock` fallback ready via env toggle.
5. **Phase 5 — Teach-Back & Clarification Loop:**
   - Wire `POST /api/patient/:token/teach-back` → `clarification_flags` → `/doctor/clarifications` → `POST /api/clarifications/:id/resolve`.
6. **Phase 6 — End-to-End Verification & Polish:**
   - Run through all 6 verification test cases below and rehearse the 3-minute hackathon pitch demo.

---

## 3. Wispr Flow Demo Setup

1. Ensure **Wispr Flow** is installed and active on the demo laptop with microphone permissions granted.
2. Open `/doctor/consultations/new` and place cursor in the **Consultation Transcript** textarea.
3. Trigger Wispr Flow hotkey and dictate a realistic Indian outpatient consultation, e.g.:
   > *"Patient Ramesh, 64 years old, prefers Kannada. Prescribe Paracetamol 500 mg, one tablet twice daily after food for 3 days. Also prescribe Cetirizine 10 mg, one tablet at night for 5 days. Precautions: avoid alcohol and driving after Cetirizine. Follow up after 3 days."*
4. Click **Extract Prescription Draft** to show instant structured parsing.
5. *(Backup)* Keep a 1-click **"Load Sample Consultation"** button and `AI_PROVIDER_MODE=mock` ready in case of noisy stage audio or Wi-Fi drops.

---

## 4. Verification Test Matrix

| Test Case | Input / Action | Expected Outcome |
|---|---|---|
| **TC-1: Unapproved Draft Isolation** | Request `/api/patient/:token` or `/share` on a `draft` prescription | Blocked (`400`/`404`); no draft data leaked |
| **TC-2: Missing Field Detection** | Dictate *"Paracetamol 500 mg after food"* (missing frequency & duration) | Status is `needs_review`; amber badges on `frequency` and `duration`; `Approve` disabled until filled |
| **TC-3: Multilingual Patient View** | Approve prescription, scan QR, switch EN → HI → KN | Plain-language cards, audio playback, and PDF reflect approved version only; `clinicianNotes` absent |
| **TC-4: Teach-Back Mismatch** | Patient says *"I will take Paracetamol once at night"* (approved: twice daily) | Returns `needs_clarification`; patient sees supportive double-check prompt; doctor sees open flag in `/doctor/clarifications` |
| **TC-5: Unclear Audio / Uncertainty** | Patient submits silent or garbled audio | Returns `unable_to_assess`; system does **not** guess; flags for clinic follow-up |
| **TC-6: Link Revocation** | Doctor revokes share link and patient refreshes `/p/[token]` | Patient sees friendly expired/inactive link screen |

---

## 5. Hackathon Demo Script (3 Minutes)

1. **Hook (0:00–0:25):** Frame the India healthcare comprehension gap—prescriptions are written in English jargon, patients leave unsure, and existing scribes stop at documentation.
2. **Wispr Flow Dictation (0:25–1:00):** Dictate a consultation live with **Wispr Flow**; show structured extraction with an intentional amber warning (e.g., missing duration) that the doctor fixes and **Approves**.
3. **Patient Multilingual Experience (1:00–1:45):** Scan the generated QR code on a phone; switch to **Kannada (ಕನ್ನಡ)** / **Hindi (हिन्दी)**; play the audio prescription and show the downloadable PDF.
4. **Closed-Loop Teach-Back (1:45–2:30):** Patient records a deliberately wrong frequency (*"once a day"* instead of *"twice a day"*). Show the supportive patient message (no AI dosage edits) and switch to the doctor's **Clarification Queue** where the mismatch is flagged and resolved.
5. **Closing (2:30–3:00):** Reiterate safety guardrails (doctor-approved source of truth, zero autonomous prescribing) and tagline: **"MediScript AI — Beyond prescriptions. Towards understanding."**
