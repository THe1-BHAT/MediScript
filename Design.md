# MediScript AI — Product & UX Design

**Event:** Wispr × Scaler Hackathon  
**Design Goal:** Effortless voice-first speed for busy Indian clinicians; calm, audio-first clarity for elderly and low-literacy patients in English, Hindi, and Kannada.

---

## 1. Core Design Principles

1. **Calm, Reassuring, Clinical:** Avoid sterile, intimidating hospital forms or alarmist red popups for patients. Use warm, supportive language.
2. **One Clear Action Per Screen:** Especially on patient mobile views—never crowd a screen with competing CTAs.
3. **Audio-First & Low-Literacy Friendly:** Every patient instruction has a large **Listen** button alongside simple icons and plain language.
4. **Honest Uncertainty:** Never present an AI guess as fact.
   - Doctor UI: *"Please confirm duration"* (amber highlight).
   - Patient UI: *"Let’s double-check this together — please listen again or check with your clinic."*

---

## 2. Visual & Accessibility System

### Color Tokens
| Role | Hex | Usage |
|---|---|---|
| **Primary Trust Teal** | `#0F766E` | Primary buttons, doctor headers, active states |
| **Deep Clinical Blue** | `#1E3A5F` | Headings, navigation, trust badges |
| **Soft Mint Surface** | `#F0FDFA` | Patient page background, calm instruction cards |
| **Card White** | `#FFFFFF` | Medication cards, editor panels (`1px solid #E2E8F0`) |
| **Review Amber** | `#D97706` / `#FEF3C7` | Missing/uncertain extraction fields, open clarification flags |
| **Success Green** | `#15803D` / `#DCFCE7` | Approved badge, `understood` teach-back confirmation |
| **Urgent Red** | `#B91C1C` / `#FEE2E2` | **Only** for doctor-authored urgent warnings / emergency instructions |

### Typography & Sizing
- **Font Family:** `Inter` / system sans-serif for English; `Noto Sans Devanagari` for Hindi (`हिन्दी`); `Noto Sans Kannada` for Kannada (`ಕನ್ನಡ`).
- **Patient Body Text:** Minimum **18 px** (`1.125rem`), line-height `1.6`.
- **Patient Headings:** **24–28 px** bold.
- **Touch Targets:** Minimum **48×48 px** on all buttons (Play Audio, Language Switcher, Record Teach-Back).

### Accessibility Checklist
- Visible `2px` focus rings on all interactive elements.
- Text labels paired with every icon (no icon-only buttons on patient screens).
- Full keyboard navigation on doctor desktop workspace.
- Written transcript displayed alongside every audio player.

---

## 3. Doctor Workspace Flow (`/doctor/*`)

### Screen D1: Doctor Dashboard (`/doctor`)
- **Primary CTA:** `+ New Consultation` (prominent top-right and hero card).
- **Clarification Queue Banner:** Shows count of `clarification_open` items needing attention, with direct jump to review.
- **Recent Prescriptions Table/List:** Patient display name, timestamp, status pill (`Draft`, `Needs Review`, `Approved`, `Shared`, `Clarification Open`, `Resolved`), and quick action (`Edit` / `View QR` / `Resolve`).

### Screen D2: Dictate Consultation (`/doctor/consultations/new`)
- **Patient Mini-Header:** Optional de-identified `Display Name`, `Age`, and `Preferred Language` (`en` | `hi` | `kn`).
- **Wispr Flow Dictation Zone:**
  - Large, auto-focused transcript textarea with clear badge: *"Ready for Wispr Flow dictation — press your Wispr shortcut and speak naturally."*
  - Sample consultation quick-load pills (e.g., *"Load Fever & Cough Sample"*, *"Load Diabetes Follow-up Sample"*) for fast hackathon demos.
  - Secondary **Record / Upload Audio** button as STT fallback.
- **Primary CTA:** `Extract Prescription Draft →`

