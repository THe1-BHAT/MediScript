import OpenAI from "openai";
import { z } from "zod";
import { PrescriptionContentSchema, UncertainFieldSchema, type PrescriptionContent, type UncertainField } from "@/lib/schemas/prescription";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || "mock-mode-no-key" });

function mockExtract(transcript: string): { draft: PrescriptionContent; uncertainFields: UncertainField[] } {
  const text = transcript.toLowerCase();
  // Only use the deterministic sample when its explicit values are present. For other
  // dictation, return an empty editable medication card and make uncertainty visible.
  const medicineMentions = transcript.match(/\b[a-z][a-z-]*\s+\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|units?)\b/gi) ?? [];
  const sampleMatch = text.includes("paracetamol") && /500\s*mg/.test(text) && /\btwice daily\b/.test(text) && /\bfor\s+3 days\b/.test(text) && /\b(?:1|one)\s+tablet\b/.test(text) && medicineMentions.length === 1;
  const medications = sampleMatch ? [{ name: "Paracetamol", strength: "500 mg", route: "", dose: "1 tablet", frequency: "twice daily", timing: "after food", duration: "3 days", instructions: "" }] : [{ name: "", strength: "", route: "", dose: "", frequency: "", timing: "", duration: "", instructions: "" }];
  const uncertainFields: UncertainField[] = sampleMatch
    ? [{ path: "medications[0].route", reason: "Route was not explicitly dictated; confirm it with the clinician before approval." }]
    : [{ path: "medications[0]", reason: "Mock extraction does not infer medication details. Review every medication and field from the transcript." }];
  const followUp = /follow\s*up[^.\n]*/i.exec(transcript)?.[0] ?? "";
  const precautionText = /(?:precautions?:|avoid\s+)[^.\n]*/i.exec(transcript)?.[0] ?? "";
  const symptomKeywords = ["headache", "fever", "cough", "cold", "body ache", "sore throat", "nausea", "vomiting", "pain"].filter((s) => text.includes(s));
  const symptomDuration = /(?:for\s+(?:the\s+past\s+)?\d+\s*(?:day|days|week|weeks))/i.exec(transcript)?.[0] ?? "";
  const diagnosis = /(?:diagnosis|diagnosed\s+with)\s*:\s*([^.\n]+)/i.exec(transcript)?.[1]?.trim() ?? "";
  const medicalHistory = /(?:history|past\s+history)\s*:\s*([^.\n]+)/i.exec(transcript)?.[1]?.trim() ?? "";
  const draft = PrescriptionContentSchema.parse({ patient: { displayName: "Demo patient", preferredLanguage: "en" }, symptoms: symptomKeywords.map((s) => s[0].toUpperCase() + s.slice(1)), symptomDuration, medicalHistory, diagnosis, medications, precautions: precautionText ? [precautionText.replace(/^precautions?:\s*/i, "")] : [], followUp });
  return { draft, uncertainFields };
}

export async function extractPrescription(transcript: string, patient?: Partial<PrescriptionContent["patient"]>) {
  if ((process.env.AI_PROVIDER_MODE ?? "mock") === "mock") {
    const result = mockExtract(transcript);
    result.draft.patient = { ...result.draft.patient, ...patient };
    return result;
  }
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is required when AI_PROVIDER_MODE=live");
  const response = await client.chat.completions.create({
    model: process.env.OPENAI_LLM_MODEL ?? "gpt-4.1-mini",
    response_format: { type: "json_object" }, temperature: 0,
    messages: [
      { role: "system", content: "Extract only explicit facts from clinician-patient consultation into JSON: {draft: PrescriptionContent, uncertainFields: [{path,reason,confidence?}]}. Extract symptoms, symptomDuration, medicalHistory, and doctor-stated diagnosis if discussed. Distinguish between medicines merely mentioned in conversation vs. medicines actually prescribed by the doctor. Never independently diagnose or recommend medicines, and never infer missing doses/frequencies/durations. Use empty strings for absent fields and flag each missing/ambiguous field. Keep clinicianNotes private." },
      { role: "user", content: JSON.stringify({ transcript, patient }) },
    ],
  });
  const raw = response.choices[0]?.message.content;
  if (!raw) throw new Error("AI extraction returned no content");
  const parsed = JSON.parse(raw) as { draft: unknown; uncertainFields: unknown };
  const draft = PrescriptionContentSchema.parse({ ...parsed.draft as object, patient: { displayName: "Demo patient", preferredLanguage: "en", ...patient, ...(parsed.draft as { patient?: object }).patient } });
  const uncertainFields = z.array(UncertainFieldSchema).parse(Array.isArray(parsed.uncertainFields) ? parsed.uncertainFields : []);
  return { draft, uncertainFields };
}
