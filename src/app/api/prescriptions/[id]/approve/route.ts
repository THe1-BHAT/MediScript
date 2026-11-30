import { NextResponse } from "next/server";
import { requireDoctor } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { PrescriptionContentSchema, UncertainFieldSchema } from "@/lib/schemas/prescription";
import { z } from "zod";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const doctor = await requireDoctor();
  if (!doctor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } }, { status: 401 });
  const doctorId = doctor.id;
  const { id } = await context.params;
  const result = await db.$transaction(async (tx) => {
    const prescription = await tx.prescription.findFirst({ where: { id, doctorId } });
    if (!prescription) return { error: "NOT_FOUND" as const };
    if (prescription.approvedVersionId) return { error: "ALREADY_APPROVED" as const };
    const parsed = PrescriptionContentSchema.safeParse(prescription.currentDraftJson);
    if (!parsed.success || !parsed.data.medications.length || parsed.data.medications.some((m) => !m.name.trim() || !m.dose.trim() || !m.frequency.trim() || !m.duration.trim())) return { error: "REQUIRED_FIELDS" as const };
    const uncertain = z.array(UncertainFieldSchema).safeParse(prescription.uncertainFields);
    if (!uncertain.success || uncertain.data.length) return { error: "UNCERTAINTY_REMAINS" as const };
    const latest = await tx.prescriptionVersion.aggregate({ where: { prescriptionId: id }, _max: { versionNumber: true } });
    const version = await tx.prescriptionVersion.create({ data: { prescriptionId: id, versionNumber: (latest._max.versionNumber ?? 0) + 1, contentJson: parsed.data, createdById: doctorId } });
    await tx.prescription.update({ where: { id }, data: { status: "approved", approvedVersionId: version.id } });
    await tx.auditEvent.create({ data: { actorId: doctorId, prescriptionId: id, action: "prescription.approved", metadata: { versionId: version.id, versionNumber: version.versionNumber } } });
    return { version };
  });
  if ("error" in result) {
    const status = result.error === "NOT_FOUND" ? 404 : result.error === "ALREADY_APPROVED" ? 409 : 400;
    const message = result.error === "REQUIRED_FIELDS" ? "Each medication needs a name, dose, frequency, and duration." : result.error === "UNCERTAINTY_REMAINS" ? "Resolve all flagged fields before approving." : result.error === "ALREADY_APPROVED" ? "This version is already approved. Edit and save a new draft before approving another version." : "Prescription not found.";
    return NextResponse.json({ error: { code: result.error, message } }, { status });
  }
  return NextResponse.json({ prescriptionId: id, status: "approved", approvedVersionId: result.version.id, versionNumber: result.version.versionNumber, approvedAt: result.version.approvedAt.toISOString() });
}
