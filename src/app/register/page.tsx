"use client";

import Link from "next/link";
import { useState } from "react";
import { signIn } from "next-auth/react";

export default function RegisterPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    medicalRegNumber: "",
    specialization: "",
    qualification: "",
    clinicName: "",
    clinicPhone: "",
    clinicAddress: "",
    digitalSignature: "",
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, email: form.email.trim().toLowerCase() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message || "Registration failed. Check the form and try again.");
        return;
      }

      const signInResult = await signIn("credentials", {
        email: form.email.trim().toLowerCase(),
        password: form.password,
        redirect: false,
        redirectTo: "/doctor",
      });

      if (signInResult?.error) {
        setNotice("Your account was created, but automatic sign-in failed. Try signing in with the same email and password. If it still fails, this site may be using different databases for registration and login; check DATABASE_URL in Render.");
        return;
      }
      window.location.assign("/doctor");
    } catch {
      setError("Could not reach the registration service. Check your connection and try again. If the issue continues, check the Render service logs.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/login" className="back-link">
        ← Back to Sign In
      </Link>

      <div className="mt-2 grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleSubmit}
          className="glass-card p-6 sm:p-8 lg:col-span-3 flex flex-col gap-4"
        >
          <div>
            <p className="eyebrow">DOCTOR REGISTRATION</p>
            <h1 className="text-2xl font-bold text-[#132A3E]">
              Create Clinician Account &amp; Template
            </h1>
            <p className="mt-1 text-sm text-[#52667A]">
              Your clinic details and digital signature are reused automatically on every approved prescription and PDF.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Full Name
              <input
                required
                placeholder="Dr. Ananya Rao"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>
              Email
              <input
                required
                type="email"
                placeholder="doctor@clinic.org"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Password (min 8 chars)
              <input
                required
                type="password"
                minLength={8}
                placeholder="••••••••"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </label>
            <label>
              Medical Registration No.
              <input
                required
                placeholder="KMC-2026-48120"
                value={form.medicalRegNumber}
                onChange={(e) =>
                  setForm({ ...form, medicalRegNumber: e.target.value })
                }
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Specialization
              <input
                required
                placeholder="General Physician / Internal Medicine"
                value={form.specialization}
                onChange={(e) =>
                  setForm({ ...form, specialization: e.target.value })
                }
              />
            </label>
            <label>
              Qualification
              <input
                placeholder="MBBS, MD"
                value={form.qualification}
                onChange={(e) =>
                  setForm({ ...form, qualification: e.target.value })
                }
              />
            </label>
          </div>

          <label>
            Hospital / Clinic Name
            <input
              required
              placeholder="City Care Hospital"
              value={form.clinicName}
              onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Clinic Phone
              <input
                placeholder="+91-80-0000-0000"
                value={form.clinicPhone}
                onChange={(e) =>
                  setForm({ ...form, clinicPhone: e.target.value })
                }
              />
            </label>
            <label>
              Digital Signature (Signed Name)
              <input
                required
                placeholder="Dr. Ananya Rao, MBBS"
                value={form.digitalSignature}
                onChange={(e) =>
                  setForm({ ...form, digitalSignature: e.target.value })
                }
              />
            </label>
          </div>

          <label>
            Clinic Address
            <textarea
              required
              rows={2}
              placeholder="12 MG Road, Indiranagar, Bengaluru 560038"
              value={form.clinicAddress}
              onChange={(e) =>
                setForm({ ...form, clinicAddress: e.target.value })
              }
            />
          </label>

          {error && <p className="error" role="alert">{error}</p>}
          {notice && <p className="notice" role="status">{notice}</p>}

          <button className="primary w-full" disabled={busy}>
            {busy ? "Creating Account…" : "Register & Save Template →"}
          </button>
        </form>

        {/* Live Reusable Prescription Template Preview */}
        <aside className="glass-card p-6 lg:col-span-2 flex flex-col justify-between gap-4">
          <div>
            <p className="eyebrow">LIVE TEMPLATE PREVIEW</p>
            <h2 className="text-lg font-bold text-[#132A3E]">
              Your Prescription Letterhead
            </h2>
            <p className="mt-1 text-xs text-[#52667A]">
              This personalized header &amp; signature block appears on every generated prescription PDF.
            </p>

            <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm">
              <div className="border-b border-[#B08968]/30 pb-3">
                <p className="text-base font-bold text-[#9C6644]">
                  {form.clinicName || "City Care Hospital"}
                </p>
                <p className="text-xs text-[#5C4D42]">
                  {form.clinicAddress || "12 MG Road, Bengaluru"}
                </p>
                <p className="text-xs text-[#5C4D42]">
                  Tel: {form.clinicPhone || "+91-80-0000-0000"}
                </p>
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#2C221E]">
                    {form.name || "Dr. Ananya Rao"}
                  </p>
                  <p className="text-xs text-[#5C4D42]">
                    {form.specialization || "General Physician"}
                  </p>
                </div>
                <span className="rounded-md bg-[#F5EBE0] px-2 py-0.5 text-[11px] font-semibold text-[#7F5539]">
                  Reg: {form.medicalRegNumber || "KMC-2026-XXXX"}
                </span>
              </div>

              <div className="my-5 space-y-2 border-y border-dashed border-slate-200 py-4 text-xs text-slate-400">
                <p>Patient: [Name, Age] · Date: [Auto]</p>
                <p>Symptoms &amp; Diagnosis: [AI Extracted &amp; Verified]</p>
                <p>Rx Medications: [Structured Dose / Frequency / Duration]</p>
              </div>

              <div className="text-right">
                <p className="font-serif text-base italic text-[#2C221E]">
                  {form.digitalSignature || form.name || "Dr. Ananya Rao"}
                </p>
                <p className="text-[10px] uppercase tracking-wider text-[#5C4D42]">
                  Authorized Digital Signature
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs text-[#5C4D42]">
            Already registered?{" "}
            <Link href="/login" className="font-semibold text-[#9C6644]">
              Sign in here
            </Link>
          </p>
        </aside>
      </div>
    </main>
  );
}
