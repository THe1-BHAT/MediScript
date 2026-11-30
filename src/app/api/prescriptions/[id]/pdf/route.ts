import { NextResponse } from "next/server";
import { simplifyAndTranslate } from "@/lib/ai/translator";
import { requireDoctor } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { generatePrescriptionPdf } from "@/lib/pdf/prescription-pdf";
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

  const url = new URL(request.url);
  const langParsed = LanguageCodeSchema.safeParse(url.searchParams.get("lang"));
  const language = langParsed.success ? langParsed.data : "en";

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
        },
      },
    },
  });

  if (!prescription || !prescription.approvedVersion) {
    return NextResponse.json(
      {
        error: {
          code: "NOT_APPROVED",
          message: "Approve the prescription before downloading the clinic PDF.",
        },
      },
      { status: 404 }
    );
  }

  const parsed = PrescriptionContentSchema.parse(
    prescription.approvedVersion.contentJson
  );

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

  const pdfBuffer = await generatePrescriptionPdf({
    doctorName: prescription.doctor.name,
    clinicName: prescription.doctor.clinicName,
    clinicPhone: prescription.doctor.clinicPhone ?? "",
    clinicAddress: prescription.doctor.clinicAddress ?? undefined,
    medicalRegNumber: prescription.doctor.medicalRegNumber ?? undefined,
    specialization: [
      prescription.doctor.qualification,
      prescription.doctor.specialization,
    ]
      .filter(Boolean)
      .join(" · ") || undefined,
    digitalSignature:
      prescription.doctor.digitalSignature ?? prescription.doctor.name,
    patientName:
      prescription.patient?.displayName ?? parsed.patient.displayName,
    patientAge: prescription.patient?.age ?? parsed.patient.age,
    symptoms: parsed.symptoms,
    symptomDuration: parsed.symptomDuration,
    medicalHistory: parsed.medicalHistory,
    allergies: parsed.allergies,
    diagnosis: parsed.diagnosis,
    approvedAt: prescription.approvedVersion.approvedAt.toISOString(),
    localized,
  });

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="prescription-${id}.pdf"`,
    },
  });
}
