import {
  ExtractionResultSchema,
  REQUIRED_SAFETY_FIELDS,
  type ExtractionResult,
  type MedicationItem,
  type UncertainField,
} from "@/lib/schemas";
import { callOpenAiJson, getAiProviderMode } from "./config";

const EXTRACTION_SYSTEM_PROMPT = `You are a clinical documentation assistant.
Convert the doctor's consultation transcript into a structured prescription DRAFT.
Rules:
1. NEVER diagnose, recommend new medicines, or invent dosages/durations that were not spoken.
2. Leave missing fields as empty string "" and record them in uncertainFields with a clear reason.
3. If a field is ambiguous (e.g. "as needed" without max daily frequency), include it in uncertainFields.
4. Set status to "needs_review" if uncertainFields is non-empty or any medication lacks name, dose, frequency, or duration; otherwise "draft".
Return strict JSON matching:
{
  "status": "draft" | "needs_review",
  "uncertainFields": [{ "path": string, "reason": string }],
  "draft": {
    "medications": [{ "name": string, "strength": string, "route": string, "dose": string, "frequency": string, "timing": string, "duration": string, "instructions": string }],
    "precautions": string[],
    "followUp": string,
    "clinicianNotes": string
  }
}`;

/**
 * Extracts a structured prescription draft from a voice dictation or STT transcript.
 * Missing or ambiguous safety fields are surfaced in `uncertainFields` and never guessed.
 */
export async function extractPrescription(
  transcript: string,
  patientId?: string
): Promise<ExtractionResult> {
  const cleaned = transcript.trim();
  if (!cleaned) {
    throw new Error("Transcript cannot be empty.");
  }

  if (getAiProviderMode() === "live") {
    const raw = await callOpenAiJson<ExtractionResult>({
      systemPrompt: EXTRACTION_SYSTEM_PROMPT,
      userPrompt: `Transcript:\n${cleaned}`,
    });
    const parsed = ExtractionResultSchema.parse(raw);
    if (patientId) {
      parsed.draft.patientId = patientId;
    }
    return enforceSafetyUncertainty(parsed);
  }

  return extractMock(cleaned, patientId);
}

function enforceSafetyUncertainty(result: ExtractionResult): ExtractionResult {
  const uncertain = [...result.uncertainFields];
  const existingPaths = new Set(uncertain.map((u) => u.path));

  result.draft.medications.forEach((med, idx) => {
    for (const field of REQUIRED_SAFETY_FIELDS) {
      if (!med[field]?.trim()) {
        const path = `medications[${idx}].${field}`;
        if (!existingPaths.has(path)) {
          uncertain.push({
            path,
            reason: `Missing ${field} — please confirm before approval.`,
          });
          existingPaths.add(path);
        }
      }
    }
  });

  return {
    ...result,
    status: uncertain.length > 0 ? "needs_review" : "draft",
    uncertainFields: uncertain,
  };
}

