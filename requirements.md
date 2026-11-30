# MediScript AI — Requirements

**Event:** Wispr × Scaler Hackathon  
**Theme:** Healthcare Access  
**Tagline:** *Beyond prescriptions. Towards understanding.*

---

## 1. Purpose & Context

In India's busy hospitals, private clinics, and rural healthcare centres, clinicians spend significant time manually writing prescriptions, while patients—especially elderly individuals and those with limited literacy—often leave without understanding their dosage, timing, duration, precautions, or follow-up plan. Linguistic diversity and handwritten or jargon-heavy prescriptions compound medication errors and poor adherence.

MediScript AI transforms clinician dictation (powered by **Wispr Flow**) into a doctor-approved digital prescription, then enables patients or caregivers to **read, listen to, download, and verbally explain back** their treatment plan in **English**, **Hindi (हिन्दी)**, or **Kannada (ಕನ್ನಡ)**.

---

## 2. Target Users & Personas

| Persona | Description | Primary Needs |
|---|---|---|
| **Doctor / Clinician** | Physicians in clinics, hospitals, or rural PHCs | Fast voice-first prescription drafting via Wispr Flow; clear review of missing/ambiguous fields; one-click approval; lightweight clarification queue |
| **Patient / Caregiver** | Elderly patients, low-literacy patients, or family caregivers | No-login QR/link access; large, calm UI in EN/HI/KN; audio-first playback; simple voice teach-back to confirm understanding |
| **Administrator (Post-MVP)** | Clinic/hospital operations lead | Clinician onboarding, audit log review, data retention policies |

---

## 3. Functional Requirements

### FR-1: Voice-Powered Consultation Documentation (Wispr Flow)
- **FR-1.1:** Doctors can dictate consultation notes directly into the consultation transcript input using **Wispr Flow** (OS-level voice dictation) with zero extra setup.
- **FR-1.2:** Doctors can also record audio in-browser or upload/load a sample consultation audio/transcript as a fallback for environments without Wispr Flow active.
- **FR-1.3:** The consultation transcript remains visible and editable before and during draft extraction.

### FR-2: Structured Prescription Extraction & Uncertainty Marking
- **FR-2.1:** The system extracts a structured prescription draft from the transcript containing:
  - Patient display name / age (optional/de-identified for demo)
  - Medications list: `name`, `strength`, `route`, `dose`, `frequency`, `timing`, `duration`, `instructions`
  - `precautions` (list of strings)
  - `followUp` (string / timeframe)
  - `clinicianNotes` (doctor-only internal notes, never shown to patient)
- **FR-2.2:** Each extracted field or medication carries a confidence/completeness indicator. Missing required fields (e.g., missing `dose`, `frequency`, or `duration`) or ambiguous phrases (e.g., "take as needed" without max frequency) are visibly flagged as `needs_review` in amber.

### FR-3: Doctor Review, Editing & Explicit Approval Gate
- **FR-3.1:** Doctors can add, edit, or remove medication cards, precautions, follow-up instructions, and internal notes.
- **FR-3.2:** Approval validation blocks finalizing a prescription if any medication is missing critical safety fields (`name`, `dose`, `frequency`, `duration`) unless explicitly confirmed by the doctor.
- **FR-3.3:** Clicking **Approve Prescription** creates an immutable `prescription_versions` snapshot and transitions the prescription state to `approved`.
- **FR-3.4:** Editing an already-approved prescription creates a new `draft` version that requires fresh approval before patient visibility updates.

### FR-4: Patient Sharing (QR Code, Link & PDF)
- **FR-4.1:** Once approved, the doctor can generate an expiring, revocable patient share link and scannable QR code.
- **FR-4.2:** The system generates a clean, printable/downloadable **PDF prescription** derived strictly from the approved version, containing plain-language instructions (and optional QR code).
- **FR-4.3:** Doctors can revoke an active share link at any time.

### FR-5: Multilingual Patient-Friendly Instructions
- **FR-5.1:** Patients open the QR/link without creating an account or password.
- **FR-5.2:** Patients can switch between **English**, **Hindi (हिन्दी)**, and **Kannada (ಕನ್ನಡ)** at any time.
- **FR-5.3:** Medical jargon/abbreviations (e.g., `OD`, `BD`, `TID`, `PC`, `AC`, `HS`) are converted into plain-language patient instructions (e.g., *"Take 1 tablet twice a day after food"*).
- **FR-5.4:** Internal `clinicianNotes` and AI extraction metadata are strictly excluded from all patient endpoints and UI.

