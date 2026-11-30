import type { LanguageCode } from "@/lib/schemas";
import { getAiProviderMode } from "./config";

export interface TtsResult {
  audioBuffer: Buffer;
  mimeType: string;
}

/**
 * Generates spoken audio for patient instructions in EN, HI, or KN.
 * In mock mode, returns a valid short WAV audio buffer so audio endpoints always stream cleanly.
 */
export async function synthesizeSpeech(params: {
  text: string;
  language: LanguageCode;
}): Promise<TtsResult> {
  const cleaned = params.text.trim();
  if (!cleaned) {
    throw new Error("Cannot synthesize speech for empty text.");
  }

  if (getAiProviderMode() === "live") {
    return synthesizeWithOpenAi(cleaned);
  }

  return {
    audioBuffer: createMockWavBuffer(0.6),
    mimeType: "audio/wav",
  };
}

async function synthesizeWithOpenAi(text: string): Promise<TtsResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured for live TTS.");
  }

  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_TTS_MODEL || "tts-1",
      voice: "alloy",
      input: text,
      response_format: "mp3",
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI TTS error (${response.status}): ${err}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return {
    audioBuffer: Buffer.from(arrayBuffer),
    mimeType: "audio/mpeg",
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
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // Mono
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
