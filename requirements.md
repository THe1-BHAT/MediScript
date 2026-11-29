# MediScript AI — Requirements

## Purpose

Transform clinician dictation into a doctor-approved digital prescription, then enable patients to hear, read, and explain back the plan in Kannada, Hindi, or English.

## Users

- **Doctor:** creates, corrects, and approves prescriptions.
- **Patient/caregiver:** accesses clear instructions and completes an optional voice teach-back.
- **Administrator (future):** manages clinicians, audit access, and retention settings.

## Functional requirements

1. Doctors can record or upload a consultation voice note and view its transcript.
2. The system extracts a structured prescription draft and visibly marks uncertain/missing fields.
3. Doctors can edit medicine, dose, frequency, timing, route, duration, precautions, follow-up, and notes.
4. Only an explicit doctor approval can make a prescription patient-visible.
5. Patients can view simplified instructions in English, Hindi, and Kannada.
6. Patients can play audio instructions, download a PDF, or access the prescription using a QR link.
7. Patients can answer teach-back prompts by voice; the system identifies possible mismatches with the approved plan.
8. Doctors can review and resolve clarification flags.

## Safety requirements

- No diagnosis, medicine recommendation, treatment modification, refill authorization, or clinical triage by AI.
- Approved prescription is the sole source for patient-facing content.
- A flagged teach-back response is a prompt for clarification, not proof of non-adherence or danger.
- Uncertain transcription/evaluation must return `unable_to_assess` rather than guessing.

## Quality requirements

- Mobile-first patient experience with large controls and simple language.
- Clinician authentication; expiring/revocable patient links; audit logs.
- Encrypt sensitive data in transit and at rest.
- Support mock AI providers for a reliable demo.

## Out of scope for MVP

EHR integration, payments, SMS/WhatsApp delivery, medicine inventory, billing, drug interactions, and automated calls.
