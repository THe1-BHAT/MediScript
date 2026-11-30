"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import type { LanguageCode, TeachBackResult } from "@/lib/schemas";

interface PatientMedicationView {
  name: string;
  strength: string;
  plainInstruction: string;
  timing: string;
  duration: string;
  audioUrl: string;
}

interface PatientPrescriptionView {
  prescriptionVersionId: string;
  language: LanguageCode;
  doctorName: string;
  clinicName: string;
  clinicPhone: string;
  approvedAt: string;
  symptoms?: string;
  symptomDuration?: string;
  diagnosis?: string;
  medications: PatientMedicationView[];
  precautions: string[];
  followUp: string;
  fullSpeechText: string;
  fullAudioUrl: string;
  pdfUrl: string;
  qrDataUrl: string;
}

type PatientStep = "welcome" | "instructions" | "teach_back" | "result";

const STEP_LIST: Array<{ id: PatientStep; label: string }> = [
  { id: "welcome", label: "Language" },
  { id: "instructions", label: "Care Plan" },
  { id: "teach_back", label: "Check" },
  { id: "result", label: "Result" },
];

const UI_COPY: Record<
  LanguageCode,
  {
    welcomeTitle: string;
    caregiverNote: string;
    viewBtn: string;
    listenAll: string;
    stopAudio: string;
    downloadPdf: string;
    listenItem: string;
    playingItem: string;
    precautionsTitle: string;
    followUpTitle: string;
    checkBtn: string;
    teachBackTitle: string;
    teachBackPrompt: string;
    hearQuestion: string;
    startRecording: string;
    stopRecording: string;
    submitAnswer: string;
    typeFallbackLabel: string;
    backToPlan: string;
  }
