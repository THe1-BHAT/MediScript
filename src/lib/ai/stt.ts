import { DEMO_CONSULTATION_TRANSCRIPT } from "@/lib/fixtures/rx-demo";
import { SttResultSchema, type LanguageCode, type SttResult } from "@/lib/schemas";
import { getAiProviderMode } from "./config";

export interface TranscribeAudioInput {
  audioBuffer: Buffer;
  filename?: string;
  mimeType?: string;
  language?: LanguageCode;
  purpose?: "consultation" | "teach_back";
}

/**
 * Transcribes clinician consultation audio or patient teach-back audio.
 * Never fabricates transcripts on empty/unclear audio.
 */
export async function transcribeAudio(
  input: TranscribeAudioInput
): Promise<SttResult> {
  if (input.audioBuffer.byteLength === 0) {
    return {
      transcript: "",
      sttConfidence: 0,
      uncertainSegments: ["Audio file was empty."],
    };
  }

  if (getAiProviderMode() === "live") {
    return transcribeWithOpenAi(input);
  }

  return transcribeMock(input);
}

function transcribeMock(input: TranscribeAudioInput): SttResult {
  const name = (input.filename || "").toLowerCase();
  if (name.includes("silent") || name.includes("unclear")) {
    return {
      transcript: "",
      sttConfidence: 0.25,
      uncertainSegments: ["Audio unclear or too quiet to transcribe reliably."],
    };
  }

  if (input.purpose === "teach_back") {
    if (name.includes("mismatch") || name.includes("wrong")) {
      return {
        transcript: "I will take Paracetamol once at night for 3 days.",
        sttConfidence: 0.91,
        uncertainSegments: [],
      };
    }
    return {
      transcript:
        "I will take Paracetamol one tablet twice daily after food for 3 days, and Cetirizine once at night for 5 days.",
      sttConfidence: 0.95,
      uncertainSegments: [],
    };
  }

  return {
    transcript: DEMO_CONSULTATION_TRANSCRIPT,
    sttConfidence: 0.94,
    uncertainSegments: [],
  };
}

async function transcribeWithOpenAi(
  input: TranscribeAudioInput
): Promise<SttResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured for live STT.");
  }

  const form = new FormData();
  const blob = new Blob([new Uint8Array(input.audioBuffer)], {
    type: input.mimeType || "audio/webm",
  });
  form.append("file", blob, input.filename || "audio.webm");
  form.append("model", process.env.OPENAI_STT_MODEL || "whisper-1");
  if (input.language) {
    form.append("language", input.language);
  }

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Whisper STT error (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as { text?: string };
  const transcript = (data.text || "").trim();
  return SttResultSchema.parse({
    transcript,
    sttConfidence: transcript.length > 0 ? 0.9 : 0.2,
    uncertainSegments: transcript.length > 0 ? [] : ["No speech detected."],
  });
}
