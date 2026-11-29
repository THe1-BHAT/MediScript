# MediScript AI

**Beyond prescriptions. Towards understanding.**

MediScript AI helps clinicians turn spoken consultation notes into doctor-approved digital prescriptions, then helps patients understand the plan in Kannada, Hindi, or English. It is a communication and documentation aid—not a diagnostic or prescribing engine.

## MVP in one sentence

A doctor dictates a consultation, reviews a structured prescription, and shares a patient link where the prescription can be read aloud, explained simply, and checked through a voice-based teach-back.

## Core journey

1. Doctor records or dictates a consultation.
2. Speech is transcribed and converted into a **draft** prescription.
3. Doctor corrects, completes, and explicitly approves the prescription.
4. The system produces plain-language instructions, audio, PDF, and a QR code.
5. Patient opens the QR/link, selects a language, and listens to the instructions.
6. Patient explains the plan in their own words.
7. AI compares that response to the approved prescription and flags only possible misunderstandings for clarification; it never changes treatment.

## Project documents

- [Requirements](requirements.md)
- [API design](Apidesign.md)
- [Architecture](Architecture.md)
- [Product design](Design.md)
- [Database design](Database.md)
- [Implementation plan and team ownership](implementations.md)

## Guardrails

- Doctor approval is required before a prescription is visible to a patient.
- AI cannot diagnose, prescribe, alter dosage, or make clinical decisions.
- Possible ambiguity is shown as a flag for clinician review, never silently “corrected.”
- Use mock/de-identified patient data during development and demos.
