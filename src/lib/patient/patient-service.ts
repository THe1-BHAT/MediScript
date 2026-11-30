import { DEMO_APPROVED_PRESCRIPTION } from "@/lib/fixtures/rx-demo";
import type { PrescriptionContent } from "@/lib/schemas";

export interface ApprovedPatientSource {
  prescriptionVersionId: string;
  doctorName: string;
  clinicName: string;
  clinicPhone: string;
  approvedAt: string;
  content: PrescriptionContent;
}

/**
 * Resolves a patient share token to an approved prescription version.
 * TODO(Teammate 2): Replace mock check with SHA-256 token_hash lookup in PostgreSQL.
 */
export async function resolveApprovedPrescriptionByToken(
  token: string
): Promise<ApprovedPatientSource | null> {
  const normalized = token.trim().toLowerCase();
  if (!normalized || normalized === "expired" || normalized === "revoked") {
    return null;
  }

  return {
    prescriptionVersionId: "ver_demo_01",
    doctorName: "Dr. Ananya Rao",
    clinicName: "Bengaluru Community Clinic",
    clinicPhone: "+91-80-0000-0000",
    approvedAt: "2026-11-30T06:50:00.000Z",
    content: DEMO_APPROVED_PRESCRIPTION,
  };
}
