import Link from "next/link";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Doctor Registration & Template",
    desc: "Save your clinic letterhead, qualification, registration number, and digital signature once—reused on every prescription.",
  },
  {
    step: "02",
    title: "Voice Consultation Capture",
    desc: "Record or dictate the doctor–patient conversation in English, ಕನ್ನಡ, or हिन्दी with patient consent.",
  },
  {
    step: "03",
    title: "AI Clinical Extraction",
    desc: "Automatically extracts symptoms, history, diagnosis, and only the medicines prescribed by the doctor—flagging unclear fields.",
  },
  {
    step: "04",
    title: "Multilingual Review & PDF",
    desc: "Review, edit, select English, Kannada, or Hindi output, approve, and print, download PDF, or share.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen text-[#0F172A]">
      <header className="glass-nav sticky top-0 z-20">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#B08968] to-[#9C6644] text-sm font-bold text-white shadow-md shadow-amber-900/20">
              Rx
            </span>
            <div>
              <span className="block text-lg font-bold tracking-tight text-[#2C221E]">
                MediScript AI
              </span>
              <span className="block text-[11px] font-medium text-[#5C4D42]">
                AI Medical Scribe &amp; Prescription Assistant
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="hidden rounded-full bg-white/75 px-3.5 py-1.5 text-xs font-semibold text-[#9C6644] ring-1 ring-[#9C6644]/20 backdrop-blur-md sm:inline-block">
              EN · ಕನ್ನಡ · हिन्दी
            </span>
            <Link
              href="/login"
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-white/80 px-4 py-2 text-sm font-semibold text-[#2C221E] ring-1 ring-slate-900/10 backdrop-blur-md transition hover:bg-white hover:no-underline"
            >
              Doctor Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
        <section className="glass-card relative overflow-hidden p-7 sm:p-12">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#E6CCB2]/35 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 left-1/3 h-56 w-56 rounded-full bg-[#EDE0D4]/45 blur-3xl" />

          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#F5EBE0]/90 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#7F5539] ring-1 ring-[#B08968]/30">
              Doctor&apos;s AI Scribe · Smart Prescription Generator
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#2C221E] sm:text-5xl sm:leading-[1.12]">
              Speak naturally with patients.
              <span className="block bg-gradient-to-r from-[#9C6644] to-[#B08968] bg-clip-text text-transparent">
                Prescriptions drafted in seconds.
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#5C4D42] sm:text-lg">
              MediScript AI listens to doctor–patient consultations, extracts symptoms, diagnosis, and prescribed medicines, and formats doctor-approved prescriptions in English, ಕನ್ನಡ, and हिन्दी.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/doctor"
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#B08968] to-[#9C6644] px-6 py-3 text-base font-bold text-white shadow-lg shadow-amber-900/20 transition hover:-translate-y-0.5 hover:no-underline sm:w-auto"
              >
                Open Doctor Workspace →
              </Link>
              <Link
                href="/register"
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-white/75 px-6 py-3 text-base font-semibold text-[#7F5539] ring-1 ring-[#B08968]/35 backdrop-blur-md transition hover:bg-white hover:no-underline sm:w-auto"
              >
                Register &amp; Create Template
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-white/55 px-5 py-3 text-sm font-semibold text-[#5C4D42] ring-1 ring-slate-900/10 backdrop-blur-md transition hover:bg-white/80 hover:no-underline sm:w-auto"
              >
                Clinician Sign In
              </Link>
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="glass-card p-6 transition duration-200 hover:-translate-y-1"
            >
              <span className="inline-block rounded-lg bg-[#F5EBE0] px-2.5 py-1 text-xs font-bold text-[#7F5539] ring-1 ring-[#B08968]/25">
                STEP {item.step}
              </span>
              <h2 className="mt-3.5 text-base font-bold text-[#2C221E]">
                {item.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5C4D42]">
                {item.desc}
              </p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
