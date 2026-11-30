# MediScript AI — Implementation Decisions

These choices resolve the stack and shared-contract questions for the hackathon MVP. The fixture contains synthetic demo data only.

## Concrete stack

| Concern | Choice |
|---|---|
| Web/API | Next.js App Router, TypeScript, Node.js runtime |
| Database / ORM | PostgreSQL 15+ with Prisma ORM and Prisma Migrate |
| Validation | Zod; infer TypeScript types from the schemas below |
| Clinician authentication | Auth.js Credentials provider with JWT sessions; clinician accounts and bcrypt password hashes live in PostgreSQL. Patient access remains via revocable share tokens. |
| Live LLM | OpenAI Chat Completions JSON mode, `gpt-4.1-mini`, for extraction, translation/simplification, and teach-back classification; validate every structured response with Zod. |
| Live STT | OpenAI Audio Transcriptions API (`whisper-1`) for uploaded/recorded audio. Wispr Flow remains the preferred direct dictation path. |
| Live TTS | OpenAI Audio Speech API (`gpt-4o-mini-tts`) for English, Hindi, and Kannada; verify language quality in the demo and retain browser speech synthesis as a fallback. |
| PDF | `@react-pdf/renderer`, generated server-side from the approved version only |
| File storage | Local private `./storage` directory for MVP; persist opaque relative keys in PostgreSQL. Keep the storage interface replaceable for S3-compatible storage later. Never serve files directly from a public directory. |
| QR | `qrcode` package; QR contains only the share URL and no patient data. |

`AI_PROVIDER_MODE=mock` is deterministic and requires no provider credentials. `live` selects the providers above. Do not send real patient data to external AI services in the hackathon MVP; use synthetic/de-identified data.

## Environment template

```dotenv
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/mediscript?schema=public"
AUTH_SECRET="replace-with-a-random-secret-at-least-32-characters"
AUTH_URL="http://localhost:3000"
AI_PROVIDER_MODE="mock"
OPENAI_API_KEY=""
OPENAI_LLM_MODEL="gpt-4.1-mini"
OPENAI_STT_MODEL="whisper-1"
OPENAI_TTS_MODEL="gpt-4o-mini-tts"
APP_BASE_URL="http://localhost:3000"
STORAGE_DRIVER="local"
LOCAL_STORAGE_DIR="./storage"
SHARE_LINK_TTL_DAYS="7"
```

In `live` mode, `OPENAI_API_KEY` is required. `AUTH_SECRET` must be replaced before running outside local development. Keep `.env.local` out of version control; commit these names and safe defaults in `.env.example`.

## Shared Zod schemas

Place these definitions in `src/lib/schemas/prescription.ts`, `src/lib/schemas/patient-view.ts`, and `src/lib/schemas/teach-back.ts`, respectively. These contracts use the names and status values in [API Design](Apidesign.md).

### `src/lib/schemas/prescription.ts`

```ts
import { z } from "zod";

export const LanguageSchema = z.enum(["en", "hi", "kn"]);
export const UncertainFieldSchema = z.object({
  path: z.string().min(1),
  reason: z.string().min(1),
  confidence: z.number().min(0).max(1).optional(),
});

export const MedicationSchema = z.object({
  name: z.string().min(1),
  strength: z.string().default(""),
  route: z.string().default(""),
  dose: z.string().min(1),
  frequency: z.string().min(1),
  timing: z.string().default(""),
  duration: z.string().min(1),
  instructions: z.string().default(""),
});

export const PrescriptionContentSchema = z.object({
  patientId: z.string().optional(),
  patient: z.object({
    displayName: z.string().min(1),
    age: z.number().int().min(0).max(130).optional(),
    preferredLanguage: LanguageSchema,
  }),
  medications: z.array(MedicationSchema).min(1),
  precautions: z.array(z.string()),
  followUp: z.string().default(""),
  clinicianNotes: z.string().default(""),
});

export type PrescriptionContent = z.infer<typeof PrescriptionContentSchema>;
export type UncertainField = z.infer<typeof UncertainFieldSchema>;
```

### `src/lib/schemas/patient-view.ts`

```ts
import { z } from "zod";
import { LanguageSchema } from "./prescription";

export const PatientPrescriptionViewSchema = z.object({
  prescriptionVersionId: z.string(),
  language: LanguageSchema,
  doctorName: z.string(),
  clinicName: z.string(),
  clinicPhone: z.string().optional(),
  approvedAt: z.string().datetime(),
  medications: z.array(z.object({
    name: z.string(),
    strength: z.string(),
    plainInstruction: z.string(),
    audioUrl: z.string().url().or(z.string().startsWith("/")),
  })),
  precautions: z.array(z.string()),
  followUp: z.string(),
  fullAudioUrl: z.string().url().or(z.string().startsWith("/")),
  pdfUrl: z.string().url().or(z.string().startsWith("/")),
});

export type PatientPrescriptionView = z.infer<typeof PatientPrescriptionViewSchema>;
```

This projection intentionally has no `clinicianNotes`, extraction confidence, or draft fields.

### `src/lib/schemas/teach-back.ts`

```ts
import { z } from "zod";
import { LanguageSchema } from "./prescription";

export const TeachBackStatusSchema = z.enum([
  "understood",
  "needs_clarification",
  "unable_to_assess",
]);

export const TeachBackItemSchema = z.object({
  field: z.enum(["dose", "frequency", "timing", "duration", "precautions", "followUp"]),
  approvedInstruction: z.string(),
  patientInterpretation: z.string(),
  confidence: z.number().min(0).max(1),
});

export const TeachBackResultSchema = z.object({
  sessionId: z.string(),
  status: TeachBackStatusSchema,
  language: LanguageSchema,
  transcript: z.string(),
  items: z.array(TeachBackItemSchema),
  requiresClinicianReview: z.boolean(),
  patientMessage: z.string(),
});

export type TeachBackResult = z.infer<typeof TeachBackResultSchema>;
```

## Seed fixture: `rx_demo_01`

Save the following as `prisma/fixtures/rx_demo_01.json`. It is an already approved, synthetic fixture for local/mock demos; the seed script should validate `content` with `PrescriptionContentSchema` before inserting it as version 1. The mocked patient payloads and teach-back answer can be selected by the mock adapters.

```json
{
  "id": "rx_demo_01",
  "status": "approved",
  "versionNumber": 1,
  "approvedAt": "2026-01-15T10:00:00.000Z",
  "consultationTranscript": "Synthetic demo: Ramesh, age 64, prefers Kannada. Paracetamol 500 mg, one tablet twice daily after food for 3 days. Avoid alcohol. Follow up after 3 days.",
  "content": {
    "patientId": "pat_demo_01",
    "patient": {
      "displayName": "Ramesh K. (Demo)",
      "age": 64,
      "preferredLanguage": "kn"
    },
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
    "precautions": ["Avoid alcohol."],
    "followUp": "Follow up after 3 days.",
    "clinicianNotes": "Synthetic fixture. Not a real patient or medical record."
  },
  "uncertainFields": [],
  "mockTeachBack": {
    "language": "kn",
    "transcript": "I will take one tablet twice a day after food for three days.",
    "status": "understood"
  }
}
```

The `mockTeachBack` block is seed/test-driver metadata and is not part of `PrescriptionContent` or any patient API response.
