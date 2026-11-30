import { NextResponse } from "next/server";
import { recordTeachBackFlags } from "@/lib/ai/clarification-store";
import { transcribeAudio } from "@/lib/ai/stt";
import { evaluateTeachBack } from "@/lib/ai/teach-back";
import { resolveApprovedPrescriptionByToken } from "@/lib/patient/patient-service";
import { LanguageCodeSchema, type LanguageCode } from "@/lib/schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    if (!token) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Invalid share token." } },
        { status: 404 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let patientTranscript = "";
    let sttConfidence = 1;
    let language: LanguageCode = "en";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawLang = formData.get("language");
      const parsedLang = LanguageCodeSchema.safeParse(rawLang);
      if (parsedLang.success) language = parsedLang.data;

      const audio = formData.get("audio");
      const textFallback = formData.get("text");

      if (audio instanceof File) {
        const buffer = Buffer.from(await audio.arrayBuffer());
        const stt = await transcribeAudio({
          audioBuffer: buffer,
          filename: audio.name,
          mimeType: audio.type,
          language,
          purpose: "teach_back",
        });
        patientTranscript = stt.transcript;
        sttConfidence = stt.sttConfidence;
      } else if (typeof textFallback === "string") {
        patientTranscript = textFallback;
      }
    } else {
      const body = (await request.json()) as {
        text?: string;
        language?: string;
      };
      const parsedLang = LanguageCodeSchema.safeParse(body.language);
      if (parsedLang.success) language = parsedLang.data;
      patientTranscript = body.text || "";
    }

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

    const evaluation = await evaluateTeachBack({
      approvedPrescription: source.content,
      patientTranscript,
      sttConfidence,
      language,
    });

    recordTeachBackFlags({
      prescriptionId: "rx_demo_01",
      patientDisplayName: "Ramesh K.",
      language,
      result: evaluation,
    });

    return NextResponse.json({
      sessionId: `tb_${crypto.randomUUID().slice(0, 8)}`,
      ...evaluation,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Teach-back evaluation failed";
    return NextResponse.json(
      { error: { code: "AI_PROVIDER_ERROR", message } },
      { status: 500 }
    );
  }
}