> = {
  en: {
    welcomeTitle: "Your doctor shared your care plan",
    caregiverNote: "Helping a family member? Choose a language to continue.",
    viewBtn: "View My Instructions →",
    listenAll: "Listen to All Instructions",
    stopAudio: "Stop Audio",
    downloadPdf: "Download PDF",
    listenItem: "Listen",
    playingItem: "Playing...",
    precautionsTitle: "Important Precautions",
    followUpTitle: "Follow-Up & Clinic Contact",
    checkBtn: "Check My Understanding →",
    teachBackTitle: "Check My Understanding",
    teachBackPrompt:
      "In your own words, please tell me how and when you will take your medicines.",
    hearQuestion: "Hear Question",
    startRecording: "Tap to Speak",
    stopRecording: "Stop Recording",
    submitAnswer: "Submit Answer",
    typeFallbackLabel: "Type response instead (demo fallback)",
    backToPlan: "← Back to My Instructions",
  },
  hi: {
    welcomeTitle: "आपके डॉक्टर ने आपकी देखभाल योजना साझा की है",
    caregiverNote: "परिवार के सदस्य की मदद कर रहे हैं? भाषा चुनें और आगे बढ़ें।",
    viewBtn: "मेरे निर्देश देखें →",
    listenAll: "सभी निर्देश सुनें",
    stopAudio: "ऑडियो रोकें",
    downloadPdf: "PDF डाउनलोड करें",
    listenItem: "सुनें",
    playingItem: "चल रहा है...",
    precautionsTitle: "महत्वपूर्ण सावधानियाँ",
    followUpTitle: "अगली मुलाकात और क्लिनिक संपर्क",
    checkBtn: "मेरी समझ जांचें →",
    teachBackTitle: "मेरी समझ जांचें",
    teachBackPrompt:
      "अपने शब्दों में बताएं कि आप अपनी दवाइयाँ कब और कैसे लेंगे।",
    hearQuestion: "सवाल सुनें",
    startRecording: "बोलने के लिए दबाएँ",
    stopRecording: "रिकॉर्डिंग रोकें",
    submitAnswer: "जवाब भेजें",
    typeFallbackLabel: "या यहाँ लिखकर बताएं (डेमो विकल्प)",
    backToPlan: "← निर्देशों पर वापस जाएँ",
  },
  kn: {
    welcomeTitle: "ನಿಮ್ಮ ವೈದ್ಯರು ನಿಮ್ಮ ಆರೈಕೆ ಯೋಜನೆಯನ್ನು ಹಂಚಿಕೊಂಡಿದ್ದಾರೆ",
    caregiverNote: "ಕುಟುಂಬದ ಸದಸ್ಯರಿಗೆ ಸಹಾಯ ಮಾಡುತ್ತಿದ್ದೀರಾ? ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    viewBtn: "ನನ್ನ ಸೂಚನೆಗಳನ್ನು ನೋಡಿ →",
    listenAll: "ಎಲ್ಲಾ ಸೂಚನೆಗಳನ್ನು ಕೇಳಿ",
    stopAudio: "ಆಡಿಯೋ ನಿಲ್ಲಿಸಿ",
    downloadPdf: "PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ",
    listenItem: "ಕೇಳಿ",
    playingItem: "ಕೇಳಿಸುತ್ತಿದೆ...",
    precautionsTitle: "ಮುಖ್ಯ ಮುನ್ನೆಚ್ಚರಿಕೆಗಳು",
    followUpTitle: "ಮುಂದಿನ ಭೇಟಿ ಮತ್ತು ಕ್ಲಿನಿಕ್ ಸಂಪರ್ಕ",
    checkBtn: "ನನ್ನ ತಿಳುವಳಿಕೆಯನ್ನು ಪರಿಶೀಲಿಸಿ →",
    teachBackTitle: "ನನ್ನ ತಿಳುವಳಿಕೆಯನ್ನು ಪರಿಶೀಲಿಸಿ",
    teachBackPrompt:
      "ನಿಮ್ಮ ಸ್ವಂತ ಮಾತುಗಳಲ್ಲಿ, ನೀವು ಔಷಧಿಗಳನ್ನು ಹೇಗೆ ಮತ್ತು ಯಾವಾಗ ತೆಗೆದುಕೊಳ್ಳುತ್ತೀರಿ ಎಂದು ಹೇಳಿ.",
    hearQuestion: "ಪ್ರಶ್ನೆ ಕೇಳಿ",
    startRecording: "ಮಾತನಾಡಲು ಒತ್ತಿರಿ",
    stopRecording: "ರೆಕಾರ್ಡಿಂಗ್ ನಿಲ್ಲಿಸಿ",
    submitAnswer: "ಉತ್ತರ ಕಳುಹಿಸಿ",
    typeFallbackLabel: "ಅಥವಾ ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ (ಡೆಮೊ ಆಯ್ಕೆ)",
    backToPlan: "← ಸೂಚನೆಗಳಿಗೆ ಹಿಂತಿರುಗಿ",
  },
};

function getTimeBadges(med: PatientMedicationView) {
  const badges: Array<{ icon: string; text: string; tone: string }> = [];
  const combined = `${med.timing} ${med.plainInstruction}`.toLowerCase();
  if (combined.includes("morning") || combined.includes("twice")) {
    badges.push({
      icon: "🌅",
      text: "Morning",
      tone: "bg-amber-50 text-amber-800 border-amber-200",
    });
  }
  if (combined.includes("night") || combined.includes("twice")) {
    badges.push({
      icon: "🌙",
      text: "Night",
      tone: "bg-indigo-50 text-indigo-800 border-indigo-200",
    });
  }
  if (med.timing) {
    badges.push({
      icon: "🍽️",
      text: med.timing,
      tone: "bg-[#F0FDFA] text-[#0F766E] border-[#0F766E]/20",
    });
  }
  if (med.duration) {
    badges.push({
      icon: "📅",
      text: med.duration,
      tone: "bg-slate-100 text-slate-700 border-slate-200",
    });
  }
  return badges;
}

