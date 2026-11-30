import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/lib/auth";
import { requireDoctor } from "@/lib/auth-guard";

export default async function DoctorLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const doctor = await requireDoctor();
  if (!doctor) redirect("/login");

  return (
    <div className="min-h-screen text-[#0F172A]">
      <header className="glass-nav sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/doctor"
              className="flex items-center gap-2.5 hover:no-underline"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#B08968] to-[#9C6644] text-xs font-bold text-white shadow-sm shadow-amber-900/20">
                Rx
              </span>
              <span className="text-base font-bold tracking-tight text-[#2C221E]">
                MediScript AI
              </span>
            </Link>
            <span className="hidden rounded-full bg-[#F5EBE0] px-2.5 py-0.5 text-[11px] font-bold text-[#7F5539] sm:inline-block">
              Doctor Assistant
            </span>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Link
              href="/doctor"
              className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#2C221E] transition hover:bg-white/75 hover:no-underline"
            >
              Dashboard
            </Link>
            <Link
              href="/doctor/consultations/new"
              className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#9C6644] transition hover:bg-white/75 hover:no-underline"
            >
              ＋ New Consultation
            </Link>
            <Link
              href="/doctor/patients"
              className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#0F172A] transition hover:bg-white/75 hover:no-underline"
            >
              Patients
            </Link>
            <Link
              href="/doctor/profile"
              className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#0F172A] transition hover:bg-white/75 hover:no-underline"
            >
              Template
            </Link>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button className="ml-1 rounded-xl bg-white/70 px-3.5 py-2 text-sm font-semibold text-[#475569] ring-1 ring-slate-900/10 transition hover:bg-white hover:text-[#0F172A]">
                Sign out
              </button>
            </form>
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}
