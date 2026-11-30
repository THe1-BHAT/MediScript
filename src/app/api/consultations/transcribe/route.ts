import { NextResponse } from "next/server";
import { transcribeAudio } from "@/lib/ai/stt";
import { LanguageCodeSchema } from "@/lib/schemas";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const audio = formData.get("audio");

    if (!(audio instanceof File)) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Missing 'audio' file in multipart/form-data.",
          },
        },
        { status: 400 }
      );
    }

    const rawLang = formData.get("language");
    const langParsed = LanguageCodeSchema.safeParse(rawLang);
    const language = langParsed.success ? langParsed.data : "en";

    const arrayBuffer = await audio.arrayBuffer();
    const sttResult = await transcribeAudio({
      audioBuffer: Buffer.from(arrayBuffer),
      filename: audio.name,
      mimeType: audio.type,
      language,
      purpose: "consultation",
    });

    return NextResponse.json({
      consultationId: `con_${crypto.randomUUID().slice(0, 8)}`,
      ...sttResult,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Transcription failed";
    return NextResponse.json(
      { error: { code: "AI_PROVIDER_ERROR", message } },
      { status: 500 }
    );
  }
}
