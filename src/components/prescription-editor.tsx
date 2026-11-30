"use client";
import Link from "next/link";
import { useState } from "react";
import type { PrescriptionContent, UncertainField } from "@/lib/schemas/prescription";

type Props = { prescriptionId: string; initialDraft: PrescriptionContent; initialUncertain: UncertainField[]; initialStatus: string; hasApprovedVersion: boolean; initialShare: { expiresAt: string } | null };
type ShareResult = { patientUrl: string; qrDataUrl: string; expiresAt: string };

export function PrescriptionEditor({ prescriptionId, initialDraft, initialUncertain, initialStatus, hasApprovedVersion, initialShare }: Props) {
  const [draft, setDraft] = useState(initialDraft); const [uncertain, setUncertain] = useState(initialUncertain);
  const [status, setStatus] = useState(initialStatus); const [reviewed, setReviewed] = useState(initialUncertain.length === 0);
  const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false); const [share, setShare] = useState<ShareResult | null>(null);
  const [shareChannel, setShareChannel] = useState<"email" | "sms">("email"); const [recipient, setRecipient] = useState("");
  function setMedication(index: number, key: keyof PrescriptionContent["medications"][number], value: string) {
    setDraft((current) => ({ ...current, medications: current.medications.map((med, i) => i === index ? { ...med, [key]: value } : med) }));
  }
  async function save() {
    setBusy(true); setMessage("");
    const fields = reviewed ? [] : uncertain;
    const response = await fetch(`/api/prescriptions/${prescriptionId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ draft, uncertainFields: fields }) });
    const data = await response.json(); setBusy(false);
    if (!response.ok) { setMessage(data.error?.message ?? "Could not save draft."); return false; }
    setUncertain(fields); setStatus(data.status); setMessage("Draft saved."); return true;
  }
  async function approve() {
    if (uncertain.length && !reviewed) { setMessage("Review the flagged fields before approval."); return; }
    if (!(await save())) return;
    setBusy(true);
    const response = await fetch(`/api/prescriptions/${prescriptionId}/approve`, { method: "POST" }); const data = await response.json(); setBusy(false);
    if (!response.ok) { setMessage(data.error?.message ?? "Approval failed."); return; }
    setStatus("approved"); setMessage(`Approved as version ${data.versionNumber}.`); window.location.reload();
  }
  async function createShare() {
    setBusy(true); setMessage("");
    const response = await fetch(`/api/prescriptions/${prescriptionId}/share`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel: shareChannel, recipient }) }); const data = await response.json(); setBusy(false);
    if (data.patientUrl) setShare(data);
    if (!response.ok) { setMessage(data.error?.message ?? "Could not create or send share link."); return; }
    setStatus("shared"); setMessage(`Prescription link sent by ${shareChannel === "email" ? "email" : "SMS"} to ${data.deliveredTo}.`);
  }
  async function revokeShare() {
    setBusy(true); const response = await fetch(`/api/prescriptions/${prescriptionId}/share`, { method: "DELETE" }); const data = await response.json(); setBusy(false);
    if (!response.ok) { setMessage(data.error?.message ?? "Could not revoke share link."); return; }
    setShare(null); setStatus(data.status); setMessage("Active share links revoked.");
  }
  return <main className="page-shell"><Link href="/doctor" className="back-link">← Dashboard</Link><header className="page-title row-title"><div><p className="eyebrow">PRESCRIPTION REVIEW</p><h1>Review the draft</h1><p className="muted">Only the clinician-approved snapshot can be shared with a patient.</p></div><span className={`status status-${status}`}>{status.replaceAll("_", " ")}</span></header>
    {uncertain.length > 0 && <section className="notice"><strong>Needs clinician review</strong><ul>{uncertain.map((item, i) => <li key={`${item.path}-${i}`}>{item.path}: {item.reason}</li>)}</ul><label className="checkline"><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} /> I reviewed the transcript and corrected or confirmed every flagged field.</label></section>}
    <section className="panel form-stack"><div className="section-heading"><div><p className="eyebrow">PATIENT</p><h2>Patient details</h2></div></div><div className="form-grid"><label>Display name<input value={draft.patient.displayName} onChange={(e) => setDraft({ ...draft, patient: { ...draft.patient, displayName: e.target.value } })} /></label><label>Age<input type="number" min="0" max="130" value={draft.patient.age ?? ""} onChange={(e) => setDraft({ ...draft, patient: { ...draft.patient, age: e.target.value ? Number(e.target.value) : undefined } })} /></label><label>Preferred language<select value={draft.patient.preferredLanguage} onChange={(e) => setDraft({ ...draft, patient: { ...draft.patient, preferredLanguage: e.target.value as "en" | "hi" | "kn" } })}><option value="en">English</option><option value="hi">Hindi</option><option value="kn">Kannada</option></select></label></div></section>
    <section className="panel form-stack"><div className="section-heading"><div><p className="eyebrow">MEDICATIONS</p><h2>Prescription details</h2></div><button className="secondary" type="button" onClick={() => setDraft({ ...draft, medications: [...draft.medications, { name: "", strength: "", route: "", dose: "", frequency: "", timing: "", duration: "", instructions: "" }] })}>＋ Add medication</button></div>
      {draft.medications.map((med, index) => <article className="med-card" key={index}><div className="med-title"><h3>Medication {index + 1}</h3>{draft.medications.length > 1 && <button className="text-button" type="button" onClick={() => setDraft({ ...draft, medications: draft.medications.filter((_, i) => i !== index) })}>Remove</button>}</div><div className="form-grid three-cols">{(["name", "strength", "route", "dose", "frequency", "timing", "duration", "instructions"] as const).map((key) => <label key={key}>{key[0].toUpperCase() + key.slice(1)}<input value={med[key]} onChange={(e) => setMedication(index, key, e.target.value)} /></label>)}</div></article>)}
    </section>
    <section className="panel form-stack"><label>Precautions<textarea rows={3} value={draft.precautions.join("\n")} onChange={(e) => setDraft({ ...draft, precautions: e.target.value.split("\n").filter(Boolean) })} /><span className="hint">One item per line.</span></label><label>Follow-up<input value={draft.followUp} onChange={(e) => setDraft({ ...draft, followUp: e.target.value })} /></label><label>Clinician-only notes<textarea rows={3} value={draft.clinicianNotes} onChange={(e) => setDraft({ ...draft, clinicianNotes: e.target.value })} /></label></section>
    <section className="panel actions-panel"><div><p className="eyebrow">APPROVAL GATE</p><h2>Ready to approve?</h2><p className="muted">Required medication fields must be complete, and all flagged fields must be reviewed.</p></div><div className="actions"><button className="secondary" disabled={busy} onClick={save}>Save draft</button><button className="primary" disabled={busy} onClick={approve}>{busy ? "Saving…" : "Approve prescription"}</button></div></section>
    {(hasApprovedVersion || status === "approved" || status === "shared") && <section className="panel actions-panel"><div><p className="eyebrow">PATIENT SHARE</p><h2>Send approved prescription</h2><p className="muted">An expiring, revocable link to the approved version will be sent. The message contains no prescription details.</p>{initialShare && <p className="hint">Existing link expiry: {new Date(initialShare.expiresAt).toLocaleString()}</p>}</div><div className="form-grid"><label>Send by<select value={shareChannel} onChange={(e) => { setShareChannel(e.target.value as "email" | "sms"); setRecipient(""); }}><option value="email">Email</option><option value="sms">SMS</option></select></label><label>{shareChannel === "email" ? "Patient email" : "Patient phone (international format)"}<input type={shareChannel === "email" ? "email" : "tel"} required value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder={shareChannel === "email" ? "patient@example.com" : "+919876543210"} /></label></div><div className="actions"><button className="primary" disabled={busy || !recipient.trim() || status === "draft" || status === "needs_review"} onClick={createShare}>Send prescription link</button><button className="secondary" disabled={busy || (!initialShare && !share)} onClick={revokeShare}>Revoke link</button></div>{share && <div className="share-result"><img src={share.qrDataUrl} alt="QR code for patient prescription" width="180" height="180" /><div><label>Patient URL<input readOnly value={share.patientUrl} onFocus={(e) => e.currentTarget.select()} /></label><p className="hint">Expires {new Date(share.expiresAt).toLocaleString()}. Copy this link as a fallback.</p></div></div>}</section>}
    {message && <p className="toast" role="status">{message}</p>}
  </main>;
}
