import {
  TeachBackResultSchema,
  type ClarificationItem,
  type LanguageCode,
  type MedicationItem,
  type PrescriptionContent,
  type TeachBackResult,
} from "@/lib/schemas";
import { callOpenAiJson, getAiProviderMode } from "./config";

export interface EvaluateTeachBackInput {
  approvedPrescription: PrescriptionContent;
  patientTranscript: string;
  sttConfidence?: number;
  language: LanguageCode;
}

const MIN_STT_CONFIDENCE = 0.5;

const TEACH_BACK_SYSTEM_PROMPT = `You are a clinical communication verification assistant.
Compare the patient's teach-back transcript STRICTLY against the doctor-approved prescription.
Rules:
1. NEVER diagnose, recommend medicines, or alter the approved regimen.
2. Check dose, frequency, duration, timing, and precautions.
3. If the transcript is empty, off-topic, or too unclear to evaluate, return status "unable_to_assess" and requiresClinicianReview: true.
4. If any parameter mismatches the approved prescription, return status "needs_clarification", list each mismatch in items[] with the exact approvedInstruction, patientInterpretation, and confidence (0..1), and set requiresClinicianReview: true.
5. Never show an AI-invented dose in patientMessage; ask the patient to replay instructions or contact the clinic.
Return strict JSON matching:
{
  "status": "understood" | "needs_clarification" | "unable_to_assess",
  "transcript": string,
  "items": [{ "field": string, "approvedInstruction": string, "patientInterpretation": string, "confidence": number }],
  "requiresClinicianReview": boolean,
  "patientMessage": string
}`;

/**
 * Compares a patient's teach-back explanation against the doctor-approved prescription.
 * Returns safe clarification flags only — never AI-made medical corrections.
 */
export async function evaluateTeachBack(
  input: EvaluateTeachBackInput
): Promise<TeachBackResult> {
  const transcript = input.patientTranscript.trim();
  const confidence = input.sttConfidence ?? 1;

  if (!transcript || confidence < MIN_STT_CONFIDENCE) {
    return {
      status: "unable_to_assess",
      transcript,
      items: [],
      requiresClinicianReview: true,
      patientMessage:
        "We couldn't hear that clearly. Please try recording again in a quiet spot, or contact your clinic.",
    };
  }

  if (getAiProviderMode() === "live") {
    const raw = await callOpenAiJson<TeachBackResult>({
      systemPrompt: TEACH_BACK_SYSTEM_PROMPT,
      userPrompt: JSON.stringify({
        approvedPrescription: input.approvedPrescription,
        patientTranscript: transcript,
        language: input.language,
      }),
    });
    return TeachBackResultSchema.parse(raw);
  }

  return evaluateTeachBackMock(input.approvedPrescription, transcript);
}

