import Link from "next/link";

const CLOSED_LOOP_STEPS = [
  {
    step: "01",
    title: "Voice Dictation",
    desc: "Doctors dictate consultations naturally; AI drafts structured prescriptions and flags missing fields.",
  },
  {
    step: "02",
    title: "Doctor Safety Gate",
    desc: "Clinicians verify and approve an immutable prescription version before anything reaches the patient.",
  },
  {
    step: "03",
    title: "Multilingual Audio & PDF",
    desc: "Patients scan a QR code to read, listen, and download plain instructions in English, हिन्दी, or ಕನ್ನಡ.",
  },
  {
    step: "04",
    title: "Voice Teach-Back Loop",
    desc: "Patients explain the plan in their own words; potential mismatches flag the doctor's clarification queue.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F0FDFA] text-[#1E3A5F]">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F766E] text-sm font-bold text-white">
              Rx
            </span>
            <span className="text-lg font-bold tracking-tight text-[#1E3A5F]">
              MediScript AI
            </span>
          </div>
          <span className="rounded-full bg-[#F0FDFA] px-3 py-1 text-xs font-semibold text-[#0F766E] ring-1 ring-[#0F766E]/20">
            Healthcare Access
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E] sm:text-sm">
            Healthcare Access · Closed-Loop Communication
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1E3A5F] sm:text-5xl">
            Beyond prescriptions.
            <span className="block text-[#0F766E]">Towards understanding.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Transform clinician dictation into doctor-approved digital
            prescriptions, then help patients hear, read, and verify their
            treatment plan in English, हिन्दी, and ಕನ್ನಡ.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/doctor"
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1E3A5F] px-6 py-3 text-base font-bold text-white shadow-xs transition hover:bg-[#162c48] sm:w-auto"
            >
              Doctor Workspace →
            </Link>
            <Link
              href="/p/demo-token"
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#0F766E] px-6 py-3 text-base font-bold text-white shadow-xs transition hover:bg-[#0d655e] sm:w-auto"
            >
              Patient Experience (QR Demo) →
            </Link>
            <Link
              href="/doctor/clarifications"
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#0F766E] bg-white px-6 py-3 text-base font-bold text-[#0F766E] transition hover:bg-[#F0FDFA] sm:w-auto"
            >
              Doctor Clarification Queue →
            </Link>
            <Link
              href="/p/expired"
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 sm:w-auto"
            >
              Test Expired Link
            </Link>
          </div>
        </section>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CLOSED_LOOP_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <span className="inline-block rounded-md bg-[#F0FDFA] px-2.5 py-1 text-xs font-bold text-[#0F766E]">
                STEP {item.step}
              </span>
              <h2 className="mt-3 text-base font-bold text-[#1E3A5F]">
                {item.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {item.desc}
              </p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
