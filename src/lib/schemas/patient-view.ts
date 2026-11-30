import { z } from "zod";
import { LanguageSchema } from "./prescription";

const resourceUrl = z.string().refine((value) => value.startsWith("/") || /^https?:\/\//.test(value));
export const PatientPrescriptionViewSchema = z.object({
  prescriptionVersionId: z.string(), language: LanguageSchema, doctorName: z.string(), clinicName: z.string(), clinicPhone: z.string().optional(),
  approvedAt: z.string().datetime(),
  medications: z.array(z.object({ name: z.string(), strength: z.string(), plainInstruction: z.string(), audioUrl: resourceUrl })),
  precautions: z.array(z.string()), followUp: z.string(), fullAudioUrl: resourceUrl, pdfUrl: resourceUrl,
});
export type PatientPrescriptionView = z.infer<typeof PatientPrescriptionViewSchema>;
