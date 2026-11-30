"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";

export default function LoginPage() {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(formData: FormData) {
    setBusy(true); setError("");
    const result = await signIn("credentials", { email: formData.get("email"), password: formData.get("password"), redirect: false, redirectTo: "/doctor" });
    setBusy(false);
    if (result?.error) setError("Email or password was not recognized."); else window.location.assign("/doctor");
  }
  return <main className="auth-shell"><form action={submit} className="panel auth-card"><p className="eyebrow">MEDISCRIPT AI</p><h1>Clinician sign in</h1><p className="muted">Use your clinic account to manage consultations and prescriptions.</p><label>Email<input name="email" type="email" autoComplete="username" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label>{error && <p className="error">{error}</p>}<button className="primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button><p className="muted small">Synthetic demo account is configured by the seed environment variables. New clinician? <a href="/register">Register here →</a></p></form></main>;
}
