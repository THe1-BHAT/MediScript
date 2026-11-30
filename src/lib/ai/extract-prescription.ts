import OpenAI from "openai";
import { getAiProviderMode } from "./config";
import { z } from "zod";
import {
  PrescriptionContentSchema,
  UncertainFieldSchema,
  type PrescriptionContent,
  type UncertainField,
} from "@/lib/schemas/prescription";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "mock-mode-no-key",
});

function capitalize(str: string): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function normalizeNumberWord(text: string): string {
  return text
    .replace(/\bone\b/i, "1")
    .replace(/\btwo\b/i, "2")
    .replace(/\bthree\b/i, "3")
    .toLowerCase();
}

function matchFrequency(text: string): string {
  const lower = text.toLowerCase();
  if (/\b(twice daily|twice a day|two times a day|bd)\b/.test(lower)) {
    return "twice daily";
  }
  if (/\b(thrice daily|three times a day|tid)\b/.test(lower)) {
    return "three times daily";
  }
  if (/\b(once daily|once a day|one time a day|od|at night|every morning|every night)\b/.test(lower)) {
    return "once daily";
  }
  if (/\b(every \d+ hours)\b/.test(lower)) {
    return lower.match(/\b(every \d+ hours)\b/)?.[1] ?? "";
  }
  if (/\b(as needed|sos)\b/.test(lower)) {
    return "as needed";
  }
  return "";
}

function parseMedicationSentence(sentence: string) {
  const strengthMatch = sentence.match(/\b(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|units?))\b/i);
  const hasMedCue = /\b(take|prescribe|start|give|tablet|tablets|capsule|capsules|syrup|drop|drops|puff|puffs)\b/i.test(sentence);
  if (!strengthMatch && !hasMedCue) return null;

  const nameMatch = sentence.match(
    /(?:prescribe|take|start|give)\s+([A-Za-z][A-Za-z0-9-]{2,})(?=\s+\d|\s+one|\s+two|\s+1|\s+2|\s+tablet|\s+capsule|\s+syrup|\s+after|\s+before|$)/i
  ) ?? sentence.match(
    /\b([A-Z][a-zA-Z0-9-]{2,})(?=\s+\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu))/
  );

  const name = nameMatch ? capitalize(nameMatch[1]) : "";
  if (!name || /^(patient|diagnosis|symptoms?|precautions?|follow|history|allerg)/i.test(name)) {
    return null;
  }

  const strength = strengthMatch ? strengthMatch[1].replace(/\s+/g, " ") : "";
  const doseMatch = sentence.match(
    /\b((?:one|two|three|half|\d+(?:\.\d+)?)\s*(?:tablet|tablets|capsule|capsules|ml|drops|puffs|tsp))\b/i
  );
  const frequency = matchFrequency(sentence);
  const timingMatch = sentence.match(
    /\b(after food|before food|with food|after meals|before meals|empty stomach|at night|in the morning|at bedtime)\b/i
  );
  const durationMatch = sentence.match(
    /\bfor\s+(\d+\s*(?:day|days|week|weeks|month|months))\b/i
  );
  const routeMatch = sentence.match(/\b(oral|topical|intravenous|iv|im|inhaled)\b/i);

  return {
    name,
    strength,
    route: routeMatch ? routeMatch[1].toLowerCase() : "oral",
    dose: doseMatch ? normalizeNumberWord(doseMatch[1]) : "1 tablet",
    frequency,
    timing: timingMatch ? timingMatch[1].toLowerCase() : "",
    duration: durationMatch ? durationMatch[1].toLowerCase() : "",
    instructions: "",
  };
}