### FR-6: Audio Prescriptions (TTS)
- **FR-6.1:** Each medication card and the precautions/follow-up summary include a prominent **Play Audio** button in the selected language (English, Hindi, Kannada).
- **FR-6.2:** A **Play All Instructions** option reads the complete plan sequentially.
- **FR-6.3:** Every audio clip has an accompanying on-screen text transcript for accessibility.

### FR-7: Voice-Based Comprehension Verification (Teach-Back)
- **FR-7.1:** Patients can start an optional **"Check My Understanding"** flow with one prompt at a time (e.g., *"In your own words, please tell me how and when you will take your medicines."*).
- **FR-7.2:** Patients record their spoken response in their preferred language (or use a text/sample-audio fallback for demo testing), replay it, and submit.
- **FR-7.3:** The system transcribes the patient's response and compares key parameters (`dose`, `frequency`, `timing`, `duration`, `precautions`, `followUp`) against the **approved prescription version**.
- **FR-7.4:** Evaluation returns one of three outcomes:
  - `understood`: Patient's explanation aligns with the approved plan.
  - `needs_clarification`: One or more potential mismatches detected (e.g., *"twice daily"* vs. approved *"once daily"*).
  - `unable_to_assess`: Audio was unclear, silent, off-topic, or low-confidence; system must **not** guess.
- **FR-7.5:** On `needs_clarification` or `unable_to_assess`, the patient sees supportive, non-alarming guidance asking them to replay the audio instructions or contact the clinic—**never** an AI-edited or newly prescribed regimen.

### FR-8: Intelligent Clarification Queue
- **FR-8.1:** Any `needs_clarification` or `unable_to_assess` teach-back creates an item in the doctor's **Clarification Queue** with `clarification_open` status.
- **FR-8.2:** Each flag displays: the exact approved instruction, the patient's transcribed interpretation, the mismatched field, and confidence score.
- **FR-8.3:** Doctors can review, add a resolution note (e.g., *"Called caregiver and confirmed morning-only dose"*), and mark the flag `resolved`.

---

## 4. Clinical Safety & Trust Requirements

- **SR-1 (No Clinical Autonomy):** AI must never diagnose conditions, suggest or swap medicines, alter dosages, authorize refills, or perform clinical triage.
- **SR-2 (Single Source of Truth):** The doctor-approved `prescription_versions` snapshot is the sole source for all patient text, translations, audio, PDFs, and teach-back comparisons.
- **SR-3 (Non-Punitive Flagging):** A teach-back flag is a prompt for human clarification—not proof of non-adherence, danger, or clinical error.
- **SR-4 (Fail-Safe Uncertainty):** When STT confidence is low or semantic comparison is ambiguous, the system must return `unable_to_assess` (for teach-back) or `needs_review` (for extraction) rather than fabricating certainty.
- **SR-5 (Zero Prompt Leakage):** Patient-facing APIs must never expose hidden LLM chain-of-thought, raw extraction prompts, confidence internals, or clinician-only notes.

---

## 5. Non-Functional & Quality Requirements

- **NFR-1 (Mobile-First & Low-Literacy UX):** Patient pages must work smoothly on mid-range mobile phones, use ≥ 18 px body text, high-contrast colors, large touch targets (≥ 48×48 px), and icon + text labels.
- **NFR-2 (Security & Access Control):**
  - Clinician routes require authenticated session/JWT.
  - Patient routes use cryptographically random, hashed (`SHA-256`) share tokens with configurable expiration (default 7 days) and instant revocation.
  - Sensitive data encrypted in transit (HTTPS/TLS) and at rest.
  - Immutable `audit_events` log all approvals, share-link creations/revocations, teach-back submissions, and flag resolutions.
- **NFR-3 (Demo Reliability):** Every AI adapter (STT, extraction, translation, TTS, teach-back comparison) must support a deterministic **Mock Provider** mode toggled via environment variable so live hackathon demos never fail due to third-party API rate limits or network blips.
- **NFR-4 (Extensibility):** Language configuration and AI adapters should be modular so additional Indian languages (e.g., Tamil, Telugu, Marathi) can be added without schema changes.

---

## 6. Out of Scope for Hackathon MVP

- Hospital EHR / ABDM (Ayushman Bharat Digital Mission) integration
- Payments, billing, and medicine inventory/pharmacy fulfillment
- Automated outbound SMS, WhatsApp, or IVR phone calls
- Automated drug-drug interaction or allergy checking
- Multi-clinic admin portal and clinician credentialing workflows
