# MediScript AI — Architecture

**Event:** Wispr × Scaler Hackathon  
**Stack Target:** Next.js (App Router, TypeScript) · Node/Next API Routes · PostgreSQL · Object Storage (S3/Supabase/Local) · Modular AI Adapters

---

## 1. High-Level System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                        DOCTOR WORKSPACE (/doctor/*)                     │
│  Wispr Flow OS Dictation ─▶ Transcript Box / Audio Upload               │
│  Prescription Editor ◀─▶ Approval Gate ─▶ QR / PDF / Clarification Queue│
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │ HTTPS + Clinician Auth (JWT/Session)
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         API & APPLICATION LAYER                         │
│  • Auth & RBAC Guard            • State Machine Validator               │
│  • Patient-Safe Projection      • Token Hashing (SHA-256) & Expiry      │
│  • PDF & QR Generator           • Immutable Audit Logger                │
└──────────┬───────────────────────┬──────────────────────────┬───────────┘
           │                       │                          │
           ▼                       ▼                          ▼
┌───────────────────┐   ┌─────────────────────┐   ┌───────────────────────┐
│    PostgreSQL     │   │   Object Storage    │   │   AI Adapter Layer    │
│  • consultations  │   │  (Private / Signed) │   │  (Live + Mock Mode)   │
│  • prescriptions  │   │  • Doctor audio     │   │  1. STT (Whisper/     │
│  • versions       │   │  • Patient audio    │   │     Sarvam/Mock)      │
│  • share_links    │   │  • Generated PDFs   │   │  2. Extractor (LLM)   │
│  • flags & audit  │   │  • TTS audio clips  │   │  3. Simplifier &      │
└───────────────────┘   └─────────────────────┘   │     Translator        │
                                   ▲              │  4. TTS (EN/HI/KN)    │
                                   │              │  5. Teach-Back Eval   │
┌──────────────────────────────────┴──────────────────────────────────────┐
│                       PATIENT WORKSPACE (/p/:token)                     │
│  QR Scan / Link ─▶ Language Picker (EN / HI / KN) ─▶ Instruction Cards  │
│  Audio Playback ◀─ Signed URLs ──▶ Voice Teach-Back ─▶ Supportive Result│
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Core Components

### 2.1 Web Application (Next.js + TypeScript)
- **Doctor Routes (`/doctor/*`):** Protected by clinician authentication. Includes Dashboard, New Consultation (Wispr Flow dictation + audio fallback), Prescription Review & Approval, Share/QR modal, and Clarification Queue.
- **Patient Routes (`/p/[token]`):** Public, mobile-first, zero-login routes gated strictly by a valid, unexpired, unrevoked share token. Supports English, Hindi (`hi`), and Kannada (`kn`).

### 2.2 API & Domain Layer
- Enforces the prescription **state machine** so invalid transitions (e.g., sharing a `draft`) are rejected at the API boundary.
- Produces **patient-safe projections**—stripping `clinicianNotes`, raw LLM extraction metadata, and unapproved drafts before returning any patient payload.
- Generates **PDF prescriptions** (server-side HTML/React-PDF/PDFKit) and **QR payloads** pointing to `/p/<raw_token>`.

### 2.3 Database (PostgreSQL)
- Stores relational entities (`users`, `patients`, `consultations`, `prescriptions`, `prescription_versions`, `share_links`, `artifacts`, `teach_back_sessions`, `clarification_flags`, `audit_events`).
- `prescription_versions` are append-only once approved.

### 2.4 Object Storage
- Stores private binary files outside PostgreSQL: consultation audio, patient teach-back audio, generated PDFs, and pre-generated TTS audio clips.
- Accessed only via short-lived signed URLs or authenticated API streaming; raw bucket URLs are never exposed.

### 2.5 AI Adapter Layer (`AI_PROVIDER_MODE=live|mock`)
Every AI capability sits behind a typed TypeScript interface so live providers can be swapped or replaced with deterministic mocks during demos:

| Adapter | Responsibility | Live Provider Options | Mock Behavior |
|---|---|---|---|
| **STT Adapter** | Audio → transcript + word/segment confidence (fallback when Wispr Flow is not used directly) | OpenAI Whisper / Sarvam AI / Google STT | Returns pre-seeded consultation or teach-back transcripts |
| **Extraction Adapter** | Consultation transcript → structured `PrescriptionContent` + field-level `uncertainFields[]` | OpenAI / Gemini structured JSON output | Deterministic regex/fixture parser with deliberate missing-field test cases |
| **Simplification & Translation Adapter** | Approved `PrescriptionContent` → plain-language EN, HI, KN strings | LLM / Bhashini / Google Translate + clinical glossary | Pre-verified EN/HI/KN templates for demo prescriptions |
| **TTS Adapter** | Plain-language EN/HI/KN text → MP3/WAV audio clips | Google Cloud TTS / Sarvam Bulbul / ElevenLabs (or browser `speechSynthesis` fallback) | Pre-recorded or synthesized fixture audio + Web Speech API fallback |
| **Teach-Back Comparison Adapter** | Approved version + patient transcript → `understood \| needs_clarification \| unable_to_assess` + `ClarificationItem[]` | LLM with strict JSON schema & temperature `0` | Rule-based + fixture comparator detecting frequency/dose/duration mismatches |

