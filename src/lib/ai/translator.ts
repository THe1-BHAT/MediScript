import type {
  LanguageCode,
  MedicationItem,
  PrescriptionContent,
} from "@/lib/schemas";
import { callOpenAiJson, getAiProviderMode } from "./config";

export interface LocalizedMedication {
  name: string;
  strength: string;
  plainInstruction: string;
}

export interface LocalizedPrescription {
  language: LanguageCode;
  medications: LocalizedMedication[];
  precautions: string[];
  followUp: string;
  fullSpeechText: string;
}

const TRANSLATION_SYSTEM_PROMPT = `You are a medical communication assistant.
Convert the doctor-approved prescription into plain, patient-friendly language in the requested language ("en" = English, "hi" = Hindi in Devanagari, "kn" = Kannada in Kannada script).
Rules:
1. Translate ONLY what is in the approved prescription. NEVER add diagnoses, new medicines, or alter dosages/durations.
2. Expand medical abbreviations (OD -> once a day, BD -> twice a day, TID -> three times a day, PC -> after food, AC -> before food) into simple words.
Return strict JSON:
{
  "medications": [{ "name": string, "strength": string, "plainInstruction": string }],
  "precautions": string[],
  "followUp": string
}`;

/**
 * Simplifies and translates a doctor-approved prescription into EN, HI, or KN.
 */
export async function simplifyAndTranslate(
  approved: PrescriptionContent,
  language: LanguageCode
): Promise<LocalizedPrescription> {
  if (getAiProviderMode() === "live") {
    const raw = await callOpenAiJson<{
      medications: LocalizedMedication[];
      precautions: string[];
      followUp: string;
    }>({
      systemPrompt: TRANSLATION_SYSTEM_PROMPT,
      userPrompt: JSON.stringify({ language, approvedPrescription: approved }),
    });

    return {
      language,
      medications: raw.medications,
      precautions: raw.precautions,
      followUp: raw.followUp,
      fullSpeechText: buildFullSpeechText(
        raw.medications,
        raw.precautions,
        raw.followUp
      ),
    };
  }

  return simplifyMock(approved, language);
}

function simplifyMock(
  approved: PrescriptionContent,
  language: LanguageCode
): LocalizedPrescription {
  const medications = approved.medications.map((med) => ({
    name: med.name,
    strength: med.strength,
    plainInstruction: formatPlainInstruction(med, language),
  }));

  const precautions = approved.precautions.map((p) =>
    translatePrecautionMock(p, language)
  );
  const followUp = translateFollowUpMock(approved.followUp, language);

  return {
    language,
    medications,
    precautions,
    followUp,
    fullSpeechText: buildFullSpeechText(medications, precautions, followUp),
  };
}

function formatPlainInstruction(
  med: MedicationItem,
  language: LanguageCode
): string {
  const dose = expandAbbreviation(med.dose);
  const freq = expandAbbreviation(med.frequency);
  const timing = expandAbbreviation(med.timing);
  const duration = med.duration;

  if (language === "hi") {
    const freqHi = freq
      .replace("twice daily", "दिन में दो बार")
      .replace("once daily", "दिन में एक बार")
      .replace("three times daily", "दिन में तीन बार");
    const timingHi = timing
      .replace("after food", "खाना खाने के बाद")
      .replace("before food", "खाना खाने से पहले")
      .replace("at night", "रात को");
    const durHi = duration.replace(/days?/i, "दिन").replace(/weeks?/i, "सप्ताह");
    const doseHi = dose.replace(/tablets?/i, "गोली").replace(/capsules?/i, "कैप्सूल");
    return `${med.name} ${med.strength}: ${timingHi} ${freqHi} ${doseHi}${durHi ? ` ${durHi} तक` : ""} लें।`.replace(
      /\s+/g,
      " "
    );
  }

  if (language === "kn") {
    const freqKn = freq
      .replace("twice daily", "ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ")
      .replace("once daily", "ದಿನಕ್ಕೆ ಒಂದು ಬಾರಿ")
      .replace("three times daily", "ದಿನಕ್ಕೆ ಮೂರು ಬಾರಿ");
    const timingKn = timing
      .replace("after food", "ಊಟದ ನಂತರ")
      .replace("before food", "ಊಟಕ್ಕೆ ಮೊದಲು")
      .replace("at night", "ರಾತ್ರಿ");
    const durKn = duration.replace(/days?/i, "ದಿನಗಳವರೆಗೆ").replace(/weeks?/i, "ವಾರಗಳವರೆಗೆ");
    const doseKn = dose.replace(/tablets?/i, "ಮಾತ್ರೆ").replace(/capsules?/i, "ಕ್ಯಾಪ್ಸುಲ್");
    return `${med.name} ${med.strength}: ${timingKn} ${freqKn} ${doseKn} ${durKn} ತೆಗೆದುಕೊಳ್ಳಿ.`.replace(
      /\s+/g,
      " "
    );
  }

  const parts = [
    `Take ${dose || "as directed"}`,
    freq,
    timing,
    duration ? `for ${duration}` : "",
  ].filter(Boolean);
  return `${parts.join(" ")}.${med.instructions ? ` (${med.instructions})` : ""}`;
}

function expandAbbreviation(value: string): string {
  return value
    .replace(/\bOD\b/gi, "once daily")
    .replace(/\bBD\b/gi, "twice daily")
    .replace(/\bTID\b/gi, "three times daily")
    .replace(/\bPC\b/gi, "after food")
    .replace(/\bAC\b/gi, "before food")
    .trim();
}

function translatePrecautionMock(text: string, lang: LanguageCode): string {
  const lower = text.toLowerCase();
  if (lang === "hi") {
    if (lower.includes("alcohol")) return "शराब का सेवन न करें";
    if (lower.includes("driving")) return "दवा लेने के बाद वाहन न चलाएं";
    if (lower.includes("exceed")) return "निर्धारित मात्रा से अधिक न लें";
  }
  if (lang === "kn") {
    if (lower.includes("alcohol")) return "ಮದ್ಯಪಾನವನ್ನು ತಪ್ಪಿಸಿ";
    if (lower.includes("driving")) return "ಔಷಧಿ ತೆಗೆದುಕೊಂಡ ನಂತರ ವಾಹನ ಚಲಾಯಿಸಬೇಡಿ";
    if (lower.includes("exceed")) return "ನಿಗದಿತ ಪ್ರಮಾಣಕ್ಕಿಂತ ಹೆಚ್ಚು ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ";
  }
  return text;
}

function translateFollowUpMock(followUp: string, lang: LanguageCode): string {
  if (!followUp) return "";
  const days = followUp.match(/(\d+)\s*day/i)?.[1];
  if (lang === "hi" && days) {
    return `${days} दिनों के बाद डॉक्टर से दोबारा मिलें`;
  }
  if (lang === "kn" && days) {
    return `${days} ದಿನಗಳ ನಂತರ ಮತ್ತೆ ಭೇಟಿ ನೀಡಿ`;
  }
  return followUp;
}

function buildFullSpeechText(
  meds: LocalizedMedication[],
  precautions: string[],
  followUp: string
): string {
  const lines = [
    ...meds.map((m) => `${m.name} ${m.strength}. ${m.plainInstruction}`),
    ...precautions,
    followUp,
  ].filter(Boolean);
  return lines.join(" ");
}
