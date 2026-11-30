"use client";

import Link from "next/link";
import { useState } from "react";
import { signIn } from "next-auth/react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
      redirectTo: "/doctor",
    });
    setBusy(false);
    if (result?.error) {
      setError("Email or password was not recognized.");
    } else {
      window.location.assign("/doctor");
    }
  }

  function fillDemoCredentials() {
    setEmail("doctor@mediscript.local");
    setPassword("Demo-MediScript-2026!");
    setError("");
  }

  return (
    <main className="auth-shell">
      <div className="w-full max-w-[460px] space-y-4">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#9C6644] hover:underline"
          >
            ← Back to Home
          </Link>
          <span className="rounded-full bg-white/75 px-3 py-1 text-xs font-semibold text-[#7F5539] ring-1 ring-[#B08968]/25 backdrop-blur-md">
            Doctor Portal
          </span>
        </div>

        <form
          onSubmit={handleSubmit}
          className="glass-card relative overflow-hidden p-7 sm:p-9 flex flex-col gap-5"
        >
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#E6CCB2]/35 blur-2xl" />

          <div className="relative flex items-center gap-3.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#B08968] to-[#9C6644] text-sm font-bold text-white shadow-md shadow-amber-900/20">
              Rx
            </span>
            <div>
              <p className="eyebrow m-0">MEDISCRIPT AI</p>
              <h1 className="text-2xl font-bold text-[#2C221E] m-0">
                Doctor Sign In
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#5C4D42] m-0">
            Access your consultation scribe, personalized prescription template, and patient history.
          </p>

          <label>
            Clinic Email
            <input
              name="email"
              type="email"
              autoComplete="username"
              placeholder="doctor@mediscript.local"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label>
            Password
            <div className="relative">
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-[#475569] hover:text-[#2563EB]"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </label>

          {error && <p className="error">{error}</p>}

          <button className="primary w-full" disabled={busy}>
            {busy ? "Signing in…" : "Sign In to Doctor Workspace →"}
          </button>

          <div className="glass-subtle flex items-center justify-between gap-3 rounded-xl p-3 text-xs text-[#5C4D42]">
            <div>
              <span className="font-semibold text-[#2C221E] block">
                Demo Clinician Account
              </span>
              <code className="text-[#9C6644]">doctor@mediscript.local</code>
            </div>
            <button
              type="button"
              onClick={fillDemoCredentials}
              className="shrink-0 rounded-lg bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#7F5539] ring-1 ring-[#B08968]/30 transition hover:bg-white"
            >
              Auto-fill
            </button>
          </div>

          <p className="text-center text-sm text-[#5C4D42]">
            New doctor?{" "}
            <Link href="/register" className="font-semibold text-[#9C6644]">
              Register &amp; set up your clinic template →
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
