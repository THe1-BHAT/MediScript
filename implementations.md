# MediScript AI — Implementation Plan

## Team of three

### Builder 1 — Doctor workflow

- Set up shared types and prescription schema.
- Build dashboard, dictation/transcript, prescription editor, validation, and approval state.
- Deliver an approved sample prescription fixture.

### Builder 2 — Patient accessibility

- Build patient link page, language selection, simple instruction cards, and audio playback.
- Generate PDF and QR access flow.
- Ensure mobile layout and accessible controls.

### Builder 3 — AI and comprehension

- Build provider adapters and mock responses for STT, structured extraction, translation, TTS, and teach-back evaluation.
- Implement uncertainty handling and clarification flags.
- Build/serve data for the clarification queue.

## Integration order

1. Agree on the JSON schema and fixtures.
2. Build doctor approval flow first—the safety gate.
3. Build patient experience against one approved fixture.
4. Connect AI adapters, retaining mocks as fallback.
5. Integrate teach-back and clarification queue.
6. Test correct, incorrect, missing, and low-confidence paths.

## Definition of done for demo

- A doctor dictates/sample-loads a consultation, fixes it, and approves it.
- Patient scans QR, chooses a language, listens, and downloads a PDF.
- A deliberately wrong dosage/frequency teach-back yields a clinician-review flag.
- The app never exposes an unapproved prescription or claims to make a clinical decision.
