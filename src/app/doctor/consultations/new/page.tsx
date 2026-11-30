"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export default function NewConsultationPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [consent, setConsent] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function startRecording() {
    if (!consent) {
      setError("Please confirm patient consent before recording.");
      return;
    }
    setError("");
    chunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setTranscribing(true);
        try {
          const form = new FormData();
          form.append("audio", blob, "consultation.webm");
          const res = await fetch("/api/consultations/transcribe", {
            method: "POST",
            body: form,
          });
          const data = (await res.json()) as {
            transcript?: string;
            error?: { message?: string };
          };
          if (!res.ok) {
            setError(data.error?.message ?? "Transcription failed.");
          } else if (data.transcript) {
            setTranscript((prev) =>
              prev ? `${prev}\n${data.transcript}` : data.transcript!
            );
          }
        } catch {
          setError("Could not transcribe recorded audio.");
        } finally {
          setTranscribing(false);
        }
      };
      recorder.start();
      setRecording(true);
    } catch {
      setError("Microphone permission denied or unavailable.");
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    setRecording(false);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!consent) {
      setError("Please confirm patient consent before continuing.");
      return;
    }
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const displayName = String(form.get("displayName") ?? "").trim();
    const response = await fetch("/api/prescriptions/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript,
        inputMode: "voice_dictation",
        consentRecorded: consent,
        patient: {
          ...(displayName ? { displayName } : {}),
          age: form.get("age") ? Number(form.get("age")) : undefined,
          preferredLanguage: form.get("preferredLanguage"),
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

  return (
    <main className="page-shell narrow">
      <a href="/doctor" className="back-link">
        ← Dashboard
      </a>
      <div className="page-title">
        <p className="eyebrow">NEW CONSULTATION</p>
        <h1>Record or dictate the visit</h1>
        <p className="muted">
          Obtain patient consent, record the consultation or dictate notes, and
          review every extracted field before approving.
        </p>
      </div>
      <form className="panel form-stack" onSubmit={submit}>
        <div className="form-grid">
          <label>
            Patient display name
            <input
              name="displayName"
              placeholder="Optional, use demo initials where appropriate"
            />
          </label>
          <label>
            Age
            <input name="age" type="number" min="0" max="130" />
          </label>
          <label>
            Preferred language
            <select name="preferredLanguage">
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="kn">Kannada</option>
            </select>
          </label>
        </div>

        <label className="checkline">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span>
            I confirm the patient has been informed and provided consent to
            record/transcribe this consultation.
          </span>
        </label>

        <div className="actions">
          {!recording ? (
            <button
              type="button"
              className="secondary"
              disabled={transcribing}
              onClick={() => void startRecording()}
            >
              {transcribing
                ? "Transcribing audio…"
                : "🎙️ Record consultation audio"}
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              onClick={stopRecording}
            >
              ⏹️ Stop & Transcribe
            </button>
          )}
        </div>

        <label>
          Consultation transcript
          <textarea
            name="transcript"
            required
            minLength={5}
            rows={10}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Record audio above, dictate notes, or paste a synthetic demo consultation…"
          />
        </label>
        <p className="hint">
          AI extracts symptoms, diagnosis, and prescribed medicines only. Missing
          or uncertain fields are flagged for clinician review.
        </p>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button className="primary" disabled={busy || transcribing}>
            {busy ? "Creating draft…" : "Extract draft →"}
          </button>
        </div>
      </form>
    </main>
  );
}