function extractMock(transcript: string, patientId?: string): ExtractionResult {
  const uncertainFields: UncertainField[] = [];
  const medications: MedicationItem[] = [];

  // Split into sentence-like clauses to detect medications
  const sentences = transcript
    .split(/[.?!;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const sentence of sentences) {
    if (/^(precautions?|follow\s*up|review|patient)\b/i.test(sentence)) {
      continue;
    }
    const med = parseMedicationSentence(sentence);
    if (med) {
      medications.push(med);
    }
  }

  if (medications.length === 0) {
    medications.push({
      name: "Unconfirmed medicine",
      strength: "",
      route: "",
      dose: "",
      frequency: "",
      timing: "",
      duration: "",
      instructions: transcript,
    });
    uncertainFields.push({
      path: "medications[0].name",
      reason: "Could not reliably identify medicine name from transcript.",
    });
  }

  // Flag inferred or missing fields
  medications.forEach((med, idx) => {
    if (!med.route) {
      med.route = "oral";
      uncertainFields.push({
        path: `medications[${idx}].route`,
        reason: "Route not explicitly stated; inferred oral — please confirm.",
      });
    }
    if (/as needed|sos/i.test(med.frequency)) {
      uncertainFields.push({
        path: `medications[${idx}].frequency`,
        reason: "Ambiguous 'as needed' frequency — specify max daily limit.",
      });
    }
  });

  const precautions = extractPrecautions(transcript);
  const followUp = extractFollowUp(transcript);
  const symptoms = /(?:symptoms?|complains?\s+of|presenting\s+with)\s*:?\s*([^.\n]+)/i.exec(transcript)?.[1]?.trim() ?? "";
  const symptomDuration = /(?:since|for\s+the\s+past)\s+(\d+\s*(?:day|days|week|weeks|month|months))/i.exec(transcript)?.[1]?.trim() ?? "";
  const medicalHistory = /(?:history\s+of|known\s+case\s+of)\s*:?\s*([^.\n]+)/i.exec(transcript)?.[1]?.trim() ?? "";
  const allergyMatch = /(?:allerg(?:y|ies|ic)\s*(?:to)?)\s*:?\s*([^.\n]+)/i.exec(transcript)?.[1]?.trim();
  const allergies = allergyMatch ? allergyMatch.split(/,|and/i).map((a) => a.trim()).filter(Boolean) : [];
  const diagnosis = /(?:diagnosis|diagnosed\s+with|impression)\s*:?\s*([^.\n]+)/i.exec(transcript)?.[1]?.trim() ?? "";

  return enforceSafetyUncertainty({
    status: uncertainFields.length > 0 ? "needs_review" : "draft",
    uncertainFields,
    draft: {
      patientId,
      symptoms,
      symptomDuration,
      medicalHistory,
      allergies,
      diagnosis,
      medications,
      precautions,
      followUp,
      clinicianNotes: "",
    },
  });
}

function parseMedicationSentence(sentence: string): MedicationItem | null {
  const strengthMatch = sentence.match(/\b(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu))\b/i);
  const nameMatch = sentence.match(
    /(?:prescribe|take|start|give)?\s*([A-Z][a-zA-Z0-9-]{2,})(?=\s+\d|\s+one|\s+two|\s+1|\s+2|\s+after|\s+before|$)/i
  );

  if (!strengthMatch && !/\b(tablet|capsule|syrup|drop|puff)s?\b/i.test(sentence)) {
    return null;
  }

  const name = nameMatch ? capitalize(nameMatch[1]) : "";
  const strength = strengthMatch ? strengthMatch[1].replace(/\s+/g, " ") : "";

  const doseMatch = sentence.match(
    /\b((?:one|two|three|half|\d+(?:\.\d+)?)\s*(?:tablet|tablets|capsule|capsules|ml|drops|puffs))\b/i
  );
  const frequency = matchFrequency(sentence);
  const timingMatch = sentence.match(
    /\b(after food|before food|with food|empty stomach|at night|in the morning|at bedtime)\b/i
  );
  const durationMatch = sentence.match(
    /\bfor\s+(\d+\s*(?:day|days|week|weeks|month|months))\b/i
  );
  const routeMatch = sentence.match(/\b(oral|topical|intravenous|iv|im|inhaled)\b/i);

  return {
    name,
    strength,
    route: routeMatch ? routeMatch[1].toLowerCase() : "",
    dose: doseMatch ? normalizeNumberWord(doseMatch[1]) : "",
    frequency,
    timing: timingMatch ? timingMatch[1].toLowerCase() : "",
    duration: durationMatch ? durationMatch[1].toLowerCase() : "",
    instructions: "",
  };
}

function matchFrequency(text: string): string {
  const lower = text.toLowerCase();
  if (/\b(twice daily|twice a day|two times a day|bd)\b/.test(lower)) {
    return "twice daily";
  }
  if (/\b(thrice daily|three times a day|tid)\b/.test(lower)) {
    return "three times daily";
  }
  if (/\b(once daily|once a day|one time a day|od|at night|every morning)\b/.test(lower)) {
    return "once daily";
  }
  if (/\b(as needed|sos)\b/.test(lower)) {
    return "as needed";
  }
  return "";
}

function extractPrecautions(transcript: string): string[] {
  const match = transcript.match(/precautions?\s*:\s*([^.]+)/i);
  if (match) {
    return match[1]
      .split(/\band\b|,/i)
      .map((p) => capitalize(p.trim()))
      .filter(Boolean);
  }
  const items: string[] = [];
  if (/avoid alcohol/i.test(transcript)) items.push("Avoid alcohol");
  if (/avoid driving/i.test(transcript)) items.push("Avoid driving");
  return items;
}

function extractFollowUp(transcript: string): string {
  const match = transcript.match(/(?:follow\s*up|review)\s+(?:after|in)\s+([^.]+)/i);
  return match ? `Review after ${match[1].trim()}` : "";
}

function normalizeNumberWord(text: string): string {
  return text
    .replace(/\bone\b/i, "1")
    .replace(/\btwo\b/i, "2")
    .replace(/\bthree\b/i, "3")
    .toLowerCase();
}

function capitalize(str: string): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}
