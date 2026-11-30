"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export default function NewConsultationPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [consentGiven, setConsentGiven] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [language, setLanguage] = useState<"en" | "hi" | "kn">("en");
  const [inputMode, setInputMode] = useState<"voice_dictation" | "audio_upload">("voice_dictation");
  const [error, setError] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function startRecording() {
    if (!consentGiven) {
      setError("Please confirm patient consent before starting audio recording.");
      return;
    }
    setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        throw new Error("This browser does not support microphone recording. Try Chrome or Edge over HTTPS, or type the transcript below.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const supportedTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
      const mimeType = supportedTypes.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || "application/octet-stream" });
        if (!blob.size) {
          setError("No audio was captured. Check that the correct microphone is enabled, then try again.");
          return;
        }
        await transcribeBlob(blob);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setInputMode("audio_upload");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Microphone access denied or unavailable. Allow microphone access in your browser settings, then try again.");
    }
  }

  function stopRecording() {
    if (recorderRef.current && recording) {
      recorderRef.current.stop();
      setRecording(false);
    }
  }

  async function transcribeBlob(blob: Blob) {
    setTranscribing(true);
    setError("");
    try {
      const formData = new FormData();
      const extension = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : blob.type.includes("webm") ? "webm" : "audio";
      formData.append("audio", blob, `consultation.${extension}`);
      formData.append("language", language);

      const res = await fetch("/api/consultations/transcribe", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message ?? "Transcription failed.");
        return;
      }
      if (data.transcript) {
        setTranscript((prev) => (prev ? `${prev}\n${data.transcript}` : data.transcript));
      } else {
        setError("Audio was unclear or empty. Please record again or type the consultation notes.");
      }
    } catch {
      setError("Unable to transcribe audio.");
    } finally {
      setTranscribing(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!consentGiven) {
      setError("Please confirm patient consent before generating the prescription draft.");
      return;
    }
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const displayName = String(form.get("displayName") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();

    const response = await fetch("/api/prescriptions/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript,
        inputMode,
        patient: {
          ...(displayName ? { displayName } : {}),
          age: form.get("age") ? Number(form.get("age")) : undefined,
          ...(email ? { email } : {}),
          ...(phone ? { phone } : {}),
          preferredLanguage: language,
        },
      }),
    });

    const data = await response.json();
    setBusy(false);

    if (!response.ok) {
      setError(data.error?.message ?? "Could not create draft.");
      return;
    }
    router.push(`/doctor/prescriptions/${data.prescriptionId}`);
  }

  function fillSampleConsultation() {
    setConsentGiven(true);
    setTranscript(
      "Patient complains of headache and fever for the past 2 days. Diagnosis: acute viral fever. Take Paracetamol 500 mg 1 tablet twice daily after food for 3 days. Precautions: drink plenty of fluids and rest. Follow up after 3 days."
    );
    setError("");
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link href="/doctor" className="back-link">
        ← Back to Dashboard
      </Link>

      <div className="page-title flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">NEW CONSULTATION</p>
          <h1>Record or Dictate Consultation</h1>
          <p className="muted">
            Confirm patient consent, then record the doctor–patient conversation or dictate notes. AI extracts only what you prescribe.
          </p>
        </div>
        <button
          type="button"
          onClick={fillSampleConsultation}
          className="secondary text-sm"
        >
          Fill Sample Consultation
        </button>
      </div>

      <form className="glass-card p-6 sm:p-8 form-stack" onSubmit={submit}>
        {/* Patient Consent Gate */}
        <div className="glass-subtle rounded-2xl p-4 border border-blue-200/70">
          <label className="checkline cursor-pointer">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
            />
            <span className="text-sm font-semibold text-[#0F172A]">
              Patient has been informed and consented to consultation recording &amp; AI scribe drafting.
            </span>
          </label>
        </div>

        <div className="form-grid">
          <label>
            Patient Name
            <input name="displayName" placeholder="e.g. Ramesh Kumar" />
          </label>
          <label>
            Age
            <input name="age" type="number" min="0" max="130" placeholder="e.g. 34" />
          </label>
          <label>
            Prescription Output Language
            <select
              name="preferredLanguage"
              value={language}
              onChange={(e) => setLanguage(e.target.value as "en" | "hi" | "kn")}
            >
              <option value="en">English</option>
              <option value="kn">Kannada (ಕನ್ನಡ)</option>
              <option value="hi">Hindi (हिन्दी)</option>
            </select>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Patient Email (for sharing)
            <input name="email" type="email" placeholder="patient@example.com" />
          </label>
          <label>
            Patient Phone (for SMS)
            <input name="phone" type="tel" placeholder="+91 98765 43210" />
          </label>
        </div>

        {/* Live Microphone Recorder Controls */}
        <div className="glass-subtle flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div>
            <p className="text-sm font-bold text-[#0F172A]">
              Consultation Audio Capture (Whisper STT)
            </p>
            <p className="text-xs text-[#475569]">
              {recording
                ? "Listening to doctor–patient conversation…"
                : transcribing
                  ? "Transcribing audio into text…"
                  : "Record directly or use voice dictation in the box below."}
            </p>
          </div>
          <div className="flex gap-2">
            {!recording ? (
              <button
                type="button"
                onClick={startRecording}
                disabled={transcribing}
                className="secondary text-sm"
              >
                🎙 Start Recording
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700"
              >
                ⏹ Stop &amp; Transcribe
              </button>
            )}
          </div>
        </div>

        <label>
          Consultation Transcript
          <textarea
            name="transcript"
            required
            minLength={5}
            rows={8}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Record audio above, dictate notes, or paste consultation notes—e.g.: Patient complains of headache and fever for 2 days. Diagnosis: viral fever. Take Paracetamol 500 mg 1 tablet twice daily after food for 3 days. Follow up after 3 days."
          />
        </label>

        {error && <p className="error">{error}</p>}

        <div className="actions">
          <Link href="/doctor" className="secondary">
            Cancel
          </Link>
          <button className="primary" disabled={busy || transcribing}>
            {busy ? "Extracting Prescription…" : "Generate Prescription Draft →"}
          </button>
        </div>
      </form>
    </main>
  );
}
