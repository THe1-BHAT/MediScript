import { z } from "zod";

export const LanguageSchema = z.enum(["en", "hi", "kn"]);
export const UncertainFieldSchema = z.object({
  path: z.string().min(1), reason: z.string().min(1),
  confidence: z.number().min(0).max(1).optional(),
});
export const MedicationSchema = z.object({
  name: z.string().default(""), strength: z.string().default(""),
  route: z.string().default(""), dose: z.string().default(""),
  frequency: z.string().default(""), timing: z.string().default(""),
  duration: z.string().default(""), instructions: z.string().default(""),
});
export const PrescriptionContentSchema = z.object({
  patientId: z.string().optional(),
  patient: z.object({ displayName: z.string().default("Demo patient"), age: z.number().int().min(0).max(130).optional(), preferredLanguage: LanguageSchema.default("en") }),
  symptoms: z.string().default(""),
  symptomDuration: z.string().default(""),
  medicalHistory: z.string().default(""),
  allergies: z.array(z.string()).default([]),
  diagnosis: z.string().default(""),
  medications: z.array(MedicationSchema).default([]),
  precautions: z.array(z.string()).default([]), followUp: z.string().default(""), clinicianNotes: z.string().default(""),
});
export type PrescriptionContent = z.infer<typeof PrescriptionContentSchema>;
export type UncertainField = z.infer<typeof UncertainFieldSchema>;
