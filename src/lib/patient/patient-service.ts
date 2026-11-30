import { db } from "@/lib/db";
import { DEMO_APPROVED_PRESCRIPTION } from "@/lib/fixtures/rx-demo";
import type { PrescriptionContent } from "@/lib/schemas";
import { resolveApprovedShare } from "@/lib/share-token";

export interface ApprovedPatientSource {
  prescriptionVersionId: string;
  doctorName: string;
  clinicName: string;
  clinicPhone: string;
  clinicAddress?: string;
  medicalRegNumber?: string;
  specialization?: string;
  digitalSignature?: string;
  approvedAt: string;
  content: PrescriptionContent;
}

/**
 * Resolves a patient share token to an approved prescription version.
 * Uses SHA-256 tokenHash lookup in PostgreSQL, while preserving `demo-token` for offline demos/tests.
 */
export async function resolveApprovedPrescriptionByToken(
  token: string
): Promise<ApprovedPatientSource | null> {
  const trimmed = token.trim();
  const normalized = trimmed.toLowerCase();
  if (!normalized || normalized === "expired" || normalized === "revoked") {
    return null;
  }

  if (normalized === "demo-token") {
    return {
      prescriptionVersionId: "ver_demo_01",
      doctorName: "Dr. Ananya Rao",
      clinicName: "Bengaluru Community Clinic",
      clinicPhone: "+91-80-0000-0000",
      clinicAddress: "12 MG Road, Indiranagar, Bengaluru",
      medicalRegNumber: "KMC-2026-48120",
      specialization: "General Physician",
      digitalSignature: "Dr. Ananya Rao, MBBS",
      approvedAt: "2026-11-30T06:50:00.000Z",
      content: DEMO_APPROVED_PRESCRIPTION,
    };
  }

  const share = await resolveApprovedShare(trimmed);
  if (!share) {
    return null;
  }

  const version = await db.prescriptionVersion.findUnique({
    where: { id: share.prescriptionVersionId },
    include: {
      createdBy: {
        select: {
          name: true,
          clinicName: true,
          clinicPhone: true,
          clinicAddress: true,
          medicalRegNumber: true,
          specialization: true,
          digitalSignature: true,
        },
      },
    },
  });

  if (!version) {
    return null;
  }

  return {
    prescriptionVersionId: share.prescriptionVersionId,
    doctorName: version.createdBy.name,
    clinicName: version.createdBy.clinicName,
    clinicPhone: version.createdBy.clinicPhone ?? "",
    clinicAddress: version.createdBy.clinicAddress ?? undefined,
    medicalRegNumber: version.createdBy.medicalRegNumber ?? undefined,
    specialization: version.createdBy.specialization ?? undefined,
    digitalSignature: version.createdBy.digitalSignature ?? version.createdBy.name,
    approvedAt: version.approvedAt.toISOString(),
    content: {
      patientId: share.content.patientId,
      symptoms: share.content.symptoms,
      symptomDuration: share.content.symptomDuration,
      medicalHistory: share.content.medicalHistory,
      allergies: share.content.allergies,
      diagnosis: share.content.diagnosis,
      medications: share.content.medications.map((m) => ({
        name: m.name,
        strength: m.strength,
        route: m.route,
        dose: m.dose,
        frequency: m.frequency,
        timing: m.timing,
        duration: m.duration,
        instructions: m.instructions,
      })),
      precautions: share.content.precautions,
      followUp: share.content.followUp,
    },
  };
}
