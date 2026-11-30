import { NextResponse } from "next/server";
import { recordTeachBackFlags } from "@/lib/ai/clarification-store";
import { transcribeAudio } from "@/lib/ai/stt";
import { evaluateTeachBack } from "@/lib/ai/teach-back";
import { db } from "@/lib/db";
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

    const evaluation = await evaluateTeachBack({
      approvedPrescription: source.content,
      patientTranscript,
      sttConfidence,
      language,
    });

    if (!source.isDemo && source.prescriptionId && source.shareLinkId) {
      const rxId = source.prescriptionId;
      const shareId = source.shareLinkId;

      const session = await db.$transaction(async (tx) => {
        const createdSession = await tx.teachBackSession.create({
          data: {
            prescriptionId: rxId,
            shareLinkId: shareId,
            status: evaluation.status,
            language,
            transcript: evaluation.transcript,
            resultJson: evaluation,
          },
        });

        if (evaluation.requiresClinicianReview) {
          const flagsToCreate =
            evaluation.items.length > 0
              ? evaluation.items.map((item) => ({
                  prescriptionId: rxId,
                  sessionId: createdSession.id,
                  field: item.field,
                  approvedValue: item.approvedInstruction,
                  patientValue: item.patientInterpretation,
                  confidence: item.confidence,
                }))
              : [
                  {
                    prescriptionId: rxId,
                    sessionId: createdSession.id,
                    field: "general",
                    approvedValue:
                      "Unable to assess patient teach-back automatically.",
                    patientValue:
                      evaluation.transcript || "(Audio unclear or silent)",
                    confidence: null,
                  },
                ];

          await tx.clarificationFlag.createMany({ data: flagsToCreate });
          await tx.prescription.update({
            where: { id: rxId },
            data: { status: "clarification_open" },
          });
        }

        await tx.auditEvent.create({
          data: {
            prescriptionId: rxId,
            action: "teach_back_submitted",
            metadata: { status: evaluation.status, language },
          },
        });

        return createdSession;
      });

      return NextResponse.json({
        sessionId: session.id,
        ...evaluation,
      });
    }

    recordTeachBackFlags({
      prescriptionId: "rx_demo_01",
      patientDisplayName: source.patientDisplayName,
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
