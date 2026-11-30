import { NextResponse } from "next/server";
import { z } from "zod";
import { requireDoctor } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { PrescriptionContentSchema, UncertainFieldSchema } from "@/lib/schemas/prescription";

const PatchBody = z.object({ draft: PrescriptionContentSchema, uncertainFields: z.array(UncertainFieldSchema).default([]) });
const complete = (draft: z.infer<typeof PrescriptionContentSchema>) => draft.medications.length > 0 && draft.medications.every((m) => m.name.trim() && m.dose.trim() && m.frequency.trim() && m.duration.trim());

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const doctor = await requireDoctor();
  if (!doctor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } }, { status: 401 });
  const doctorId = doctor.id;
  const { id } = await context.params;
  const body = PatchBody.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid prescription draft.", details: body.error.flatten() } }, { status: 400 });
  const existing = await db.prescription.findFirst({ where: { id, doctorId } });
  if (!existing) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Prescription not found." } }, { status: 404 });
  const status = body.data.uncertainFields.length || !complete(body.data.draft) ? "needs_review" : "draft";
  const result = await db.$transaction(async (tx) => {
    const updated = await tx.prescription.update({ where: { id }, data: { currentDraftJson: body.data.draft, uncertainFields: body.data.uncertainFields, status, approvedVersionId: null } });
    await tx.auditEvent.create({ data: { actorId: doctorId, prescriptionId: id, action: "prescription.draft_updated", metadata: { status } } });
    return updated;
  });
  return NextResponse.json({ prescriptionId: result.id, status: result.status, draft: result.currentDraftJson, uncertainFields: result.uncertainFields });
}
