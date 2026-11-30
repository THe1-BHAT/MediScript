# MediScript AI — Database Design

**Engine:** PostgreSQL 15+  
**ORM & Migrations:** Prisma ORM + Prisma Migrate. The committed seed fixture and shared Zod contracts are specified in [Implementation Decisions](Implementation-Decisions.md).
**Design Principles:** Immutable approved prescription snapshots, hashed share tokens, strict separation of clinician notes from patient projections, and append-only audit logging.

---

## 1. Entity Relationship Diagram

```text
users (doctors / admins)
  ├──< consultations (doctor_id)
  ├──< prescription_versions (created_by)
  └──< audit_events (actor_id)

patients
  └──< consultations (patient_id)
         └──1 prescriptions (consultation_id, current_draft_json, approved_version_id)
                └──< prescription_versions (prescription_id, version_number, content_json)
                       ├──< artifacts (version_id, type, language, storage_key)
                       └──< share_links (prescription_version_id, token_hash)
                              └──< teach_back_sessions (share_link_id, status)
                                     └──< clarification_flags (session_id, resolved_at)
```

---

## 2. Enums & Status Types

| Enum | Values |
|---|---|
| `user_role` | `doctor`, `admin` |
| `language_code` | `en`, `hi`, `kn` |
| `consultation_status` | `dictating`, `transcribed`, `extracted` |
| `prescription_status` | `draft`, `needs_review`, `approved`, `shared`, `clarification_open`, `resolved` |
| `artifact_type` | `pdf`, `audio_full`, `audio_item`, `qr_meta`, `localized_text` |
| `teach_back_status` | `understood`, `needs_clarification`, `unable_to_assess` |

---

## 3. Core Tables

### 3.1 `users`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | |
| `role` | `user_role` | `NOT NULL DEFAULT 'doctor'` | `doctor` or `admin` |
| `name` | `TEXT` | `NOT NULL` | Display name (e.g., *"Dr. Ananya Rao"*) |
| `email` | `TEXT` | `UNIQUE NOT NULL` | Login identifier |
| `password_hash` | `TEXT` | `NOT NULL` | Hashed credential (or auth provider sub) |
| `clinic_name` | `TEXT` | `NULL` | Shown on patient header & PDF |
| `clinic_phone` | `TEXT` | `NULL` | Emergency/clarification contact on patient view |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

### 3.2 `patients`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | |
| `display_name` | `TEXT` | `NOT NULL` | De-identified/mock name for demo |
| `age` | `INTEGER` | `NULL CHECK (age >= 0 AND age <= 120)` | Optional |
| `preferred_language` | `language_code` | `NOT NULL DEFAULT 'en'` | `en`, `hi`, or `kn` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

### 3.3 `consultations`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | |
| `patient_id` | `UUID` | `FK -> patients.id, NOT NULL` | |
| `doctor_id` | `UUID` | `FK -> users.id, NOT NULL` | |
| `input_mode` | `TEXT` | `NOT NULL DEFAULT 'voice_dictation'` | `voice_dictation`, `audio_upload`, `sample` |
| `transcript` | `TEXT` | `NOT NULL DEFAULT ''` | Raw voice dictation or STT transcript |
| `stt_confidence` | `NUMERIC(4,3)` | `NULL` | Optional overall STT confidence |
| `audio_storage_key` | `TEXT` | `NULL` | Opaque object storage key (if audio uploaded) |
| `status` | `consultation_status` | `NOT NULL DEFAULT 'dictating'` | |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

### 3.4 `prescriptions`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | |
| `consultation_id` | `UUID` | `FK -> consultations.id, UNIQUE NOT NULL` | 1:1 with consultation |
| `doctor_id` | `UUID` | `FK -> users.id, NOT NULL` | Owner clinician |
| `status` | `prescription_status` | `NOT NULL DEFAULT 'draft'` | State machine status |
| `draft_json` | `JSONB` | `NOT NULL` | Mutable working draft + `uncertainFields` + `clinicianNotes` |
| `approved_version_id` | `UUID` | `FK -> prescription_versions.id, NULL` | **Sole source for patient views** |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

