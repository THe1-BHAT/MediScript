import type { LanguageCode } from "@/lib/schemas";
import { getAiProviderMode } from "./config";

export interface TtsResult {
  audioBuffer: Buffer;
  mimeType: string;
  provider: "sarvam" | "openai" | "mock";
}

const SARVAM_LANGUAGE_MAP: Record<LanguageCode, string> = {
  en: "en-IN",
  hi: "hi-IN",
  kn: "kn-IN",
};

/**
 * Generates natural spoken audio for patient instructions in EN, HI, or KN.
 * Priority in live mode: Sarvam AI (if SARVAM_API_KEY is set, best for Indian languages) -> OpenAI TTS.
 * In mock mode, returns a short WAV chime and signals `provider: "mock"`.
 */
export async function synthesizeSpeech(params: {
  text: string;
  language: LanguageCode;
}): Promise<TtsResult> {
  const cleaned = params.text.trim();
  if (!cleaned) {
    throw new Error("Cannot synthesize speech for empty text.");
  }

  if (process.env.SARVAM_API_KEY) {
    return synthesizeWithSarvam(cleaned, params.language);
  }

  if (getAiProviderMode() === "live") {
    return synthesizeWithOpenAi(cleaned);
  }

  return {
    audioBuffer: createMockWavBuffer(0.6),
    mimeType: "audio/wav",
    provider: "mock",
  };
}

async function synthesizeWithSarvam(
  text: string,
  language: LanguageCode
): Promise<TtsResult> {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    throw new Error("SARVAM_API_KEY is not configured.");
  }

  const response = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": apiKey,
    },
    body: JSON.stringify({
      inputs: [text.slice(0, 500)],
      target_language_code: SARVAM_LANGUAGE_MAP[language],
      speaker: process.env.SARVAM_TTS_SPEAKER || "anushka",
      model: "bulbul:v2",
      pace: 0.95,
      enable_preprocessing: true,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Sarvam TTS error (${response.status}): ${err}`);
  }

  const data = (await response.json()) as { audios?: string[] };
  const base64Audio = data.audios?.[0];
  if (!base64Audio) {
    throw new Error("Empty audio returned from Sarvam TTS.");
  }

  return {
    audioBuffer: Buffer.from(base64Audio, "base64"),
    mimeType: "audio/wav",
    provider: "sarvam",
  };
}

async function synthesizeWithOpenAi(text: string): Promise<TtsResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured for live TTS.");
  }

  const model = process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts";
  const body: Record<string, unknown> = {
    model,
    voice: process.env.OPENAI_TTS_VOICE || "nova",
    input: text,
    response_format: "mp3",
  };
  if (model === "gpt-4o-mini-tts") {
    body.instructions =
      "Speak in a warm, calm, clear, and reassuring clinical tone at a gentle pace for an elderly patient.";
  }

  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI TTS error (${response.status}): ${err}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return {
    audioBuffer: Buffer.from(arrayBuffer),
    mimeType: "audio/mpeg",
    provider: "openai",
  };
}

/** Generates a valid 16-bit PCM mono WAV buffer with a gentle soft chime. */
function createMockWavBuffer(durationSeconds: number): Buffer {
  const sampleRate = 8000;
  const numSamples = Math.floor(sampleRate * durationSeconds);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const envelope = Math.max(0, 1 - t / durationSeconds);
    const sample = Math.sin(2 * Math.PI * 528 * t) * 0.15 * envelope;
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  return buffer;
}