function evaluateTeachBackMock(
  approved: PrescriptionContent,
  transcript: string
): TeachBackResult {
  const lower = transcript.toLowerCase();
  const items: ClarificationItem[] = [];

  for (const med of approved.medications) {
    const medLower = med.name.toLowerCase();
    // Only check medication-specific mismatches if the patient mentioned it or there is 1 med
    const mentionsMed =
      approved.medications.length === 1 || lower.includes(medLower);
    if (!mentionsMed) continue;

    const approvedSummary = formatApprovedInstruction(med);

    // 1. Check frequency mismatch
    const expectedFreq = normalizeFrequency(med.frequency);
    const spokenFreq = detectSpokenFrequency(lower);
    if (expectedFreq && spokenFreq && expectedFreq !== spokenFreq) {
      items.push({
        field: "frequency",
        approvedInstruction: approvedSummary,
        patientInterpretation: transcript,
        confidence: 0.91,
      });
    }

    // 2. Check timing mismatch (after food vs before food)
    if (
      med.timing.toLowerCase().includes("after food") &&
      /before food|empty stomach/i.test(lower)
    ) {
      items.push({
        field: "timing",
        approvedInstruction: approvedSummary,
        patientInterpretation: transcript,
        confidence: 0.89,
      });
    } else if (
      med.timing.toLowerCase().includes("before food") &&
      /after food/i.test(lower)
    ) {
      items.push({
        field: "timing",
        approvedInstruction: approvedSummary,
        patientInterpretation: transcript,
        confidence: 0.89,
      });
    }

    // 3. Check duration mismatch (e.g. "3 days" vs "5 days")
    const expectedDays = med.duration.match(/(\d+)\s*day/i)?.[1];
    const spokenDays = lower.match(/(\d+)\s*day/i)?.[1];
    if (expectedDays && spokenDays && expectedDays !== spokenDays) {
      items.push({
        field: "duration",
        approvedInstruction: approvedSummary,
        patientInterpretation: transcript,
        confidence: 0.88,
      });
    }

    // 4. Check dose mismatch (e.g. "1 tablet" vs "2 tablets")
    const expectedDose = med.dose.match(/(\d+)\s*tablet/i)?.[1];
    const spokenDose = lower.match(/(\d+|two|three)\s*tablet/i)?.[1];
    const normalizedSpokenDose = spokenDose
      ?.replace("two", "2")
      .replace("three", "3");
    if (
      expectedDose &&
      normalizedSpokenDose &&
      expectedDose !== normalizedSpokenDose
    ) {
      items.push({
        field: "dose",
        approvedInstruction: approvedSummary,
        patientInterpretation: transcript,
        confidence: 0.9,
      });
    }
  }

  // 5. Check precautions mismatches (e.g. alcohol/driving contraindications)
  for (const precaution of approved.precautions) {
    const pLower = precaution.toLowerCase();
    if (
      pLower.includes("alcohol") &&
      /\b(drink|drinking|alcohol|beer|wine|whisky|liquor)\b/i.test(lower) &&
      !/\b(avoid|no|not|won't|will not|don't|do not)\b/i.test(lower)
    ) {
      items.push({
        field: "precautions",
        approvedInstruction: precaution,
        patientInterpretation: transcript,
        confidence: 0.87,
      });
    } else if (
      pLower.includes("driving") &&
      /\b(drive|driving|car|bike|scooter)\b/i.test(lower) &&
      !/\b(avoid|no|not|won't|will not|don't|do not)\b/i.test(lower)
    ) {
      items.push({
        field: "precautions",
        approvedInstruction: precaution,
        patientInterpretation: transcript,
        confidence: 0.86,
      });
    }
  }

  if (items.length > 0) {
    return {
      status: "needs_clarification",
      transcript,
      items,
      requiresClinicianReview: true,
      patientMessage:
        "Let's double-check one detail together. Please listen to your doctor's instructions again or contact your clinic. We've also notified your doctor.",
    };
  }

  // If transcript has no recognizable medicine or instruction terms, do not guess
  const hasAnyRelevantTerm = approved.medications.some((m) =>
    lower.includes(m.name.toLowerCase())
  ) || /\b(tablet|medicine|day|days|food|morning|night|daily|once|twice)\b/i.test(lower);

  if (!hasAnyRelevantTerm) {
    return {
      status: "unable_to_assess",
      transcript,
      items: [],
      requiresClinicianReview: true,
      patientMessage:
        "We couldn't match that to your medicines. Please try recording again or contact your clinic.",
    };
  }

  return {
    status: "understood",
    transcript,
    items: [],
    requiresClinicianReview: false,
    patientMessage:
      "Great! Your explanation matches your doctor's instructions.",
  };
}

function formatApprovedInstruction(med: MedicationItem): string {
  const parts = [
    `${med.name}${med.strength ? ` ${med.strength}` : ""}:`,
    "Take",
    med.dose,
    med.frequency,
    med.timing,
    med.duration ? `for ${med.duration}` : "",
  ].filter(Boolean);
  return `${parts.join(" ")}.`;
}

function normalizeFrequency(freq: string): "once" | "twice" | "thrice" | null {
  const lower = freq.toLowerCase();
  if (/twice|two times|bd/.test(lower)) return "twice";
  if (/thrice|three times|tid/.test(lower)) return "thrice";
  if (/once|one time|od/.test(lower)) return "once";
  return null;
}

function detectSpokenFrequency(text: string): "once" | "twice" | "thrice" | null {
  if (/\b(twice|two times|2 times)\b/.test(text)) return "twice";
  if (/\b(thrice|three times|3 times)\b/.test(text)) return "thrice";
  if (/\b(once|one time|1 time)\b/.test(text)) return "once";
  return null;
}
