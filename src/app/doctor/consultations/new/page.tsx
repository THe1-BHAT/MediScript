"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function NewConsultationPage() {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    const displayName = String(form.get("displayName") ?? "").trim();
    const response = await fetch("/api/prescriptions/draft", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transcript: form.get("transcript"), inputMode: "wispr_flow", patient: { ...(displayName ? { displayName } : {}), age: form.get("age") ? Number(form.get("age")) : undefined, preferredLanguage: form.get("preferredLanguage") } }) });
    const data = await response.json(); setBusy(false);
    if (!response.ok) { setError(data.error?.message ?? "Could not create draft."); return; }
    router.push(`/doctor/prescriptions/${data.prescriptionId}`);
  }
  return <main className="page-shell narrow"><a href="/doctor" className="back-link">← Dashboard</a><div className="page-title"><p className="eyebrow">NEW CONSULTATION</p><h1>Dictate the visit</h1><p className="muted">Click the transcript box and use Wispr Flow. Review every extracted field before approving.</p></div><form className="panel form-stack" onSubmit={submit}><div className="form-grid"><label>Patient display name<input name="displayName" placeholder="Optional, use demo initials where appropriate" /></label><label>Age<input name="age" type="number" min="0" max="130" /></label><label>Preferred language<select name="preferredLanguage"><option value="en">English</option><option value="hi">Hindi</option><option value="kn">Kannada</option></select></label></div><label>Consultation transcript<textarea name="transcript" required minLength={5} rows={10} placeholder="Dictate with Wispr Flow, or type a synthetic demo consultation…" /></label><p className="hint">The mock extractor only fills its explicit sample values. Other medicines stay blank and are flagged for clinician review.</p>{error && <p className="error">{error}</p>}<div className="actions"><button className="primary" disabled={busy}>{busy ? "Creating draft…" : "Extract draft →"}</button></div></form></main>;
}
