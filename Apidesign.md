# MediScript AI — API Design

All clinician endpoints require authenticated clinician access. Patient endpoints use an expiring, revocable share token. API responses use JSON.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/consultations/transcribe` | Upload doctor audio; receive transcript and confidence notes |
| `POST` | `/api/prescriptions/draft` | Create structured draft from transcript |
| `GET` | `/api/prescriptions/:id` | Get doctor-visible prescription and audit data |
| `PATCH` | `/api/prescriptions/:id` | Doctor updates a draft |
| `POST` | `/api/prescriptions/:id/approve` | Validate, version, and approve prescription |
| `POST` | `/api/prescriptions/:id/share` | Create patient link, expiry, and QR payload |
| `GET` | `/api/patient/:token` | Get approved patient-safe content |
| `POST` | `/api/patient/:token/teach-back` | Upload/submit patient response |
| `GET` | `/api/clarifications` | List doctor’s open clarification flags |
| `POST` | `/api/clarifications/:id/resolve` | Record doctor resolution |

## Prescription payload

```json
{
  "patientId": "pat_123",
  "medications": [{
    "name": "Paracetamol",
    "strength": "500 mg",
    "route": "oral",
    "dose": "1 tablet",
    "frequency": "twice daily",
    "timing": "after food",
    "duration": "3 days",
    "instructions": ""
  }],
  "precautions": ["Do not exceed prescribed dose"],
  "followUp": "Review after 3 days"
}
```

## Teach-back response

```json
{
  "status": "needs_clarification",
  "items": [{
    "field": "frequency",
    "approvedInstruction": "Take once each morning after breakfast.",
    "patientInterpretation": "I will take it twice daily.",
    "confidence": 0.91
  }],
  "requiresClinicianReview": true
}
```

The API must never return hidden model reasoning, clinical recommendations, or clinician-only notes to a patient.
