"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { PrescriptionContent, UncertainField } from "@/lib/schemas/prescription";

type Props = {
  prescriptionId: string;
  transcript?: string;
  initialDraft: PrescriptionContent;
  initialUncertain: UncertainField[];
  initialStatus: string;
  hasApprovedVersion: boolean;
  initialShare: { expiresAt: string } | null;
};

interface TranslatedPreview {
  language: "en" | "hi" | "kn";
  localized: {
    medications: Array<{ name: string; strength: string; plainInstruction: string }>;
    precautions: string[];
    followUp: string;
  };
  medicationsRaw: Array<{ name: string; strength: string; dose: string; frequency: string; timing: string; duration: string }>;
  symptoms: string;
  symptomDuration: string;
  diagnosis: string;
  patient: { displayName: string; age?: number; email: string; phone: string };
  doctor: {
    name: string;
    clinicName: string;
    clinicPhone: string;
    clinicAddress: string;
    medicalRegNumber: string;
    specialization: string;
    qualification: string;
    digitalSignature: string;
  };
  date: string;
}

interface ShareResult {
  patientUrl: string;
  qrDataUrl: string;
  expiresAt: string;
}

export function PrescriptionEditor({
  prescriptionId,
  transcript,
  initialDraft,
  initialUncertain,
  initialStatus,
  hasApprovedVersion,
}: Props) {
  const [draft, setDraft] = useState(initialDraft);
  const [uncertain, setUncertain] = useState(initialUncertain);
  const [status, setStatus] = useState(initialStatus);
  const [reviewed, setReviewed] = useState(initialUncertain.length === 0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const [previewLang, setPreviewLang] = useState<"en" | "hi" | "kn">(
    initialDraft.patient.preferredLanguage ?? "en"
  );
  const [preview, setPreview] = useState<TranslatedPreview | null>(null);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [shareResult, setShareResult] = useState<ShareResult | null>(null);

  const loadPreview = useCallback(
    async (lang: "en" | "hi" | "kn") => {
      const res = await fetch(
        `/api/prescriptions/${prescriptionId}/translate?lang=${lang}`
      );
      if (res.ok) {
        const data = (await res.json()) as TranslatedPreview;
        setPreview(data);
        if (data.patient.email && !recipientEmail) setRecipientEmail(data.patient.email);
        if (data.patient.phone && !recipientPhone) setRecipientPhone(data.patient.phone);
      }
    },
    [prescriptionId, recipientEmail, recipientPhone]
  );

  useEffect(() => {
    void loadPreview(previewLang);
  }, [previewLang, loadPreview]);

  function setMedication(
    index: number,
    key: keyof PrescriptionContent["medications"][number],
    value: string
  ) {
    setDraft((current) => ({
      ...current,
      medications: current.medications.map((med, i) =>
        i === index ? { ...med, [key]: value } : med
      ),
    }));
  }

  async function save() {
    setBusy(true);
    setMessage("");
    const fields = reviewed ? [] : uncertain;
    const response = await fetch(`/api/prescriptions/${prescriptionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draft, uncertainFields: fields }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(data.error?.message ?? "Could not save draft.");
      return false;
    }
    setUncertain(fields);
    setStatus(data.status);
    setMessage("Draft saved.");
    void loadPreview(previewLang);
    return true;
  }

  async function approve() {
    if (uncertain.length && !reviewed) {
      setMessage("Review the flagged fields before approval.");
      return;
    }
    if (!(await save())) return;
    setBusy(true);
    const response = await fetch(`/api/prescriptions/${prescriptionId}/approve`, {
      method: "POST",
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(data.error?.message ?? "Approval failed.");
      return;
    }
    setStatus("approved");
    setMessage(`Approved as version ${data.versionNumber}.`);
    window.location.reload();
  }

  async function sendPrescription(channel: "email" | "sms") {
    const recipient = channel === "email" ? recipientEmail : recipientPhone;
    if (!recipient.trim()) {
      setMessage(`Enter a patient ${channel === "email" ? "email" : "phone number"} first.`);
      return;
    }
    setBusy(true);
    setMessage("");
    const res = await fetch(`/api/prescriptions/${prescriptionId}/share`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel, recipient }),
    });
    const data = await res.json();
    setBusy(false);
    if (data.patientUrl) setShareResult(data);
    if (res.ok) {
      setStatus("shared");
      setMessage(`Prescription link sent by ${channel === "email" ? "email" : "SMS"} to ${recipient}.`);
    } else {
      setMessage(data.error?.message ?? "Delivery failed.");
    }
  }

  const isApproved =
    hasApprovedVersion || status === "approved" || status === "shared";

  return (
    <main className="page-shell">
      <Link href="/doctor" className="back-link">
        ← Back to Dashboard
      </Link>

      <header className="page-title row-title">
        <div>
          <p className="eyebrow">PRESCRIPTION REVIEW</p>
          <h1>Review, Translate &amp; Approve</h1>
          <p className="muted">
            Verify the AI-extracted clinical details, choose the prescription language, and approve before printing or sending.
          </p>
        </div>
        <span className={`status status-${status}`}>
          {status.replaceAll("_", " ")}
        </span>
      </header>

      {transcript && (
        <section className="panel">
          <p className="eyebrow">RECORDED TRANSCRIPT</p>
          <p className="text-sm text-[#475569] leading-relaxed m-0">
            {transcript}
          </p>
        </section>
      )}

      {uncertain.length > 0 && (
        <section className="notice">
          <strong>Needs clinician review</strong>
          <ul>
            {uncertain.map((item, i) => (
              <li key={`${item.path}-${i}`}>
                {item.path}: {item.reason}
              </li>
            ))}
          </ul>
          <label className="checkline">
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(e) => setReviewed(e.target.checked)}
            />
            I reviewed the transcript and corrected or confirmed every flagged field.
          </label>
        </section>
      )}

      <section className="panel form-stack">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PATIENT</p>
            <h2>Patient details</h2>
          </div>
        </div>
        <div className="form-grid">
          <label>
            Display name
            <input
              value={draft.patient.displayName}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  patient: { ...draft.patient, displayName: e.target.value },
                })
              }
            />
          </label>
          <label>
            Age
            <input
              type="number"
              min="0"
              max="130"
              value={draft.patient.age ?? ""}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  patient: {
                    ...draft.patient,
                    age: e.target.value ? Number(e.target.value) : undefined,
                  },
                })
              }
            />
          </label>
          <label>
            Preferred language
            <select
              value={draft.patient.preferredLanguage}
              onChange={(e) => {
                const lang = e.target.value as "en" | "hi" | "kn";
                setDraft({
                  ...draft,
                  patient: { ...draft.patient, preferredLanguage: lang },
                });
                setPreviewLang(lang);
              }}
            >
              <option value="en">English</option>
              <option value="kn">Kannada (ಕನ್ನಡ)</option>
              <option value="hi">Hindi (हिन्दी)</option>
            </select>
          </label>
        </div>
      </section>

      <section className="panel form-stack">
        <div className="section-heading">
          <div>
            <p className="eyebrow">CLINICAL ASSESSMENT</p>
            <h2>Symptoms, History &amp; Diagnosis</h2>
          </div>
        </div>
        <div className="form-grid">
          <label>
            Symptoms
            <input
              placeholder="e.g. Headache, fever"
              value={draft.symptoms ?? ""}
              onChange={(e) => setDraft({ ...draft, symptoms: e.target.value })}
            />
          </label>
          <label>
            Symptom duration
            <input
              placeholder="e.g. 2 days"
              value={draft.symptomDuration ?? ""}
              onChange={(e) =>
                setDraft({ ...draft, symptomDuration: e.target.value })
              }
            />
          </label>
          <label>
            Doctor&apos;s diagnosis
            <input
              placeholder="e.g. Viral fever"
              value={draft.diagnosis ?? ""}
              onChange={(e) => setDraft({ ...draft, diagnosis: e.target.value })}
            />
          </label>
        </div>
        <div className="form-grid">
          <label>
            Medical history
            <input
              placeholder="e.g. Type 2 diabetes"
              value={draft.medicalHistory ?? ""}
              onChange={(e) =>
                setDraft({ ...draft, medicalHistory: e.target.value })
              }
            />
          </label>
          <label>
            Allergies (comma-separated)
            <input
              placeholder="e.g. Penicillin, Sulfa"
              value={(draft.allergies ?? []).join(", ")}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  allergies: e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
            />
          </label>
        </div>
      </section>

      <section className="panel form-stack">
        <div className="section-heading">
          <div>
            <p className="eyebrow">MEDICATIONS</p>
            <h2>Prescribed medicines</h2>
          </div>
          <button
            className="secondary"
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                medications: [
                  ...draft.medications,
                  {
                    name: "",
                    strength: "",
                    route: "",
                    dose: "",
                    frequency: "",
                    timing: "",
                    duration: "",
                    instructions: "",
                  },
                ],
              })
            }
          >
            ＋ Add medication
          </button>
        </div>
        {draft.medications.map((med, index) => (
          <article className="med-card" key={index}>
            <div className="med-title">
              <h3>Medication {index + 1}</h3>
              {draft.medications.length > 1 && (
                <button
                  className="text-button"
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      medications: draft.medications.filter((_, i) => i !== index),
                    })
                  }
                >
                  Remove
                </button>
              )}
            </div>
            <div className="form-grid three-cols">
              {(
                [
                  "name",
                  "strength",
                  "route",
                  "dose",
                  "frequency",
                  "timing",
                  "duration",
                  "instructions",
                ] as const
              ).map((key) => (
                <label key={key}>
                  {key[0].toUpperCase() + key.slice(1)}
                  <input
                    value={med[key]}
                    onChange={(e) => setMedication(index, key, e.target.value)}
                  />
                </label>
              ))}
            </div>
          </article>
        ))}
      </section>

      <section className="panel form-stack">
        <label>
          Precautions
          <textarea
            rows={3}
            value={draft.precautions.join("\n")}
            onChange={(e) =>
              setDraft({
                ...draft,
                precautions: e.target.value.split("\n").filter(Boolean),
              })
            }
          />
          <span className="hint">One item per line.</span>
        </label>
        <label>
          Follow-up
          <input
            value={draft.followUp}
            onChange={(e) => setDraft({ ...draft, followUp: e.target.value })}
          />
        </label>
        <label>
          Clinician-only notes
          <textarea
            rows={2}
            value={draft.clinicianNotes}
            onChange={(e) =>
              setDraft({ ...draft, clinicianNotes: e.target.value })
            }
          />
        </label>
      </section>

      <section className="panel actions-panel">
        <div>
          <p className="eyebrow">APPROVAL GATE</p>
          <h2>Ready to approve?</h2>
          <p className="muted">
            Required medication fields must be complete, and all flagged fields must be reviewed.
          </p>
        </div>
        <div className="actions">
          <button className="secondary" disabled={busy} onClick={save}>
            Save draft
          </button>
          <button className="primary" disabled={busy} onClick={approve}>
            {busy ? "Saving…" : "Approve prescription"}
          </button>
        </div>
      </section>

      {/* Multilingual Hospital Prescription Preview & Delivery */}
      <section className="panel form-stack">
        <div className="section-heading flex-wrap">
          <div>
            <p className="eyebrow">MULTILINGUAL PRESCRIPTION PREVIEW</p>
            <h2>Formatted Prescription ({previewLang.toUpperCase()})</h2>
          </div>
          <div className="flex gap-2">
            {(
              [
                { code: "en", label: "English" },
                { code: "kn", label: "ಕನ್ನಡ" },
                { code: "hi", label: "हिन्दी" },
              ] as const
            ).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setPreviewLang(item.code)}
                className={previewLang === item.code ? "primary" : "secondary"}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {preview && (
          <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#B08968]/30 pb-4">
              <div>
                <h3 className="text-xl font-bold text-[#9C6644] m-0">
                  {preview.doctor.clinicName}
                </h3>
                {preview.doctor.clinicAddress && (
                  <p className="text-xs text-[#5C4D42] mt-1">
                    {preview.doctor.clinicAddress}
                  </p>
                )}
                <p className="text-sm font-semibold text-[#2C221E] mt-2">
                  {preview.doctor.name}
                  {preview.doctor.qualification
                    ? ` | ${preview.doctor.qualification}`
                    : ""}
                  {preview.doctor.specialization
                    ? ` · ${preview.doctor.specialization}`
                    : ""}
                </p>
                {preview.doctor.medicalRegNumber && (
                  <p className="text-xs text-[#5C4D42]">
                    Reg. No: {preview.doctor.medicalRegNumber}
                  </p>
                )}
              </div>
              <div className="text-right text-xs text-[#5C4D42]">
                <p className="font-bold uppercase tracking-wider text-[#9C6644]">
                  Patient Prescription
                </p>
                <p className="mt-1">
                  Date: {new Date(preview.date).toLocaleDateString("en-IN")}
                </p>
              </div>
            </div>

            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <span className="font-semibold text-[#0F172A]">Patient: </span>
                {preview.patient.displayName}
                {preview.patient.age ? ` (${preview.patient.age} yrs)` : ""}
              </div>
              {preview.diagnosis && (
                <div>
                  <span className="font-semibold text-[#0F172A]">Diagnosis: </span>
                  {preview.diagnosis}
                </div>
              )}
              {preview.symptoms && (
                <div className="sm:col-span-2">
                  <span className="font-semibold text-[#0F172A]">Symptoms: </span>
                  {preview.symptoms}
                  {preview.symptomDuration ? ` (${preview.symptomDuration})` : ""}
                </div>
              )}
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Medicine</th>
                    <th>Dosage &amp; Instructions</th>
                    <th>Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.localized.medications.map((med, idx) => (
                    <tr key={idx}>
                      <td className="font-semibold text-[#0F172A]">
                        {med.name} {med.strength}
                      </td>
                      <td>{med.plainInstruction}</td>
                      <td>{preview.medicationsRaw[idx]?.duration || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {preview.localized.followUp && (
              <p className="text-sm text-[#0F172A]">
                <strong>Follow-up:</strong> {preview.localized.followUp}
              </p>
            )}

            <div className="pt-4 text-right border-t border-slate-100">
              <p className="font-serif text-lg italic text-[#0F172A]">
                {preview.doctor.digitalSignature}
              </p>
              <p className="text-[11px] uppercase tracking-wider text-[#475569]">
                Doctor&apos;s Signature
              </p>
            </div>
          </div>
        )}

        {isApproved && (
          <div className="space-y-4 pt-2">
            <div className="flex flex-wrap gap-3">
              <a
                className="primary"
                href={`/api/prescriptions/${prescriptionId}/pdf?lang=${previewLang}`}
                target="_blank"
                rel="noreferrer"
              >
                Download PDF ({previewLang.toUpperCase()})
              </a>
              <button
                type="button"
                className="secondary"
                onClick={() => window.print()}
              >
                Print Prescription
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-slate-900/10">
              <div className="flex gap-2 items-end">
                <label className="flex-1">
                  Send via Email
                  <input
                    type="email"
                    placeholder="patient@example.com"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => sendPrescription("email")}
                >
                  Send Email
                </button>
              </div>
              <div className="flex gap-2 items-end">
                <label className="flex-1">
                  Send via SMS
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => sendPrescription("sms")}
                >
                  Send SMS
                </button>
              </div>
            </div>
          </div>
        )}
        {shareResult && (
          <div className="share-result mt-4">
            <img src={shareResult.qrDataUrl} alt="QR code for patient prescription" width="180" height="180" />
            <div>
              <label>Patient link<input readOnly value={shareResult.patientUrl} onFocus={(e) => e.currentTarget.select()} /></label>
              <p className="hint">Expires {new Date(shareResult.expiresAt).toLocaleString()}. You can copy this link if delivery failed.</p>
            </div>
          </div>
        )}
      </section>

      {message && (
        <p className="toast" role="status">
          {message}
        </p>
      )}
    </main>
  );
}