### 3.5 `prescription_versions`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | |
| `prescription_id` | `UUID` | `FK -> prescriptions.id, NOT NULL` | |
| `version_number` | `INTEGER` | `NOT NULL` | Increments (`1, 2, ...`) per approval |
| `content_json` | `JSONB` | `NOT NULL` | Immutable approved snapshot (medications, precautions, followUp) |
| `clinician_notes` | `TEXT` | `NULL` | Stored separately; never projected to patient |
| `created_by` | `UUID` | `FK -> users.id, NOT NULL` | Approving doctor |
| `approved_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |
| *Unique* | | `UNIQUE (prescription_id, version_number)` | |

### 3.6 `share_links`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | |
| `prescription_version_id` | `UUID` | `FK -> prescription_versions.id, NOT NULL` | Bound to an approved version |
| `token_hash` | `TEXT` | `UNIQUE NOT NULL` | `SHA-256` hex of raw share token |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Default: `NOW() + INTERVAL '7 days'` |
| `revoked_at` | `TIMESTAMPTZ` | `NULL` | Non-null = immediately invalid |
| `last_accessed_at` | `TIMESTAMPTZ` | `NULL` | Updated on patient GET |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

### 3.7 `artifacts`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | |
| `version_id` | `UUID` | `FK -> prescription_versions.id, NOT NULL` | |
| `type` | `artifact_type` | `NOT NULL` | `pdf`, `audio_full`, `audio_item`, `qr_meta`, `localized_text` |
| `language` | `language_code` | `NOT NULL` | `en`, `hi`, `kn` |
| `storage_key` | `TEXT` | `NULL` | Opaque object key for PDF/MP3 |
| `payload_json` | `JSONB` | `NULL` | Cached simplified/translated text for fast reads |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

### 3.8 `teach_back_sessions`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | |
| `share_link_id` | `UUID` | `FK -> share_links.id, NOT NULL` | |
| `language` | `language_code` | `NOT NULL` | Language spoken by patient |
| `audio_storage_key` | `TEXT` | `NULL` | Opaque key for patient audio |
| `transcript` | `TEXT` | `NOT NULL DEFAULT ''` | Transcribed patient response |
| `status` | `teach_back_status` | `NOT NULL` | `understood`, `needs_clarification`, `unable_to_assess` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

### 3.9 `clarification_flags`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | |
| `session_id` | `UUID` | `FK -> teach_back_sessions.id, NOT NULL` | |
| `prescription_id` | `UUID` | `FK -> prescriptions.id, NOT NULL` | Denormalized for fast doctor queue queries |
| `field` | `TEXT` | `NOT NULL` | e.g., `frequency`, `dose`, `duration`, `timing`, `general` |
| `approved_value` | `TEXT` | `NOT NULL` | Exact approved instruction |
| `patient_value` | `TEXT` | `NOT NULL` | Patient's interpreted statement |
| `confidence` | `NUMERIC(4,3)` | `NULL` | `0.000`–`1.000` |
| `resolution_note` | `TEXT` | `NULL` | Doctor's follow-up note |
| `resolved_by` | `UUID` | `FK -> users.id, NULL` | |
| `resolved_at` | `TIMESTAMPTZ` | `NULL` | `NULL` = open flag |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

### 3.10 `audit_events`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | |
| `actor_id` | `UUID` | `FK -> users.id, NULL` | `NULL` for patient/system actions |
| `actor_type` | `TEXT` | `NOT NULL` | `doctor`, `patient`, `system` |
| `entity_type` | `TEXT` | `NOT NULL` | `consultation`, `prescription`, `share_link`, `clarification_flag` |
| `entity_id` | `UUID` | `NOT NULL` | |
| `action` | `TEXT` | `NOT NULL` | e.g., `draft_created`, `approved`, `shared`, `revoked`, `teach_back_submitted`, `flag_resolved` |
| `metadata_json` | `JSONB` | `NULL` | Non-PII summary |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

---

## 4. Recommended Indexes

- `CREATE INDEX idx_prescriptions_doctor_status ON prescriptions (doctor_id, status);`
- `CREATE INDEX idx_share_links_token_hash ON share_links (token_hash);`
- `CREATE INDEX idx_clarification_flags_open ON clarification_flags (prescription_id) WHERE resolved_at IS NULL;`
- `CREATE INDEX idx_audit_events_entity ON audit_events (entity_type, entity_id, created_at DESC);`

---

## 5. Data Integrity & Security Rules

1. **Append-Only Versions:** Application code must never `UPDATE` or `DELETE` rows in `prescription_versions`.
2. **Patient Read Isolation:** Patient endpoints may only read `prescription_versions` joined via an active `share_links` row (`revoked_at IS NULL AND expires_at > NOW()`).
3. **Opaque Binary Storage:** MVP audio recordings and PDFs are stored under a private local `./storage` directory; only opaque relative `storage_key` strings are saved in PostgreSQL. Route access through authenticated/token-gated API handlers, never a public static directory. A future object-store driver can preserve the same key interface.
4. **No Raw Tokens at Rest:** Only `token_hash` is persisted; the raw token is returned once when creating a share link.