function mockExtract(transcript: string): {
  draft: PrescriptionContent;
  uncertainFields: UncertainField[];
} {
  // Ignore clauses where patient merely mentions past self-medication
  const clauses = transcript
    .split(/[.?!;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const prescribedClauses = clauses.filter(
    (clause) =>
      !/\b(?:i\s+took|already\s+taking|was\s+taking|patient\s+mentioned|tried)\b/i.test(
        clause
      )
  );

  const medications: PrescriptionContent["medications"] = [];
  for (const clause of prescribedClauses) {
    if (/^(precautions?|follow\s*up|review|diagnosis|symptoms?|history|allerg)/i.test(clause)) {
      continue;
    }
    const med = parseMedicationSentence(clause);
    if (med) {
      medications.push(med);
    }
  }

  const uncertainFields: UncertainField[] = [];
  if (medications.length === 0) {
    medications.push({
      name: "",
      strength: "",
      route: "",
      dose: "",
      frequency: "",
      timing: "",
      duration: "",
      instructions: "",
    });
    uncertainFields.push({
      path: "medications[0].name",
      reason: "No prescribed medicine was detected in the recording. Please confirm.",
    });
  } else {
    medications.forEach((med, idx) => {
      if (!med.dose.trim()) {
        uncertainFields.push({
          path: `medications[${idx}].dose`,
          reason: `Dose for ${med.name || "medicine"} was not stated clearly.`,
        });
      }
      if (!med.frequency.trim()) {
        uncertainFields.push({
          path: `medications[${idx}].frequency`,
          reason: `Frequency for ${med.name || "medicine"} was not stated clearly.`,
        });
      }
      if (!med.duration.trim()) {
        uncertainFields.push({
          path: `medications[${idx}].duration`,
          reason: `Duration for ${med.name || "medicine"} was not stated clearly.`,
        });
      }
    });
  }

  const nameMatch =
    /(?:patient(?:\s+name)?(?:\s+is)?|name\s*:)\s*([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/i.exec(
      transcript
    );
  const ageMatch = /(?:age\s*(?:is|:)?\s*(\d{1,3})|(\d{1,3})\s*(?:years?\s*old|yrs?\b))/i.exec(
    transcript
  );
  const extractedAge = ageMatch ? Number(ageMatch[1] ?? ageMatch[2]) : undefined;

  const followUpMatch = /(?:follow\s*up|review)\s*(?:after|in)?\s*([^.\n]+)/i.exec(transcript);
  const followUp = followUpMatch ? followUpMatch[0].trim() : "";

  const precautionMatch = /(?:precautions?\s*:|avoid\s+)([^.\n]+)/i.exec(transcript);
  const precautions = precautionMatch
    ? precautionMatch[0]
        .replace(/^precautions?:\s*/i, "")
        .split(/,|and/i)
        .map((p) => capitalize(p.trim()))
        .filter(Boolean)
    : [];

  const symptoms =
    /(?:symptoms?|complains?\s+of|experiencing|presenting\s+with)\s*:?\s*([^.\n]+)/i
      .exec(transcript)?.[1]
      ?.replace(/\s+for\s+(?:the\s+past\s+)?\d+\s*(?:day|days|week|weeks|month|months).*$/i, "")
      .trim() ?? "";

  const symptomDuration =
    /(?:for\s+(?:the\s+past\s+)?|since\s+)(\d+\s*(?:day|days|week|weeks|month|months))/i
      .exec(transcript)?.[1]
      ?.trim() ?? "";

  const medicalHistory =
    /(?:history\s+of|known\s+case\s+of)\s*:?\s*([^.\n]+)/i
      .exec(transcript)?.[1]
      ?.trim() ?? "";

  const allergyMatch = /(?:allerg(?:y|ies|ic)\s*(?:to)?)\s*:?\s*([^.\n]+)/i
    .exec(transcript)?.[1]
    ?.trim();
  const allergies = allergyMatch
    ? allergyMatch
        .split(/,|and/i)
        .map((a) => a.trim())
        .filter(Boolean)
    : [];

  const diagnosis =
    /(?:diagnosis|diagnosed\s+with|impression)\s*:?\s*([^.\n]+)/i
      .exec(transcript)?.[1]
      ?.trim() ?? "";

  const draft = PrescriptionContentSchema.parse({
    patient: {
      displayName: nameMatch ? nameMatch[1].trim() : "Demo patient",
      ...(extractedAge !== undefined && extractedAge <= 130 ? { age: extractedAge } : {}),
      preferredLanguage: "en",
    },
    symptoms,
    symptomDuration,
    medicalHistory,
    allergies,
    diagnosis,
    medications,
    precautions,
    followUp,
  });

  return { draft, uncertainFields };
}

export async function extractPrescription(
  transcript: string,
  patient?: Partial<PrescriptionContent["patient"]>
) {
  if (getAiProviderMode() === "mock") {
    const result = mockExtract(transcript);
    result.draft.patient = {
      ...result.draft.patient,
      ...(patient?.displayName ? { displayName: patient.displayName } : {}),
      ...(patient?.age !== undefined ? { age: patient.age } : {}),
      ...(patient?.preferredLanguage ? { preferredLanguage: patient.preferredLanguage } : {}),
    };
    return result;
  }

  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is required when AI_PROVIDER_MODE=live");
  }

  const response = await client.chat.completions.create({
    model: process.env.OPENAI_LLM_MODEL ?? "gpt-4.1-mini",
    response_format: { type: "json_object" },
    temperature: 0,
    messages: [
      {
        role: "system",
        content:
          "Extract only explicit facts from clinician-patient dictation into JSON: {draft: PrescriptionContent, uncertainFields: [{path,reason,confidence?}]}. Distinguish medicines merely mentioned by the patient (e.g. prior self-medication) from medicines actually prescribed by the doctor—only include doctor-prescribed medicines. Do not diagnose, recommend, infer missing doses/frequencies/durations, or add medicines. Use empty strings for absent fields and flag each missing/ambiguous field. Keep clinicianNotes private. Use only provided patient details; preferredLanguage must be en, hi, or kn.",
      },
      { role: "user", content: JSON.stringify({ transcript, patient }) },
    ],
  });

  const raw = response.choices[0]?.message.content;
  if (!raw) throw new Error("AI extraction returned no content");
  const parsed = JSON.parse(raw) as { draft: unknown; uncertainFields: unknown };
  const draft = PrescriptionContentSchema.parse({
    ...(parsed.draft as object),
    patient: {
      displayName: "Demo patient",
      preferredLanguage: "en",
      ...patient,
      ...(parsed.draft as { patient?: object }).patient,
    },
  });
  const uncertainFields = z
    .array(UncertainFieldSchema)
    .parse(Array.isArray(parsed.uncertainFields) ? parsed.uncertainFields : []);
  return { draft, uncertainFields };
}
