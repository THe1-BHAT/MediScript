import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function DoctorDashboard() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const doctorId = (session.user as typeof session.user & { id: string }).id;

  const [doctor, items] = await Promise.all([
    db.user.findUnique({
      where: { id: doctorId },
      select: { name: true, clinicName: true },
    }),
    db.prescription.findMany({
      where: { doctorId },
      include: { patient: true },
      orderBy: { updatedAt: "desc" },
      take: 30,
    }),
  ]);

  const needsReviewCount = items.filter((i) => i.status === "needs_review" || i.status === "draft").length;
  const approvedCount = items.filter((i) => i.status === "approved" || i.status === "shared").length;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <section className="glass-card relative overflow-hidden p-6 sm:p-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#E6CCB2]/35 blur-3xl" />
        <div className="relative">
          <p className="eyebrow">{doctor?.clinicName ?? "MediScript Clinic"}</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#2C221E] sm:text-3xl">
            Good day, {doctor?.name ?? session.user.name}
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[#5C4D42] sm:text-base">
            Record or dictate consultation notes, review the AI-extracted prescription, and approve in English, ಕನ್ನಡ, or हिन्दी.
          </p>
        </div>
        <div className="relative flex flex-wrap gap-3">
          <Link href="/doctor/consultations/new" className="primary">
            ＋ New Consultation
          </Link>
          <Link href="/doctor/profile" className="secondary">
            Clinic Template
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="glass-card p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#5C4D42]">
            Total Prescriptions
          </p>
          <p className="mt-2 text-3xl font-bold text-[#2C221E]">{items.length}</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#92400E]">
            Pending Review / Draft
          </p>
          <p className="mt-2 text-3xl font-bold text-[#B45309]">{needsReviewCount}</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#9C6644]">
            Approved / Shared
          </p>
          <p className="mt-2 text-3xl font-bold text-[#9C6644]">{approvedCount}</p>
        </div>
      </section>

      <section className="glass-card p-6 sm:p-7">
        <div className="section-heading">
          <div>
            <p className="eyebrow">WORKLIST</p>
            <h2 className="text-xl font-bold text-[#0F172A]">Recent Prescriptions</h2>
          </div>
          <span className="count">{items.length}</span>
        </div>

        {items.length === 0 ? (
          <div className="glass-subtle rounded-2xl p-8 text-center">
            <p className="text-base font-medium text-[#475569]">
              No prescriptions yet. Start a consultation to create your first draft.
            </p>
            <Link href="/doctor/consultations/new" className="primary mt-4">
              ＋ Start First Consultation
            </Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Language</th>
                  <th>Status</th>
                  <th>Last Updated</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="transition hover:bg-white/45">
                    <td className="font-semibold text-[#0F172A]">
                      {item.patient?.displayName ?? "Demo patient"}
                      {item.patient?.age ? (
                        <span className="ml-2 text-xs font-normal text-[#475569]">
                          ({item.patient.age} yrs)
                        </span>
                      ) : null}
                    </td>
                    <td className="text-sm uppercase text-[#475569]">
                      {item.patient?.preferredLanguage ?? "en"}
                    </td>
                    <td>
                      <span className={`status status-${item.status}`}>
                        {item.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="text-sm text-[#475569]">
                      {item.updatedAt.toLocaleString()}
                    </td>
                    <td className="text-right">
                      <Link
                        href={`/doctor/prescriptions/${item.id}`}
                        className="inline-flex items-center rounded-lg bg-white/75 px-3 py-1.5 text-sm font-semibold text-[#9C6644] ring-1 ring-[#B08968]/30 transition hover:bg-white hover:no-underline"
                      >
                        Open →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
