"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function RegisterDoctorPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          password: form.get("password"),
          clinicName: form.get("clinicName"),
          clinicPhone: form.get("clinicPhone"),
          qualification: form.get("qualification"),
          registrationNumber: form.get("registrationNumber"),
          signature: form.get("signature"),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message ?? "Registration failed.");
        return;
      }
      router.push("/login?registered=1");
    } catch {
      setError("Network error while registering.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <form className="panel auth-card" onSubmit={onSubmit}>
        <p className="eyebrow">DOCTOR REGISTRATION</p>
        <h1>Create clinician profile</h1>
        <p className="muted">
          Your hospital, qualification, and signature are added automatically to
          approved prescriptions.
        </p>

        <label>
          Doctor full name
          <input name="name" required placeholder="Dr. Ananya Rao" />
        </label>
        <label>
          Hospital / Clinic name
          <input name="clinicName" required placeholder="City Care Hospital" />
        </label>
        <label>
          Qualification
          <input name="qualification" required placeholder="MBBS, MD (General Medicine)" />
        </label>
        <label>
          Medical Registration Number
          <input name="registrationNumber" required placeholder="KMC-48210" />
        </label>
        <label>
          Digital Signature (display text)
          <input name="signature" required placeholder="Dr. Ananya Rao" />
        </label>
        <label>
          Clinic Phone (optional)
          <input name="clinicPhone" placeholder="+91-80-0000-0000" />
        </label>
        <label>
          Email
          <input name="email" type="email" required placeholder="doctor@clinic.in" />
        </label>
        <label>
          Password (min 8 chars)
          <input name="password" type="password" required minLength={8} />
        </label>

        {error && <p className="error">{error}</p>}

        <button className="primary" disabled={busy}>
          {busy ? "Creating profile..." : "Register & Continue →"}
        </button>

        <p className="hint">
          Already registered? <Link href="/login">Sign in</Link>
        </p>
      </form>
    </main>
  );
}
