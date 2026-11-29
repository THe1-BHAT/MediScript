# MediScript AI — Database Design

## Core tables

| Table | Key fields | Notes |
|---|---|---|
| `users` | `id`, `role`, `name`, `phone/email` | Roles: doctor, admin |
| `patients` | `id`, `display_name`, `age`, `preferred_language` | Minimize PII for demo |
| `consultations` | `id`, `patient_id`, `doctor_id`, `transcript`, `audio_url`, `status` | Source dictation record |
| `prescriptions` | `id`, `consultation_id`, `status`, `approved_version_id` | Current workflow state |
| `prescription_versions` | `id`, `prescription_id`, `content_json`, `created_by`, `approved_at` | Immutable version snapshots |
| `share_links` | `id`, `prescription_version_id`, `token_hash`, `expires_at`, `revoked_at` | Never store raw token |
| `artifacts` | `id`, `version_id`, `type`, `language`, `storage_key` | PDF, audio, QR metadata |
| `teach_back_sessions` | `id`, `share_link_id`, `audio_url`, `transcript`, `status` | Patient response |
| `clarification_flags` | `id`, `session_id`, `field`, `approved_value`, `patient_value`, `confidence`, `resolved_at` | Review queue item |
| `audit_events` | `id`, `actor_id`, `entity_type`, `entity_id`, `action`, `created_at` | Immutable activity trail |

## Relationships

```text
patient → consultations → prescriptions → prescription_versions → share_links
                                              ├→ artifacts
share_link → teach_back_sessions → clarification_flags
users → consultations / prescription_versions / audit_events
```

## Data rules

- Prescription versions are append-only after approval.
- Patient endpoint reads only `approved_version_id` plus patient-safe artifacts.
- Store audio/PDF files outside the database; store opaque storage keys in the database.
- Hash share tokens and enforce expiration/revocation at every patient request.
