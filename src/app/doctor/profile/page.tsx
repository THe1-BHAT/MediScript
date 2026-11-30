"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface DoctorProfile {
  name: string;
  email: string;
  medicalRegNumber: string;
  specialization: string;
  qualification: string;
  clinicName: string;
  clinicPhone: string;
  clinicAddress: string;
  digitalSignature: string;
}

export default function DoctorProfilePage() {
  const [profile, setProfile] = useState<DoctorProfile>({
    name: "",
    email: "",
    medicalRegNumber: "",
    specialization: "",
    qualification: "",
    clinicName: "",
    clinicPhone: "",
    clinicAddress: "",
    digitalSignature: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/doctor/profile")
      .then((res) => res.json())
      .then((data) => {
        if (data.profile) {
          setProfile({
            name: data.profile.name ?? "",
            email: data.profile.email ?? "",
            medicalRegNumber: data.profile.medicalRegNumber ?? "",
            specialization: data.profile.specialization ?? "",
            qualification: data.profile.qualification ?? "",
            clinicName: data.profile.clinicName ?? "",
            clinicPhone: data.profile.clinicPhone ?? "",
            clinicAddress: data.profile.clinicAddress ?? "",
            digitalSignature: data.profile.digitalSignature ?? "",
          });
        }
      })
      .catch(() => setError("Unable to load template settings."))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    const res = await fetch("/api/doctor/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(data.error?.message || "Failed to update template.");
      return;
    }
    setMessage("Prescription template & profile saved.");
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="glass-card p-8 text-center text-[#52667A]">
          Loading your prescription template…
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/doctor" className="back-link">
        ← Back to Dashboard
      </Link>

      <div className="page-title">
        <p className="eyebrow">DOCTOR PROFILE &amp; TEMPLATE</p>
        <h1>Personalized Prescription Template</h1>
        <p className="muted">
          Configure your clinic letterhead, medical registration number, and digital signature. Reused automatically for every patient PDF.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleSave}
          className="glass-card p-6 sm:p-8 lg:col-span-3 flex flex-col gap-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Doctor Name
              <input
                required
                value={profile.name}
                onChange={(e) =>
                  setProfile({ ...profile, name: e.target.value })
                }
              />
            </label>
            <label>
              Medical Registration No.
              <input
                placeholder="KMC-2026-48120"
                value={profile.medicalRegNumber}
                onChange={(e) =>
                  setProfile({ ...profile, medicalRegNumber: e.target.value })
                }
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Specialization
              <input
                placeholder="General Physician"
                value={profile.specialization}
                onChange={(e) =>
                  setProfile({ ...profile, specialization: e.target.value })
                }
              />
            </label>
            <label>
              Qualification
              <input
                placeholder="MBBS, MD"
                value={profile.qualification}
                onChange={(e) =>
                  setProfile({ ...profile, qualification: e.target.value })
                }
              />
            </label>
          </div>

          <label>
            Hospital / Clinic Name
            <input
              required
              value={profile.clinicName}
              onChange={(e) =>
                setProfile({ ...profile, clinicName: e.target.value })
              }
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Clinic Phone
              <input
                placeholder="+91-80-0000-0000"
                value={profile.clinicPhone}
                onChange={(e) =>
                  setProfile({ ...profile, clinicPhone: e.target.value })
                }
              />
            </label>
            <label>
              Digital Signature
              <input
                placeholder="Dr. Ananya Rao, MBBS"
                value={profile.digitalSignature}
                onChange={(e) =>
                  setProfile({ ...profile, digitalSignature: e.target.value })
                }
              />
            </label>
          </div>

          <label>
            Clinic Address
            <textarea
              rows={2}
              placeholder="12 MG Road, Bengaluru"
              value={profile.clinicAddress}
              onChange={(e) =>
                setProfile({ ...profile, clinicAddress: e.target.value })
              }
            />
          </label>

          {error && <p className="error">{error}</p>}
          {message && (
            <div className="rounded-xl border border-[#B08968]/30 bg-[#F5EBE0]/90 px-4 py-3 text-sm font-semibold text-[#7F5539]">
              ✓ {message}
            </div>
          )}

          <div className="actions">
            <button className="primary" disabled={saving}>
              {saving ? "Saving…" : "Save Prescription Template"}
            </button>
          </div>
        </form>

        <aside className="glass-card p-6 lg:col-span-2">
          <p className="eyebrow">TEMPLATE PREVIEW</p>
          <h2 className="text-lg font-bold text-[#2C221E]">
            Live PDF Letterhead
          </h2>
          <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm">
            <div className="border-b border-[#B08968]/30 pb-3">
              <p className="text-base font-bold text-[#9C6644]">
                {profile.clinicName || "MediScript Demo Clinic"}
              </p>
              <p className="text-xs text-[#5C4D42]">
                {profile.clinicAddress || "Clinic address not set"}
              </p>
              <p className="text-xs text-[#5C4D42]">
                Tel: {profile.clinicPhone || "Not set"}
              </p>
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-[#2C221E]">
                  {profile.name || "Doctor Name"}
                </p>
                <p className="text-xs text-[#5C4D42]">
                  {profile.specialization || "General Medicine"}
                </p>
              </div>
              <span className="rounded-md bg-[#F5EBE0] px-2 py-0.5 text-[11px] font-semibold text-[#7F5539]">
                Reg: {profile.medicalRegNumber || "Pending"}
              </span>
            </div>

            <div className="my-5 space-y-2 border-y border-dashed border-slate-200 py-4 text-xs text-slate-400">
              <p>Patient: [Name, Age] · Date: [Auto]</p>
              <p>Symptoms: [Extracted] · Diagnosis: [Extracted]</p>
              <p>Rx: [Approved Medications]</p>
            </div>

            <div className="text-right">
              <p className="font-serif text-base italic text-[#132A3E]">
                {profile.digitalSignature || profile.name || "Digital Signature"}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-[#52667A]">
                Authorized Digital Signature
              </p>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
