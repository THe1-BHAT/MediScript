import { z } from "zod";

export const LanguageCodeSchema = z.enum(["en", "hi", "kn"]);
export type LanguageCode = z.infer<typeof LanguageCodeSchema>;

export const PrescriptionStatusSchema = z.enum([
  "draft",
  "needs_review",
  "approved",
  "shared",
  "clarification_open",
  "resolved",
]);
export type PrescriptionStatus = z.infer<typeof PrescriptionStatusSchema>;

export const MedicationItemSchema = z.object({
  name: z.string().min(1, "Medicine name is required"),
  strength: z.string().default(""),
  route: z.string().default(""),
  dose: z.string().default(""),
  frequency: z.string().default(""),
  timing: z.string().default(""),
  duration: z.string().default(""),
  instructions: z.string().default(""),
});
export type MedicationItem = z.infer<typeof MedicationItemSchema>;

export const UncertainFieldSchema = z.object({
  path: z.string(),
  reason: z.string(),
});
export type UncertainField = z.infer<typeof UncertainFieldSchema>;

export const PrescriptionContentSchema = z.object({
  patientId: z.string().optional(),
  symptoms: z.string().default(""),
  symptomDuration: z.string().default(""),
  medicalHistory: z.string().default(""),
  allergies: z.array(z.string()).default([]),
  diagnosis: z.string().default(""),
  medications: z.array(MedicationItemSchema).min(1),
  precautions: z.array(z.string()).default([]),
  followUp: z.string().default(""),
});
export type PrescriptionContent = z.infer<typeof PrescriptionContentSchema>;

export const PrescriptionDraftSchema = PrescriptionContentSchema.extend({
  clinicianNotes: z.string().default(""),
});
export type PrescriptionDraft = z.infer<typeof PrescriptionDraftSchema>;

export const ExtractionResultSchema = z.object({
  status: z.enum(["draft", "needs_review"]),
  uncertainFields: z.array(UncertainFieldSchema),
  draft: PrescriptionDraftSchema,
});
export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

export const TeachBackStatusSchema = z.enum([
  "understood",
  "needs_clarification",
  "unable_to_assess",
]);
export type TeachBackStatus = z.infer<typeof TeachBackStatusSchema>;

export const ClarificationItemSchema = z.object({
  field: z.string(),
  approvedInstruction: z.string(),
  patientInterpretation: z.string(),
  confidence: z.number().min(0).max(1),
});
export type ClarificationItem = z.infer<typeof ClarificationItemSchema>;

export const TeachBackResultSchema = z.object({
  status: TeachBackStatusSchema,
  transcript: z.string(),
  items: z.array(ClarificationItemSchema),
  requiresClinicianReview: z.boolean(),
  patientMessage: z.string(),
});
export type TeachBackResult = z.infer<typeof TeachBackResultSchema>;

export const ClarificationFlagRecordSchema = z.object({
  flagId: z.string(),
  prescriptionId: z.string(),
  patientDisplayName: z.string(),
  field: z.string(),
  approvedValue: z.string(),
  patientValue: z.string(),
  confidence: z.number().min(0).max(1).nullable(),
  teachBackLanguage: LanguageCodeSchema,
  resolutionNote: z.string().nullable().default(null),
  createdAt: z.string(),
  resolvedAt: z.string().nullable().default(null),
});
export type ClarificationFlagRecord = z.infer<
  typeof ClarificationFlagRecordSchema
>;

export const SttResultSchema = z.object({
  transcript: z.string(),
  sttConfidence: z.number().min(0).max(1),
  uncertainSegments: z.array(z.string()).default([]),
});
export type SttResult = z.infer<typeof SttResultSchema>;

/** Required medication fields that must be non-empty before doctor approval. */
export const REQUIRED_SAFETY_FIELDS = [
  "name",
  "dose",
  "frequency",
  "duration",
] as const;
