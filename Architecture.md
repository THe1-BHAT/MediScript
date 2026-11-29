# MediScript AI — Architecture

```text
Doctor app ──→ API server ──→ PostgreSQL + audit log
      │              │
      │              ├── Object storage (audio / PDFs)
      │              └── AI adapters (STT, extraction, translation, TTS)
      │
Patient app ←─ signed share token / QR service
      │
      └── teach-back audio → STT + comparison service → doctor clarification queue
```

## Components

- **Web app:** React/Next.js, TypeScript; separate doctor and patient routes.
- **API:** validates state transitions and enforces patient-safe projections.
- **Database:** relational data for users, prescriptions, versions, shares, and flags.
- **Storage:** encrypted private audio and PDF objects; signed access URLs only.
- **AI adapter layer:** isolates provider-specific STT/LLM/translation/TTS calls and supports deterministic mocks.

## Trust boundaries

1. Dictation and AI extraction create only a **draft**.
2. Doctor edits and approves a specific immutable version.
3. Patient artifacts are derived exclusively from that approved version.
4. Teach-back evaluation compares against approved fields and produces flags only.

## State machine

`draft → needs_review → approved → shared → clarification_open → resolved`

`approved` is required before `shared`. Editing an approved prescription creates a new draft/version requiring re-approval.
