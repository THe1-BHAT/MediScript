import { NextResponse } from "next/server";
import { simplifyAndTranslate } from "@/lib/ai/translator";
import { requireDoctor } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { LanguageCodeSchema } from "@/lib/schemas";
import { PrescriptionContentSchema } from "@/lib/schemas/prescription";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const doctor = await requireDoctor();
  if (!doctor) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const prescription = await db.prescription.findFirst({
    where: { id, doctorId: doctor.id },
    include: {
      approvedVersion: true,
      doctor: {
        select: {
          name: true,
          clinicName: true,
          clinicPhone: true,
          clinicAddress: true,
          medicalRegNumber: true,
          specialization: true,
          qualification: true,
          digitalSignature: true,
        },
      },
      patient: {
        select: {
          displayName: true,
          age: true,
          email: true,
          phone: true,
        },
      },
    },
  });

  if (!prescription) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Prescription not found." } },
      { status: 404 }
    );
  }

  const url = new URL(request.url);
  const langParsed = LanguageCodeSchema.safeParse(url.searchParams.get("lang"));
  const language = langParsed.success ? langParsed.data : "en";

  const sourceJson =
    prescription.approvedVersion?.contentJson ?? prescription.currentDraftJson;
  const parsed = PrescriptionContentSchema.parse(sourceJson);

  const localized = await simplifyAndTranslate(
    {
      patientId: parsed.patientId,
      symptoms: parsed.symptoms,
      symptomDuration: parsed.symptomDuration,
      medicalHistory: parsed.medicalHistory,
      allergies: parsed.allergies,
      diagnosis: parsed.diagnosis,
      medications: parsed.medications.map((m) => ({
        name: m.name,
        strength: m.strength,
        route: m.route,
        dose: m.dose,
        frequency: m.frequency,
        timing: m.timing,
        duration: m.duration,
        instructions: m.instructions,
      })),
      precautions: parsed.precautions,
      followUp: parsed.followUp,
    },
    language
  );

  return NextResponse.json({
    language,
    localized,
    medicationsRaw: parsed.medications,
    symptoms: parsed.symptoms,
    symptomDuration: parsed.symptomDuration,
    diagnosis: parsed.diagnosis,
    medicalHistory: parsed.medicalHistory,
    allergies: parsed.allergies,
    patient: {
      displayName: prescription.patient?.displayName ?? parsed.patient.displayName,
      age: prescription.patient?.age ?? parsed.patient.age,
      email: prescription.patient?.email ?? "",
      phone: prescription.patient?.phone ?? "",
    },
    doctor: {
      name: prescription.doctor.name,
      clinicName: prescription.doctor.clinicName,
      clinicPhone: prescription.doctor.clinicPhone ?? "",
      clinicAddress: prescription.doctor.clinicAddress ?? "",
      medicalRegNumber: prescription.doctor.medicalRegNumber ?? "",
      specialization: prescription.doctor.specialization ?? "",
      qualification: prescription.doctor.qualification ?? "",
      digitalSignature:
        prescription.doctor.digitalSignature ?? prescription.doctor.name,
    },
    date: (
      prescription.approvedVersion?.approvedAt ?? prescription.updatedAt
    ).toISOString(),
  });
}
