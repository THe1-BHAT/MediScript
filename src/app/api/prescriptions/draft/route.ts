import { NextResponse } from "next/server";
import { z } from "zod";
import { requireDoctor } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { extractPrescription } from "@/lib/ai/extract-prescription";
import { PrescriptionContentSchema, UncertainFieldSchema } from "@/lib/schemas/prescription";

const DraftRequest = z.object({
  transcript: z.string().trim().min(5).max(30_000),
  inputMode: z.enum(["wispr_flow", "audio_upload", "text"]).default("wispr_flow"),
  patient: z.object({ displayName: z.string().trim().min(1).max(120).optional(), age: z.number().int().min(0).max(130).optional(), email: z.string().trim().email().optional(), phone: z.string().trim().max(30).optional(), preferredLanguage: z.enum(["en", "hi", "kn"]).optional() }).optional(),
});
const hasRequired = (content: z.infer<typeof PrescriptionContentSchema>) => content.medications.length > 0 && content.medications.every((m) => m.name.trim() && m.dose.trim() && m.frequency.trim() && m.duration.trim());

export async function POST(request: Request) {
  const doctor = await requireDoctor();
  if (!doctor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } }, { status: 401 });
  const doctorId = doctor.id;
  const parsed = DraftRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid draft request.", details: parsed.error.flatten() } }, { status: 400 });
  let extracted: Awaited<ReturnType<typeof extractPrescription>>;
  try {
    extracted = await extractPrescription(parsed.data.transcript, {
      displayName: parsed.data.patient?.displayName,
      age: parsed.data.patient?.age,
      preferredLanguage: parsed.data.patient?.preferredLanguage,
    });
  } catch (error) {
    console.error("Draft extraction failed", error);
    const status = typeof error === "object" && error !== null && "status" in error ? Number(error.status) : undefined;
    const missingKey = error instanceof Error && error.message.includes("OPENAI_API_KEY");
    const message = missingKey
      ? "Live AI is enabled, but OPENAI_API_KEY is missing from the Render web service environment variables."
      : status === 401 || status === 403
      ? "OpenAI rejected the API key. Check OPENAI_API_KEY in the Render web service environment variables."
      : status === 429
        ? "OpenAI usage or rate limit reached. Check billing and limits for the API project connected to OPENAI_API_KEY."
        : status === 404
          ? "The configured OpenAI model is unavailable. Check OPENAI_LLM_MODEL in Render."
          : "Draft extraction failed. Check the Render runtime logs for the OpenAI error, then verify OPENAI_API_KEY and OPENAI_LLM_MODEL.";
    return NextResponse.json({ error: { code: "AI_PROVIDER_ERROR", message } }, { status: 502 });
  }
  try {
    const draft = PrescriptionContentSchema.parse(extracted.draft);
    const uncertainFields = z.array(UncertainFieldSchema).parse(extracted.uncertainFields);
    const status = uncertainFields.length || !hasRequired(draft) ? "needs_review" : "draft";
    const created = await db.$transaction(async (tx) => {
      const patient = parsed.data.patient?.displayName ? await tx.patient.create({ data: { displayName: draft.patient.displayName, age: draft.patient.age, email: parsed.data.patient.email || null, phone: parsed.data.patient.phone || null, preferredLanguage: draft.patient.preferredLanguage } }) : null;
      const consultation = await tx.consultation.create({ data: { doctorId, patientId: patient?.id, transcript: parsed.data.transcript, inputMode: parsed.data.inputMode } });
      const prescription = await tx.prescription.create({ data: { doctorId, patientId: patient?.id, consultationId: consultation.id, status, currentDraftJson: draft, uncertainFields } });
      await tx.auditEvent.create({ data: { actorId: doctorId, prescriptionId: prescription.id, action: "prescription.draft_created", metadata: { inputMode: parsed.data.inputMode } } });
      return prescription;
    });
    return NextResponse.json({ prescriptionId: created.id, consultationId: created.consultationId, status, draft, uncertainFields }, { status: 201 });
  } catch (error) {
    console.error("Draft persistence failed", error);
    return NextResponse.json({ error: { code: "DRAFT_PERSISTENCE_ERROR", message: "The draft could not be saved. Please retry." } }, { status: 500 });
  }
}
