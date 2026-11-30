# MediScript AI — API Design

**Base URL:** `/api`  
**Format:** JSON (`application/json`), except audio uploads (`multipart/form-data`) and PDF/audio binary downloads.

---

## 1. Authentication & Access Model

Clinician authentication is implemented with Auth.js Credentials provider and database-backed sessions; passwords are stored as bcrypt hashes. The API contract below uses the HTTP-only session cookie. See [Implementation Decisions](Implementation-Decisions.md) for environment variables and provider configuration.

- **Clinician Endpoints (`/api/auth/*`, `/api/consultations/*`, `/api/prescriptions/*`, `/api/clarifications/*`):** Require authenticated clinician session/JWT (`Authorization: Bearer <token>` or HTTP-only session cookie), except `/api/auth/login`. Unauthenticated requests return `401 Unauthorized`.
- **Patient Endpoints (`/api/patient/:token*`):** Publicly accessible *only* with a valid, unexpired, unrevoked share token. Invalid/expired/revoked tokens return `404` or `410 Gone` without leaking prescription data.

---

## 2. Standard Error Contract

```json
{
  "error": {
    "code": "PRESCRIPTION_NOT_APPROVED",
    "message": "Prescription must be approved before generating a share link.",
    "details": {}
  }
}
```

Common codes: `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `INVALID_STATE_TRANSITION`, `TOKEN_EXPIRED_OR_REVOKED`, `AI_PROVIDER_ERROR`.

---

## 3. Clinician Endpoints

### 3.0 `POST /api/auth/login` & `GET /api/prescriptions` *(Auth & Dashboard)*
- `POST /api/auth/login`: Authenticates doctor (`{ email, password }`) and sets session cookie / returns JWT + doctor profile.
- `GET /api/prescriptions`: Lists the authenticated doctor's prescriptions (`?status=all|draft|needs_review|approved|shared|clarification_open|resolved`) with patient display name, status, open clarification count, and `updatedAt` for the Doctor Dashboard.

### 3.1 `POST /api/consultations/transcribe`
Fallback endpoint when a doctor records or uploads audio instead of using live voice dictation.

- **Request (`multipart/form-data`):**
  - `audio`: audio file (`webm`, `wav`, `mp3`, `m4a`)
  - `patientId` (optional) or `patient`: `{ displayName, age, preferredLanguage }`
- **Response (`200 OK`):**
```json
{
  "consultationId": "con_8f2a1",
  "transcript": "Take Paracetamol 500 mg one tablet twice a day after food for 3 days.",
  "sttConfidence": 0.94,
  "uncertainSegments": []
}
```

### 3.2 `POST /api/prescriptions/draft`
Creates a consultation (if not already created via audio upload) and extracts a structured **draft** prescription from a voice dictation or STT transcript.

- **Request:**
```json
{
  "consultationId": "con_8f2a1",
  "inputMode": "voice_dictation",
  "patient": {
    "displayName": "Ramesh K.",
    "age": 64,
    "preferredLanguage": "kn"
  },
  "transcript": "Paracetamol 500 mg 1 tablet twice daily after food for 3 days. Avoid alcohol. Follow up after 3 days."
}
```
- **Response (`201 Created`):**
```json
{
  "prescriptionId": "rx_101",
  "consultationId": "con_8f2a1",
  "status": "needs_review",
  "uncertainFields": [
    {
      "path": "medications[0].route",
      "reason": "Route not explicitly stated; inferred oral—please confirm."
    }
  ],
  "draft": {
    "patientId": "pat_123",
    "medications": [
      {
        "name": "Paracetamol",
        "strength": "500 mg",
        "route": "oral",
        "dose": "1 tablet",
        "frequency": "twice daily",
        "timing": "after food",
        "duration": "3 days",
        "instructions": ""
      }
    ],
    "precautions": ["Avoid alcohol", "Do not exceed prescribed dose"],
    "followUp": "Review after 3 days",
    "clinicianNotes": "Patient reported mild fever since yesterday."
  }
}
```

### 3.3 `GET /api/prescriptions/:id`
Returns full doctor-visible prescription state, current draft, approved version (if any), active share link metadata, and audit trail.

- **Response (`200 OK`):** Includes `prescriptionId`, `status`, `transcript`, `draft`, `uncertainFields`, `approvedVersion`, `shareLink`, and `auditEvents`.

### 3.4 `PATCH /api/prescriptions/:id`
Doctor updates the working draft. If the prescription was previously `approved` or `shared`, editing transitions it back to `draft` / `needs_review` for re-approval (without mutating existing `prescription_versions`).

- **Request:** Partial or full `draft` payload (`medications`, `precautions`, `followUp`, `clinicianNotes`).
- **Response (`200 OK`):** Updated prescription object with recalculated `status` (`draft` or `needs_review`).

### 3.5 `POST /api/prescriptions/:id/approve`
Validates required safety fields (`name`, `dose`, `frequency`, `duration` on every medication), creates an immutable `prescription_versions` snapshot, sets `approved_version_id`, and triggers generation of localized patient text (EN/HI/KN) and PDF/TTS artifacts.

- **Request:** `{}` (or `{ "confirmWarnings": true }` if optional fields are blank)
- **Response (`200 OK`):**
```json
{
  "prescriptionId": "rx_101",
  "status": "approved",
  "approvedVersionId": "ver_1",
  "versionNumber": 1,
  "approvedAt": "2026-11-30T06:50:00Z"
}
```
- **Validation Error (`400 Bad Request`):** Returned if any medication is missing `name`, `dose`, `frequency`, or `duration`.

### 3.6 `POST /api/prescriptions/:id/share` & `GET /api/prescriptions/:id/pdf`
- `POST /api/prescriptions/:id/share`: Generates a 32-byte random share token (storing only `SHA-256` hash), QR code payload, and PDF download URL.
  - **Guard:** Prescription must be in `approved`, `shared`, `clarification_open`, or `resolved` state with a non-null `approved_version_id`.
  - **Request:** `{ "expiresInDays": 7 }` (optional, defaults to `7`)
  - **Response (`201 Created`):**
```json
{
  "shareLinkId": "shr_55",
  "patientUrl": "https://mediscript.example/p/xK9mP2...",
  "qrDataUrl": "data:image/png;base64,...",
  "pdfUrl": "/api/prescriptions/rx_101/pdf",
  "expiresAt": "2026-12-07T06:50:00Z"
}
```
- `GET /api/prescriptions/:id/pdf`: Streams the generated `application/pdf` for the approved prescription version (`?lang=en|hi|kn`, default `en`).

### 3.7 `DELETE /api/prescriptions/:id/share` *(Revoke)*
Revokes active share links for the prescription by setting `revoked_at = NOW()`.

### 3.8 `GET /api/clarifications`
Lists open (and optionally resolved) clarification flags for the authenticated doctor.

- **Query Params:** `?status=open|resolved|all` (default `open`)
- **Response (`200 OK`):**
```json
{
  "items": [
    {
      "flagId": "flg_77",
      "prescriptionId": "rx_101",
      "patientDisplayName": "Ramesh K.",
      "field": "frequency",
      "approvedValue": "Take 1 tablet twice daily after food.",
      "patientValue": "I will take it once at night.",
      "confidence": 0.91,
      "teachBackLanguage": "kn",
      "createdAt": "2026-11-30T07:05:00Z",
      "resolvedAt": null
    }
  ]
}
```

### 3.9 `POST /api/clarifications/:id/resolve`
Records the doctor's verification/resolution for a flag. If no open flags remain on the prescription, transitions the prescription to `resolved`.

- **Request:** `{ "resolutionNote": "Called patient's daughter and confirmed morning + night doses." }`
- **Response (`200 OK`):** `{ "flagId": "flg_77", "resolvedAt": "2026-11-30T07:20:00Z", "prescriptionStatus": "resolved" }`

---

## 4. Patient Endpoints (Token-Gated)

### 4.1 `GET /api/patient/:token`
Returns **patient-safe** approved instructions in the requested language (`?lang=en|hi|kn`), plus audio URLs and PDF download link.

- **Security:** Never returns `clinicianNotes`, `uncertainFields`, or unapproved drafts.
- **Response (`200 OK`):**
```json
{
  "prescriptionVersionId": "ver_1",
  "language": "kn",
  "doctorName": "Dr. Ananya Rao",
  "clinicName": "Bengaluru Community Clinic",
  "clinicPhone": "+91-80-0000-0000",
  "approvedAt": "2026-11-30T06:50:00Z",
  "medications": [
    {
      "name": "Paracetamol",
      "strength": "500 mg",
      "plainInstruction": "ಊಟದ ನಂತರ ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ 1 ಮಾತ್ರೆ 3 ದಿನಗಳವರೆಗೆ ತೆಗೆದುಕೊಳ್ಳಿ.",
      "audioUrl": "/api/patient/xK9mP2.../audio?item=med_0&lang=kn"
    }
  ],
  "precautions": ["ಮದ್ಯಪಾನವನ್ನು ತಪ್ಪಿಸಿ", "ನಿಗದಿತ ಪ್ರಮಾಣಕ್ಕಿಂತ ಹೆಚ್ಚು ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ"],
  "followUp": "3 ದಿನಗಳ ನಂತರ ಮತ್ತೆ ಭೇಟಿ ನೀಡಿ",
  "fullAudioUrl": "/api/patient/xK9mP2.../audio?item=full&lang=kn",
  "pdfUrl": "/api/patient/xK9mP2.../pdf?lang=kn"
}
```

### 4.2 `GET /api/patient/:token/audio` & `GET /api/patient/:token/pdf`
- `GET /api/patient/:token/audio?item=full|med_0|...&lang=en|hi|kn`: Streams `audio/mpeg` (or `audio/wav`) TTS clip for the approved version, or returns `404`/`410` if token is invalid/expired/revoked.
- `GET /api/patient/:token/pdf?lang=en|hi|kn`: Streams the localized `application/pdf` prescription derived strictly from the approved version.

### 4.3 `POST /api/patient/:token/teach-back`
Accepts patient voice recording (`multipart/form-data` with `audio` + `language`) or text fallback (`{ "text": "...", "language": "en" }`), transcribes it, and compares it against the approved `prescription_versions.content_json`.

- **Source and persistence:** Hash `:token` with SHA-256 and resolve `share_links.token_hash`; require a non-revoked, unexpired link to an approved version before accepting/transcribing the submission. Persist the result in `teach_back_sessions`, create `clarification_flags` when review is required, update `prescriptions.status` as appropriate, and append an `audit_events` record. Never compare against a hard-coded demo prescription or rely on an in-memory clarification store for application state. See [Backend integration gates](implementations.md#backend-integration-gates-t1--t2).

- **Response (`200 OK`):**
```json
{
  "sessionId": "tb_90",
  "status": "needs_clarification",
  "transcript": "I will take Paracetamol once at night for three days.",
  "items": [
    {
      "field": "frequency",
      "approvedInstruction": "Take 1 tablet twice daily after food.",
      "patientInterpretation": "I will take it once at night.",
      "confidence": 0.91
    }
  ],
  "requiresClinicianReview": true,
  "patientMessage": "Let's double-check how many times a day to take Paracetamol. Please listen to the instructions again or contact your clinic."
}
```
- **All possible `status` values:**
  - `understood` (`items: []`, `requiresClinicianReview: false`)
  - `needs_clarification` (`items: [...]`, `requiresClinicianReview: true`)
  - `unable_to_assess` (`items: []`, `requiresClinicianReview: true` — flags for clinic follow-up without guessing)
