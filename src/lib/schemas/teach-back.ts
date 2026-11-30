import { z } from "zod";
import { LanguageSchema } from "./prescription";

export const TeachBackStatusSchema = z.enum(["understood", "needs_clarification", "unable_to_assess"]);
export const TeachBackResultSchema = z.object({
  sessionId: z.string(), status: TeachBackStatusSchema, language: LanguageSchema,
  transcript: z.string(),
  items: z.array(z.object({ field: z.enum(["dose", "frequency", "timing", "duration", "precautions", "followUp"]), approvedInstruction: z.string(), patientInterpretation: z.string(), confidence: z.number().min(0).max(1) })),
  requiresClinicianReview: z.boolean(), patientMessage: z.string(),
});
export type TeachBackResult = z.infer<typeof TeachBackResultSchema>;
