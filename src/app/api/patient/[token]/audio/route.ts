import { NextResponse } from "next/server";
import { simplifyAndTranslate } from "@/lib/ai/translator";
import { synthesizeSpeech } from "@/lib/ai/tts";
import { resolveApprovedPrescriptionByToken } from "@/lib/patient/patient-service";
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

  const { searchParams } = new URL(request.url);
  const langParsed = LanguageCodeSchema.safeParse(searchParams.get("lang"));
  const language = langParsed.success ? langParsed.data : "en";
  const item = searchParams.get("item") || "full";

  const localized = await simplifyAndTranslate(source.content, language);

  let textToSpeak = localized.fullSpeechText;
  if (item.startsWith("med_")) {
    const index = Number(item.replace("med_", ""));
    const med = localized.medications[index];
    if (!med) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Medication item not found." } },
        { status: 404 }
      );
    }
    textToSpeak = `${med.name} ${med.strength}. ${med.plainInstruction}`;
  }

  const tts = await synthesizeSpeech({ text: textToSpeak, language });
  return new NextResponse(new Uint8Array(tts.audioBuffer), {
    status: 200,
    headers: {
      "Content-Type": tts.mimeType,
      "X-TTS-Provider": tts.provider,
      "Cache-Control": "private, max-age=300",
    },
  });
}
