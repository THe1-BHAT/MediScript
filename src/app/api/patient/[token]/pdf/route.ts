import { NextResponse } from "next/server";
import { simplifyAndTranslate } from "@/lib/ai/translator";
import { resolveApprovedPrescriptionByToken } from "@/lib/patient/patient-service";
import { generatePrescriptionPdf } from "@/lib/pdf/prescription-pdf";
import { generatePatientQrDataUrl } from "@/lib/qr/generate-qr";
import { LanguageCodeSchema } from "@/lib/schemas";

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const source = await resolveApprovedPrescriptionByToken(token);

  if (!source) {
    return NextResponse.json(
      {
        error: {
          code: "TOKEN_EXPIRED_OR_REVOKED",
          message: "This prescription link has expired or is no longer active.",
        },
      },
      { status: 410 }
    );
  }

  const url = new URL(request.url);
  const langParsed = LanguageCodeSchema.safeParse(url.searchParams.get("lang"));
  const language = langParsed.success ? langParsed.data : "en";

  const localized = await simplifyAndTranslate(source.content, language);
  const qrDataUrl = await generatePatientQrDataUrl(
    `${url.origin}/p/${encodeURIComponent(token)}`
  );
  const pdfBuffer = await generatePrescriptionPdf({
    doctorName: source.doctorName,
    clinicName: source.clinicName,
    clinicPhone: source.clinicPhone,
    clinicAddress: source.clinicAddress,
    medicalRegNumber: source.medicalRegNumber,
    specialization: source.specialization,
    digitalSignature: source.digitalSignature,
    symptoms: source.content.symptoms,
    symptomDuration: source.content.symptomDuration,
    medicalHistory: source.content.medicalHistory,
    allergies: source.content.allergies,
    diagnosis: source.content.diagnosis,
    approvedAt: source.approvedAt,
    localized,
    qrDataUrl,
  });

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="mediscript-prescription-${language}.pdf"`,
    },
  });
}
