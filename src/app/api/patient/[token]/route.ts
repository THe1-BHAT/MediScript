import { NextResponse } from "next/server";
import { simplifyAndTranslate } from "@/lib/ai/translator";
import { resolveApprovedPrescriptionByToken } from "@/lib/patient/patient-service";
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
          message:
            "This prescription link has expired or is no longer active. Please contact your clinic.",
        },
      },
      { status: 410 }
    );
  }

  const url = new URL(request.url);
  const langParsed = LanguageCodeSchema.safeParse(url.searchParams.get("lang"));
  const language = langParsed.success ? langParsed.data : "en";

  const localized = await simplifyAndTranslate(source.content, language);
  const patientUrl = `${url.origin}/p/${encodeURIComponent(token)}`;
  const qrDataUrl = await generatePatientQrDataUrl(patientUrl);

  return NextResponse.json({
    prescriptionVersionId: source.prescriptionVersionId,
    language,
    doctorName: source.doctorName,
    clinicName: source.clinicName,
    clinicPhone: source.clinicPhone,
    approvedAt: source.approvedAt,
    symptoms: source.content.symptoms || "",
    symptomDuration: source.content.symptomDuration || "",
    diagnosis: source.content.diagnosis || "",
    medications: localized.medications.map((med, idx) => ({
      ...med,
      timing: source.content.medications[idx]?.timing || "",
      duration: source.content.medications[idx]?.duration || "",
      audioUrl: `/api/patient/${encodeURIComponent(token)}/audio?item=med_${idx}&lang=${language}`,
    })),
    precautions: localized.precautions,
    followUp: localized.followUp,
    fullSpeechText: localized.fullSpeechText,
    fullAudioUrl: `/api/patient/${encodeURIComponent(token)}/audio?item=full&lang=${language}`,
    pdfUrl: `/api/patient/${encodeURIComponent(token)}/pdf?lang=${language}`,
    qrDataUrl,
  });
}
