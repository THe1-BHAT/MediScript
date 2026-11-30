import { DEMO_APPROVED_PRESCRIPTION } from "@/lib/fixtures/rx-demo";
import { db } from "@/lib/db";
import type { PrescriptionContent } from "@/lib/schemas";
import { resolveApprovedShare } from "@/lib/share-token";

export interface ApprovedPatientSource {
  isDemo: boolean;
  shareLinkId?: string;
  prescriptionId?: string;
  prescriptionVersionId: string;
  patientDisplayName: string;
  doctorName: string;
  clinicName: string;
  clinicPhone: string;
  approvedAt: string;
  content: PrescriptionContent;
}

/**
 * Resolves a patient share token to an approved prescription version.
 * Uses Prisma + SHA-256 token_hash lookup for real share tokens, and retains
 * `demo-token` as an offline/zero-DB demo fixture.
 */
export async function resolveApprovedPrescriptionByToken(
  token: string
): Promise<ApprovedPatientSource | null> {
  const normalized = token.trim();
  const lower = normalized.toLowerCase();
  if (!normalized || lower === "expired" || lower === "revoked") {
    return null;
  }

  if (lower === "demo-token") {
    return {
      isDemo: true,
      prescriptionVersionId: "ver_demo_01",
      patientDisplayName: "Ramesh K.",
      doctorName: "Dr. Ananya Rao",
      clinicName: "Bengaluru Community Clinic",
      clinicPhone: "+91-80-0000-0000",
      approvedAt: "2026-11-30T06:50:00.000Z",
      content: DEMO_APPROVED_PRESCRIPTION,
    };
  }

  const share = await resolveApprovedShare(normalized);
  if (!share) {
    return null;
  }

  const rx = await db.prescription.findUnique({
    where: { id: share.prescriptionId },
    select: {
      patient: { select: { displayName: true } },
      doctor: { select: { name: true, clinicName: true, clinicPhone: true } },
      approvedVersion: { select: { approvedAt: true } },
    },
  });

  return {
    isDemo: false,
    shareLinkId: share.shareLinkId,
    prescriptionId: share.prescriptionId,
    prescriptionVersionId: share.prescriptionVersionId,
    patientDisplayName: rx?.patient?.displayName ?? "Patient",
    doctorName: rx?.doctor?.name ?? "Clinician",
    clinicName: rx?.doctor?.clinicName ?? "MediScript Clinic",
    clinicPhone: rx?.doctor?.clinicPhone ?? "+91-80-0000-0000",
    approvedAt: (rx?.approvedVersion?.approvedAt ?? new Date()).toISOString(),
    content: share.content,
  };
}