export default function PatientPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [step, setStep] = useState<PatientStep>("welcome");
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [data, setData] = useState<PatientPrescriptionView | null>(null);
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showQr, setShowQr] = useState(false);

  // Audio playback state
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Teach-back state
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [typedText, setTypedText] = useState("");
  const [showDemoPresets, setShowDemoPresets] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [teachBackResult, setTeachBackResult] =
    useState<TeachBackResult | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const fetchPrescription = useCallback(
    async (lang: LanguageCode) => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/patient/${encodeURIComponent(token)}?lang=${lang}`
        );
        if (res.status === 404 || res.status === 410) {
          setExpired(true);
          setData(null);
          return;
        }
        if (!res.ok) throw new Error("Failed to load prescription.");
        const json = (await res.json()) as PatientPrescriptionView;
        setData(json);
        setExpired(false);
      } catch {
        setExpired(true);
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    void fetchPrescription(language);
  }, [language, fetchPrescription]);

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [recording]);

  function stopAudio() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingId(null);
  }

  function pickBestBrowserVoice(langTag: string): SpeechSynthesisVoice | null {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return null;
    }
    const voices = window.speechSynthesis.getVoices();
    const langPrefix = langTag.split("-")[0].toLowerCase();
    const matching = voices.filter((v) =>
      v.lang.toLowerCase().startsWith(langPrefix)
    );
    const pool = matching.length > 0 ? matching : voices;

    // Prefer neural/natural/Google/Enhanced voices over basic robotic system voices
    const preferred = pool.find((v) =>
      /natural|neural|google|enhanced|premium|samantha|rishi|veena|lekha/i.test(
        v.name
      )
    );
    return preferred ?? pool[0] ?? null;
  }

  async function speakText(
    id: string,
    text: string,
    fallbackAudioUrl?: string
  ) {
    if (playingId === id) {
      stopAudio();
      return;
    }
    stopAudio();
    setPlayingId(id);

    // 1. Try natural server TTS first (Sarvam / OpenAI) when configured
    if (fallbackAudioUrl && audioRef.current) {
      try {
        const res = await fetch(fallbackAudioUrl);
        const provider = res.headers.get("X-TTS-Provider");
        if (res.ok && provider && provider !== "mock") {
          const blob = await res.blob();
          const objectUrl = URL.createObjectURL(blob);
          audioRef.current.src = objectUrl;
          audioRef.current.onended = () => {
            URL.revokeObjectURL(objectUrl);
            setPlayingId(null);
          };
          audioRef.current.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            setPlayingId(null);
          };
          await audioRef.current.play();
          return;
        }
      } catch {
        // Fall through to browser speechSynthesis
      }
    }

    // 2. Fallback to browser speechSynthesis with best available natural voice
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const targetLang =
        language === "hi" ? "hi-IN" : language === "kn" ? "kn-IN" : "en-IN";
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLang;
      const bestVoice = pickBestBrowserVoice(targetLang);
      if (bestVoice) utterance.voice = bestVoice;
      utterance.rate = 0.95;
      utterance.pitch = 1.0;
      utterance.onend = () => setPlayingId(null);
      utterance.onerror = () => setPlayingId(null);
      window.speechSynthesis.speak(utterance);
      return;
    }

    setPlayingId(null);
  }

  async function startVoiceRecording() {
    setMicError(null);
    setAudioBlob(null);
    setAudioPreviewUrl(null);
    setRecordingSeconds(0);
    chunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setAudioBlob(blob);
        setAudioPreviewUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.start();
      setRecording(true);
    } catch {
      setMicError(
        "Microphone access unavailable. You can type or use a demo preset below."
      );
    }
  }

  function stopVoiceRecording() {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  }

  async function submitTeachBack() {
    setSubmitting(true);
    try {
      let res: Response;
      if (audioBlob) {
        const form = new FormData();
        form.append("audio", audioBlob, "patient-teachback.webm");
        form.append("language", language);
        res = await fetch(
          `/api/patient/${encodeURIComponent(token)}/teach-back`,
          { method: "POST", body: form }
        );
      } else {
        res = await fetch(
          `/api/patient/${encodeURIComponent(token)}/teach-back`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: typedText, language }),
          }
        );
      }
      const result = (await res.json()) as TeachBackResult;
      setTeachBackResult(result);
      setStep("result");
    } finally {
      setSubmitting(false);
    }
  }

  const copy = UI_COPY[language];
  const currentStepIndex = STEP_LIST.findIndex((s) => s.id === step);

  if (loading && !data && !expired) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center bg-[#F0FDFA] px-6 text-lg font-medium text-[#1E3A5F]">
        Loading your care plan...
      </main>
    );
  }

  if (expired || !data) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center bg-[#F0FDFA] px-5 py-12 text-[#1E3A5F]">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs">
          <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase text-slate-600">
            Link Inactive
          </span>
          <h1 className="mt-3 text-2xl font-bold">Link Inactive or Expired</h1>
          <p className="mt-3 text-lg leading-relaxed text-slate-700">
            This prescription link has expired or is no longer active. Please
            contact your clinic for a new link.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#0F766E] px-5 py-3 text-base font-bold text-white"
          >
            ← Back to Home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0FDFA] text-[#1E3A5F]">
      <audio ref={audioRef} className="hidden" />

      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div>
            <Link
              href="/"
              className="text-sm font-bold text-[#0F766E] hover:underline"
            >
              MediScript AI
            </Link>
            <p className="text-xs text-slate-600 sm:text-sm">
              {data.clinicName} · {data.doctorName}
            </p>
          </div>
          <div className="flex gap-1.5" role="group" aria-label="Language">
            {(
              [
                { code: "en", label: "EN" },
                { code: "hi", label: "हिन्दी" },
                { code: "kn", label: "ಕನ್ನಡ" },
              ] as const
            ).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  stopAudio();
                  setLanguage(item.code);
                }}
                className={`min-h-[44px] min-w-[44px] rounded-lg px-3 text-sm font-bold transition sm:text-base ${
                  language === item.code
                    ? "bg-[#0F766E] text-white shadow-xs"
                    : "border border-slate-200 bg-white text-[#1E3A5F] hover:bg-slate-50"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4-Step Progress Bar */}
        <div className="mx-auto max-w-xl px-4 pb-3 sm:px-5">
          <div className="grid grid-cols-4 gap-1.5">
            {STEP_LIST.map((s, idx) => {
              const active = idx <= currentStepIndex;
              return (
                <div key={s.id} className="flex flex-col gap-1">
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      active ? "bg-[#0F766E]" : "bg-slate-200"
                    }`}
                  />
                  <span
                    className={`text-center text-[11px] font-semibold ${
                      idx === currentStepIndex
                        ? "text-[#0F766E]"
                        : "text-slate-500"
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 py-6 text-lg leading-relaxed sm:px-5 sm:py-8">
        {/* P1: Welcome & Language Selection */}
        {step === "welcome" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <span className="inline-block rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#15803D]">
              ✓ Doctor-Approved Plan
            </span>
            <h1 className="mt-3 text-2xl font-bold text-[#1E3A5F]">
              {copy.welcomeTitle}
            </h1>
            <p className="mt-1.5 text-base text-slate-600">
              {data.doctorName} ·{" "}
              {new Date(data.approvedAt).toLocaleDateString("en-IN")}
            </p>
            <p className="mt-4 text-lg text-slate-700">{copy.caregiverNote}</p>

            <div className="mt-6 grid gap-3">
              {(
                [
                  { code: "en", label: "English", sub: "Clear plain English" },
                  {
                    code: "hi",
                    label: "हिन्दी (Hindi)",
                    sub: "सरल हिंदी निर्देश",
                  },
                  {
                    code: "kn",
                    label: "ಕನ್ನಡ (Kannada)",
                    sub: "ಸರಳ ಕನ್ನಡ ಸೂಚನೆಗಳು",
                  },
                ] as const
              ).map((langOption) => (
                <button
                  key={langOption.code}
                  type="button"
                  onClick={() => setLanguage(langOption.code)}
                  className={`flex min-h-[64px] w-full items-center justify-between rounded-xl border px-5 py-3 text-left transition ${
                    language === langOption.code
                      ? "border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] ring-2 ring-[#0F766E]"
                      : "border-slate-200 bg-white text-[#1E3A5F] hover:bg-slate-50"
                  }`}
                >
                  <div>
                    <div className="text-xl font-bold">{langOption.label}</div>
                    <div className="text-sm text-slate-500">
                      {langOption.sub}
                    </div>
                  </div>
                  {language === langOption.code && (
                    <span className="text-xl font-bold">✓</span>
                  )}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setStep("instructions")}
              className="mt-6 min-h-[56px] w-full rounded-xl bg-[#0F766E] px-6 py-3 text-xl font-bold text-white shadow-xs transition hover:bg-[#0d655e]"
            >
              {copy.viewBtn}
            </button>
          </section>
        )}

        {/* P2: Today's Instructions */}
        {step === "instructions" && (
          <section className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <button
                type="button"
                onClick={() =>
                  speakText("full", data.fullSpeechText, data.fullAudioUrl)
                }
                className={`min-h-[52px] w-full rounded-xl px-4 py-3 text-lg font-bold text-white shadow-xs transition sm:flex-1 ${
                  playingId === "full"
                    ? "bg-[#1E3A5F]"
                    : "bg-[#0F766E] hover:bg-[#0d655e]"
                }`}
              >
                {playingId === "full"
                  ? `⏹ ${copy.stopAudio}`
                  : `🔊 ${copy.listenAll}`}
              </button>
              <div className="flex gap-3">
                <a
                  href={data.pdfUrl}
                  className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-lg font-semibold text-[#1E3A5F] hover:bg-slate-50 sm:flex-none"
                >
                  📄 {copy.downloadPdf}
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[52px] shrink-0 rounded-xl border border-slate-300 bg-white px-4 py-3 text-lg font-semibold text-[#1E3A5F] hover:bg-slate-50"
                >
                  🖨️
                </button>
                <button
                  type="button"
                  onClick={() => setShowQr(true)}
                  className="min-h-[52px] shrink-0 rounded-xl border border-slate-300 bg-white px-4 py-3 text-lg font-semibold text-[#1E3A5F] hover:bg-slate-50"
                >
                  QR
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {(data.symptoms || data.diagnosis) && (
                <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                  <h2 className="text-lg font-bold text-[#1E3A5F]">
                    🩺 Visit Summary
                  </h2>
                  {data.symptoms && (
                    <p className="mt-2 text-base text-slate-700">
                      <span className="font-semibold">Symptoms:</span>{" "}
                      {data.symptoms}
                      {data.symptomDuration ? ` (${data.symptomDuration})` : ""}
                    </p>
                  )}
                  {data.diagnosis && (
                    <p className="mt-1 text-base text-slate-700">
                      <span className="font-semibold">Diagnosis:</span>{" "}
                      {data.diagnosis}
                    </p>
                  )}
                </article>
              )}

              {data.medications.map((med, idx) => {
                const medId = `med_${idx}`;
                const isPlaying = playingId === medId;
                const badges = getTimeBadges(med);

                return (
                  <article
                    key={`${med.name}-${idx}`}
                    className={`rounded-2xl border bg-white p-5 shadow-xs transition sm:p-6 ${
                      isPlaying
                        ? "border-[#0F766E] ring-2 ring-[#0F766E]/30"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <h2 className="break-words text-2xl font-bold text-[#1E3A5F]">
                          {med.name}{" "}
                          {med.strength && (
                            <span className="text-lg font-semibold text-[#0F766E]">
                              {med.strength}
                            </span>
                          )}
                        </h2>
                        {badges.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-2 text-sm font-semibold">
                            {badges.map((b, bIdx) => (
                              <span
                                key={bIdx}
                                className={`rounded-full border px-3 py-1 ${b.tone}`}
                              >
                                {b.icon} {b.text}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          speakText(
                            medId,
                            `${med.name} ${med.strength}. ${med.plainInstruction}`,
                            med.audioUrl
                          )
                        }
                        className={`min-h-[48px] w-full shrink-0 rounded-xl border px-4 py-2 text-base font-bold transition sm:w-auto ${
                          isPlaying
                            ? "border-[#1E3A5F] bg-[#1E3A5F] text-white"
                            : "border-[#0F766E] text-[#0F766E] hover:bg-[#F0FDFA]"
                        }`}
                      >
                        {isPlaying
                          ? `⏹ ${copy.playingItem}`
                          : `🔊 ${copy.listenItem}`}
                      </button>
                    </div>

                    <p className="mt-4 break-words text-xl text-slate-800">
                      {med.plainInstruction}
                    </p>
                  </article>
                );
              })}
            </div>

            {data.precautions.length > 0 && (
              <article className="rounded-2xl border border-amber-200 bg-[#FEF3C7]/60 p-5 sm:p-6">
                <h2 className="text-xl font-bold text-[#1E3A5F]">
                  ⚠️ {copy.precautionsTitle}
                </h2>
                <ul className="mt-3 list-disc space-y-2 pl-6 text-lg text-slate-800">
                  {data.precautions.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </article>
            )}

            <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-xl font-bold text-[#1E3A5F]">
                🏥 {copy.followUpTitle}
              </h2>
              {data.followUp && (
                <p className="mt-2 text-lg text-slate-800">{data.followUp}</p>
              )}
              <p className="mt-2 text-base text-slate-600">
                Clinic phone:{" "}
                <a
                  href={`tel:${data.clinicPhone}`}
                  className="font-semibold text-[#0F766E] underline"
                >
                  {data.clinicPhone}
                </a>
              </p>
            </article>

            <button
              type="button"
              onClick={() => {
                stopAudio();
                setStep("teach_back");
              }}
              className="min-h-[56px] w-full rounded-xl bg-[#0F766E] px-6 py-4 text-xl font-bold text-white shadow-xs transition hover:bg-[#0d655e]"
            >
              {copy.checkBtn}
            </button>
          </section>
        )}

        {/* P3: Voice Teach-Back */}
        {step === "teach_back" && (
          <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <button
              type="button"
              onClick={() => {
                stopAudio();
                setStep("instructions");
              }}
              className="min-h-[48px] text-base font-semibold text-[#0F766E] hover:underline"
            >
              {copy.backToPlan}
            </button>

            <div>
              <h1 className="text-2xl font-bold text-[#1E3A5F]">
                {copy.teachBackTitle}
              </h1>
              <p className="mt-2 text-xl text-slate-800">
                {copy.teachBackPrompt}
              </p>
            </div>

            <button
              type="button"
              onClick={() => speakText("question", copy.teachBackPrompt)}
              className="min-h-[48px] rounded-xl border border-[#0F766E] px-4 py-2 text-base font-bold text-[#0F766E] hover:bg-[#F0FDFA]"
            >
              {playingId === "question"
                ? `⏹ ${copy.stopAudio}`
                : `🔊 ${copy.hearQuestion}`}
            </button>

            <div className="flex flex-col items-center gap-4 rounded-xl bg-[#F0FDFA] p-5 sm:p-6">
              {!recording ? (
                <button
                  type="button"
                  onClick={() => void startVoiceRecording()}
                  className="min-h-[64px] w-full rounded-xl bg-[#0F766E] px-6 py-4 text-xl font-bold text-white shadow-xs transition hover:bg-[#0d655e]"
                >
                  🎙️ {copy.startRecording}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopVoiceRecording}
                  className="flex min-h-[64px] w-full items-center justify-center gap-3 rounded-xl bg-[#B91C1C] px-6 py-4 text-xl font-bold text-white shadow-xs"
                >
                  <span className="h-3 w-3 animate-ping rounded-full bg-white" />
                  ⏹️ {copy.stopRecording} (00:
                  {String(recordingSeconds).padStart(2, "0")})
                </button>
              )}

              {micError && (
                <p className="text-center text-sm font-medium text-[#D97706]">
                  {micError}
                </p>
              )}

              {audioPreviewUrl && (
                <audio controls src={audioPreviewUrl} className="w-full" />
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="teach-back-text"
                  className="block text-base font-semibold text-slate-700"
                >
                  {copy.typeFallbackLabel}
                </label>
                <button
                  type="button"
                  onClick={() => setShowDemoPresets((v) => !v)}
                  className="text-sm font-semibold text-[#0F766E] hover:underline"
                >
                  {showDemoPresets ? "Hide demo presets" : "Demo presets ▾"}
                </button>
              </div>

              {showDemoPresets && (
                <div className="flex flex-wrap gap-2 rounded-xl bg-slate-50 p-3">
                  <button
                    type="button"
                    onClick={() =>
                      setTypedText(
                        "I will take Paracetamol 1 tablet twice daily after food for 3 days, and Cetirizine once at night for 5 days."
                      )
                    }
                    className="min-h-[40px] rounded-lg border border-green-300 bg-[#DCFCE7] px-3 py-1.5 text-xs font-bold text-[#15803D]"
                  >
                    ✓ Correct understanding
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTypedText(
                        "I will take Paracetamol once at night for 3 days."
                      )
                    }
                    className="min-h-[40px] rounded-lg border border-amber-300 bg-[#FEF3C7] px-3 py-1.5 text-xs font-bold text-[#D97706]"
                  >
                    ⚠ Wrong frequency
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTypedText(
                        "I will take Paracetamol twice daily after food and I will drink alcohol tonight."
                      )
                    }
                    className="min-h-[40px] rounded-lg border border-amber-300 bg-[#FEF3C7] px-3 py-1.5 text-xs font-bold text-[#D97706]"
                  >
                    ⚠ Precaution mismatch
                  </button>
                </div>
              )}

              <textarea
                id="teach-back-text"
                rows={3}
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder="e.g., I will take Paracetamol 1 tablet twice daily after food for 3 days."
                className="w-full rounded-xl border border-slate-300 p-3 text-lg text-[#1E3A5F] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30"
              />
            </div>

            <button
              type="button"
              disabled={submitting || (!audioBlob && !typedText.trim())}
              onClick={() => void submitTeachBack()}
              className="min-h-[56px] w-full rounded-xl bg-[#0F766E] px-6 py-4 text-xl font-bold text-white shadow-xs transition hover:bg-[#0d655e] disabled:opacity-50"
            >
              {submitting ? "Checking..." : copy.submitAnswer}
            </button>
          </section>
        )}

        {/* P4: Teach-Back Result */}
        {step === "result" && teachBackResult && (
          <section className="space-y-6">
            <div
              className={`rounded-2xl border p-6 shadow-xs ${
                teachBackResult.status === "understood"
                  ? "border-green-300 bg-[#DCFCE7]"
                  : teachBackResult.status === "needs_clarification"
                    ? "border-[#D97706] bg-[#FEF3C7]"
                    : "border-slate-300 bg-white"
              }`}
            >
              <h1 className="text-2xl font-bold text-[#1E3A5F]">
                {teachBackResult.status === "understood"
                  ? "Great! You’ve got it."
                  : teachBackResult.status === "needs_clarification"
                    ? "Let’s double-check together"
                    : "Let’s try that again"}
              </h1>
              <p className="mt-3 text-xl text-slate-800">
                {teachBackResult.patientMessage}
              </p>

              {teachBackResult.items.length > 0 && (
                <div className="mt-5 space-y-3">
                  {teachBackResult.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-amber-300 bg-white p-4"
                    >
                      <p className="text-sm font-bold uppercase text-[#0F766E]">
                        Doctor-Approved Instruction ({item.field})
                      </p>
                      <p className="mt-1 text-lg font-semibold text-[#1E3A5F]">
                        {item.approvedInstruction}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          speakText(`res_${idx}`, item.approvedInstruction)
                        }
                        className="mt-3 min-h-[48px] rounded-lg border border-[#0F766E] px-4 py-2 text-base font-bold text-[#0F766E]"
                      >
                        {playingId === `res_${idx}`
                          ? `⏹ ${copy.stopAudio}`
                          : `🔊 ${copy.listenItem}`}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setStep("instructions");
                }}
                className="min-h-[52px] w-full rounded-xl bg-[#0F766E] px-5 py-3 text-lg font-bold text-white"
              >
                {copy.backToPlan}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setTeachBackResult(null);
                  setStep("teach_back");
                }}
                className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white px-5 py-3 text-lg font-semibold text-[#1E3A5F]"
              >
                Try Teach-Back Again
              </button>
            </div>
          </section>
        )}
      </main>

      {/* QR Code Modal */}
      {showQr && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Prescription QR Code"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-lg">
            <h2 className="text-xl font-bold text-[#1E3A5F]">
              Share Care Plan
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Scan this QR code on another phone to open instructions
            </p>
            <img
              src={data.qrDataUrl}
              alt="QR code to open this prescription"
              className="mx-auto mt-4 h-52 w-52 rounded-lg border border-slate-200 p-2"
            />
            <button
              type="button"
              onClick={() => setShowQr(false)}
              className="mt-5 min-h-[48px] w-full rounded-xl bg-[#0F766E] px-4 py-2.5 text-base font-bold text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
