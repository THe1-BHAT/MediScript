import { describe, expect, it } from "vitest";
import {
  DEMO_APPROVED_PRESCRIPTION,
  DEMO_CONSULTATION_TRANSCRIPT,
} from "@/lib/fixtures/rx-demo";
import { extractPrescription } from "../extractor";
import { transcribeAudio } from "../stt";
import { evaluateTeachBack } from "../teach-back";
import { simplifyAndTranslate } from "../translator";
import { synthesizeSpeech } from "../tts";

describe("extractPrescription (mock mode)", () => {
  it("extracts medications, precautions, and followUp from consultation transcript", async () => {
    const result = await extractPrescription(DEMO_CONSULTATION_TRANSCRIPT, "pat_1");

    expect(result.draft.patientId).toBe("pat_1");
    expect(result.draft.medications.length).toBeGreaterThanOrEqual(2);
    expect(result.draft.medications[0]).toMatchObject({
      name: "Paracetamol",
      strength: "500 mg",
      dose: "1 tablet",
      frequency: "twice daily",
      timing: "after food",
      duration: "3 days",
    });
    expect(result.draft.precautions).toContain("Avoid alcohol");
    expect(result.draft.followUp).toContain("3 days");
  });

  it("flags missing safety fields as needs_review instead of guessing", async () => {
    const result = await extractPrescription("Paracetamol 500 mg after food.");

    expect(result.status).toBe("needs_review");
    const paths = result.uncertainFields.map((u) => u.path);
    expect(paths).toContain("medications[0].dose");
    expect(paths).toContain("medications[0].frequency");
    expect(paths).toContain("medications[0].duration");
  });
});

describe("evaluateTeachBack (mock mode)", () => {
  it("returns understood when patient matches approved plan", async () => {
    const result = await evaluateTeachBack({
      approvedPrescription: DEMO_APPROVED_PRESCRIPTION,
      patientTranscript:
        "I will take Paracetamol 1 tablet twice daily after food for 3 days.",
      language: "en",
    });

    expect(result.status).toBe("understood");
    expect(result.requiresClinicianReview).toBe(false);
    expect(result.items).toHaveLength(0);
  });

  it("flags frequency mismatch as needs_clarification without AI dosage edits", async () => {
    const result = await evaluateTeachBack({
      approvedPrescription: DEMO_APPROVED_PRESCRIPTION,
      patientTranscript: "I will take Paracetamol once at night for 3 days.",
      language: "kn",
    });

    expect(result.status).toBe("needs_clarification");
    expect(result.requiresClinicianReview).toBe(true);
    expect(result.items[0].field).toBe("frequency");
    expect(result.items[0].approvedInstruction).toContain("twice daily");
  });

  it("returns unable_to_assess on low STT confidence or unclear audio", async () => {
    const result = await evaluateTeachBack({
      approvedPrescription: DEMO_APPROVED_PRESCRIPTION,
      patientTranscript: "",
      sttConfidence: 0.2,
      language: "hi",
    });

    expect(result.status).toBe("unable_to_assess");
    expect(result.requiresClinicianReview).toBe(true);
  });

  it("returns unable_to_assess on off-topic transcript", async () => {
    const result = await evaluateTeachBack({
      approvedPrescription: DEMO_APPROVED_PRESCRIPTION,
      patientTranscript: "Hello is this working",
      sttConfidence: 0.9,
      language: "en",
    });

    expect(result.status).toBe("unable_to_assess");
    expect(result.requiresClinicianReview).toBe(true);
  });
});

describe("transcribeAudio (mock mode)", () => {
  it("returns low confidence on silent/unclear audio", async () => {
    const res = await transcribeAudio({
      audioBuffer: Buffer.from("dummy"),
      filename: "silent-sample.webm",
      purpose: "teach_back",
    });

    expect(res.transcript).toBe("");
    expect(res.sttConfidence).toBeLessThan(0.5);
  });

  it("returns mismatch teach-back transcript when testing mismatch fixture", async () => {
    const res = await transcribeAudio({
      audioBuffer: Buffer.from("dummy"),
      filename: "teachback-mismatch.webm",
      purpose: "teach_back",
    });

    expect(res.transcript).toContain("once at night");
    expect(res.sttConfidence).toBeGreaterThan(0.8);
  });
});

describe("precautions, translator, and TTS (mock mode)", () => {
  it("flags precautions mismatch in teach-back", async () => {
    const result = await evaluateTeachBack({
      approvedPrescription: DEMO_APPROVED_PRESCRIPTION,
      patientTranscript:
        "I will take Paracetamol 1 tablet twice daily after food for 3 days, and I will have alcohol tonight.",
      language: "en",
    });

    expect(result.status).toBe("needs_clarification");
    expect(result.items.some((i) => i.field === "precautions")).toBe(true);
  });

  it("simplifies and translates approved prescription into EN, HI, and KN", async () => {
    const en = await simplifyAndTranslate(DEMO_APPROVED_PRESCRIPTION, "en");
    const hi = await simplifyAndTranslate(DEMO_APPROVED_PRESCRIPTION, "hi");
    const kn = await simplifyAndTranslate(DEMO_APPROVED_PRESCRIPTION, "kn");

    expect(en.medications[0].plainInstruction).toContain("twice daily");
    expect(hi.medications[0].plainInstruction).toContain("दिन में दो बार");
    expect(kn.medications[0].plainInstruction).toContain("ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ");
  });

  it("synthesizes a valid WAV buffer in mock TTS mode", async () => {
    const tts = await synthesizeSpeech({
      text: "Take 1 tablet twice daily after food.",
      language: "en",
    });

    expect(tts.mimeType).toBe("audio/wav");
    expect(tts.audioBuffer.subarray(0, 4).toString("ascii")).toBe("RIFF");
  });
});