### Screen D3: Review & Approve Prescription (`/doctor/prescriptions/[id]`)
- **Split Layout (Desktop):**
  - **Left/Top:** Collapsible original consultation transcript for quick cross-checking.
  - **Right/Main:** Grouped **Medication Cards**, **Precautions**, **Follow-Up**, and **Clinician-Only Notes** (clearly marked *"Private — never shown to patient"*).
- **Medication Card Fields:** `Name`, `Strength`, `Route`, `Dose`, `Frequency`, `Timing (before/after food)`, `Duration`, `Extra Instructions`.
- **Uncertainty UX:** Any field in `uncertainFields` or missing a required safety value (`name`, `dose`, `frequency`, `duration`) has an **amber border + badge** (*"Needs review"*).
- **Approval Gate:** `Approve Prescription` button is disabled (with helper text) until required fields are filled. Clicking **Approve** opens a 1-step confirmation summary and locks the immutable version.

### Screen D4: Share & Export (`/doctor/prescriptions/[id]` post-approval)
- Displays **Approved v1** badge with timestamp.
- **QR Code Card:** Scannable QR linking to `/p/<token>`, plus **Copy Patient Link** and **Revoke Link** actions.
- **Download PDF** button + **Preview Patient View** link.

### Screen D5: Clarification Queue (`/doctor/clarifications`)
- Lists all `clarification_open` flags sorted newest first.
- Each card shows side-by-side comparison:
  - **Approved Instruction:** e.g., *"Take 1 tablet once each morning after breakfast."*
  - **Patient Said:** e.g., *"I will take it twice a day."* (plus audio replay of patient's teach-back).
  - **Flagged Field & Confidence:** e.g., `frequency` · `91% match confidence` (or `Unable to assess — audio unclear`).
- **Actions:** Optional resolution note + `Mark Resolved` button.

---

## 4. Patient Mobile Flow (`/p/[token]`)

### Screen P1: Welcome & Language Selection
- **Greeting:** *"Your doctor shared your care plan"* (with doctor name & date).
- **3 Large Language Cards:**
  - **English**
  - **हिन्दी (Hindi)**
  - **ಕನ್ನಡ (Kannada)**
- **Caregiver Toggle / Note:** *"Helping a family member? Tap below to continue."*
- **Primary CTA:** `View My Instructions →`

### Screen P2: Today’s Instructions
- **Top Audio Bar:** Prominent `🔊 Listen to All Instructions` button + `📄 Download PDF` button.
- **Language Switcher:** Always accessible in the top bar.
- **Simplified Medication Cards:**
  - Medicine name & strength in large bold text.
  - Simple visual timing chips (e.g., ☀️ Morning · 🌙 Night · 🍽️ After food).
  - Plain-language sentence in selected language.
  - Dedicated `🔊 Listen` button per card.
- **Precautions & Follow-Up Card:** Icon-led bullet list + follow-up date/timeframe + emergency clinic contact note.
- **Primary CTA (bottom):** `Check My Understanding →`

### Screen P3: Voice Teach-Back (`Check My Understanding`)
- **Single-Prompt Card:** *"In your own words, please tell me how and when you will take your medicines."* (localized in EN/HI/KN, with a `🔊 Hear Question` button).
- **Large Mic Button:** Tap to Record → Tap to Stop → Playback preview (`▶ Replay`) → `Submit Answer` (or `Re-record`).
- **Demo Fallback:** Expandable *"Type response instead"* option for silent demo rooms.

### Screen P4: Teach-Back Result
- **Case A (`understood`):** Soft green card — *"Great! Your explanation matches your doctor’s instructions."*
- **Case B (`needs_clarification`):** Calm amber card — *"Let’s double-check one detail together."* Shows the **approved** instruction (with `🔊 Listen` button) and says *"We’ve also notified your doctor so they can clarify if needed."* Never displays an AI-invented dose.
- **Case C (`unable_to_assess`):** Calm neutral card — *"We couldn’t hear that clearly. Please try recording again in a quiet spot, or contact your clinic."*

### Error / Expired Link Screen (`/p/[token]` invalid)
- Friendly message: *"This prescription link has expired or is no longer active. Please contact your clinic for a new link."* (No stack traces or technical jargon.)