---

## 3. Wispr Flow Integration Architecture

**Wispr Flow** operates as the primary clinician voice-input layer:
- **Zero-friction dictation:** When the doctor focuses the consultation transcript textarea in `/doctor/consultations/new`, Wispr Flow streams clean, punctuated clinical text directly into the field—handling Indian English accents and medical terms naturally.
- **Audio fallback:** Alongside the Wispr-ready textarea, a **Record / Upload Audio** control sends audio to `POST /api/consultations/transcribe` (STT Adapter) for environments where Wispr Flow isn't running.
- **Same downstream pipeline:** Both Wispr Flow text and STT-transcribed audio feed into `POST /api/prescriptions/draft` identically.

---

## 4. Trust Boundaries & Safety Architecture

1. **Boundary 1 — Dictation & Extraction (`draft` / `needs_review`):**
   - AI output is untrusted. It can only create or update an unapproved draft.
   - Missing or low-confidence fields are tagged in `uncertainFields` and never auto-filled silently.
2. **Boundary 2 — Doctor Approval Gate (`approved`):**
   - Only an authenticated doctor calling `POST /api/prescriptions/:id/approve` can create an immutable `prescription_versions` row and set `approved_version_id`.
   - Any subsequent edit to an approved prescription creates a **new** draft version (`version_number + 1`) and requires re-approval.
3. **Boundary 3 — Patient Projection (`shared`):**
   - `GET /api/patient/:token` queries *only* `share_links` → `prescription_versions` (where `approved_at IS NOT NULL`) and `artifacts` for that version.
   - `clinicianNotes` and `uncertainFields` are never included in patient responses.
4. **Boundary 4 — Teach-Back Evaluation (`clarification_open`):**
   - Compares patient transcript *only* against the `prescription_versions.content_json` linked to that `share_link`.
   - Outputs flags (`clarification_flags`) for the doctor—never modifies the prescription or displays AI-altered dosages to the patient.

---

## 5. Prescription State Machine

```text
                  ┌──────────────────────────────────────┐
                  │  (doctor edits after approval creates │
                  │   new draft version requiring review) │
                  ▼                                      │
[draft] ──▶ [needs_review] ──▶ [approved] ──▶ [shared] ──┴──▶ [clarification_open] ──▶ [resolved]
  │                                ▲                                   ▲                    │
  └────────────────────────────────┘                                   └────────────────────┘
     (if all required fields valid)                                     (new teach-back flag)
```

### Allowed Transitions

| From | To | Trigger | Guard |
|---|---|---|---|
| *(new)* | `draft` or `needs_review` | `POST /api/prescriptions/draft` | `needs_review` if `uncertainFields.length > 0` or required fields missing |
| `draft` / `needs_review` | `draft` / `needs_review` | `PATCH /api/prescriptions/:id` | Authenticated doctor owns/has access to prescription |
| `draft` / `needs_review` | `approved` | `POST /api/prescriptions/:id/approve` | All required safety fields present (`name`, `dose`, `frequency`, `duration`); creates immutable `prescription_versions` |
| `approved` | `shared` | `POST /api/prescriptions/:id/share` | `approved_version_id IS NOT NULL` |
| `shared` / `resolved` | `clarification_open` | `POST /api/patient/:token/teach-back` | Teach-back result is `needs_clarification` or `unable_to_assess` |
| `clarification_open` | `resolved` | `POST /api/clarifications/:id/resolve` | All open `clarification_flags` for the prescription are resolved |

---

## 6. Security & Privacy Controls

- **Share Token Security:** Generate 32-byte cryptographically random token (`base64url`). Store only `SHA-256(token)` in `share_links.token_hash`. Validate `revoked_at IS NULL` and `expires_at > NOW()` on every patient request.
- **Transport & Storage:** TLS everywhere in production; AES-256 server-side encryption for audio/PDF objects.
- **Auditability:** Every state transition, approval, share-link creation/revocation, teach-back submission, and flag resolution writes an append-only row to `audit_events`.
