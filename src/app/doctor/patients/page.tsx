import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function DoctorPatientsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const doctorId = (session.user as typeof session.user & { id: string }).id;

  const patients = await db.patient.findMany({
    where: {
      prescriptions: {
        some: { doctorId },
      },
    },
    include: {
      prescriptions: {
        where: { doctorId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          createdAt: true,
          currentDraftJson: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <div className="glass-card p-6 sm:p-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow">PATIENT RECORDS</p>
          <h1 className="text-2xl font-bold text-[#132A3E]">
            Patient Consultation History
          </h1>
          <p className="mt-1 text-sm text-[#52667A]">
            View past consultations, diagnoses, and approved prescriptions grouped by patient.
          </p>
        </div>
        <Link href="/doctor/consultations/new" className="primary">
          ＋ New Consultation
        </Link>
      </div>

      {patients.length === 0 ? (
        <div className="glass-card p-10 text-center text-[#52667A]">
          No patient history yet. Start a consultation to record your first patient visit.
        </div>
      ) : (
        <div className="space-y-4">
          {patients.map((patient) => (
            <section key={patient.id} className="glass-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/10 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-[#132A3E]">
                    {patient.displayName}
                  </h2>
                  <p className="text-xs text-[#52667A]">
                    {patient.age ? `${patient.age} yrs · ` : ""}
                    Preferred language:{" "}
                    <span className="font-semibold uppercase">
                      {patient.preferredLanguage}
                    </span>
                  </p>
                </div>
                <span className="count">
                  {patient.prescriptions.length}{" "}
                  {patient.prescriptions.length === 1 ? "visit" : "visits"}
                </span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {patient.prescriptions.map((rx) => {
                  const content = rx.currentDraftJson as {
                    diagnosis?: string;
                    symptoms?: string;
                    medications?: Array<{ name?: string }>;
                  };
                  const medNames = (content.medications ?? [])
                    .map((m) => m.name)
                    .filter(Boolean)
                    .join(", ");

                  return (
                    <Link
                      key={rx.id}
                      href={`/doctor/prescriptions/${rx.id}`}
                      className="glass-subtle rounded-2xl p-4 transition hover:bg-white/80 hover:no-underline block"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#52667A]">
                          {rx.createdAt.toLocaleDateString("en-IN")}
                        </span>
                        <span className={`status status-${rx.status}`}>
                          {rx.status.replaceAll("_", " ")}
                        </span>
                      </div>
                      {content.diagnosis && (
                        <p className="mt-2 text-sm font-bold text-[#132A3E]">
                          {content.diagnosis}
                        </p>
                      )}
                      {content.symptoms && (
                        <p className="mt-1 text-xs text-[#52667A] line-clamp-2">
                          Symptoms: {content.symptoms}
                        </p>
                      )}
                      <p className="mt-2 text-xs font-medium text-[#9C6644] line-clamp-1">
                        Rx: {medNames || "Draft in progress"}
                      </p>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
