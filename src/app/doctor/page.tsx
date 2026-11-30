import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut, auth } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function DoctorDashboard() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const doctorId = (session.user as typeof session.user & { id: string }).id;
  const [doctor, items, openFlagsCount] = await Promise.all([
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
    db.clarificationFlag.count({
      where: { prescription: { doctorId }, resolvedAt: null },
    }),
  ]);
  return (
    <main className="page-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">{doctor?.clinicName ?? "MediScript Clinic"}</p>
          <h1>Good day, {doctor?.name ?? session.user.name}</h1>
        </div>
        <div className="actions">
          <Link className="secondary" href="/doctor/clarifications">
            Clarification Queue{openFlagsCount > 0 ? ` (${openFlagsCount})` : ""}
          </Link>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button className="secondary">Sign out</button>
          </form>
        </div>
      </header>
      <section className="hero panel">
        <div>
          <p className="eyebrow">DOCTOR WORKSPACE</p>
          <h2>Consultation, made clear.</h2>
          <p className="muted">
            Dictate notes, review the extracted draft, and approve the final
            prescription before sharing.
          </p>
        </div>
        <Link className="button primary" href="/doctor/consultations/new">
          ＋ New consultation
        </Link>
      </section>
      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">WORKLIST</p>
            <h2>Recent prescriptions</h2>
          </div>
          <span className="count">{items.length}</span>
        </div>
        {items.length === 0 ? (
          <p className="empty">
            No prescriptions yet. Start a consultation to create your first
            draft.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Status</th>
                  <th>Last updated</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.patient?.displayName ?? "Demo patient"}</td>
                    <td>
                      <span className={`status status-${item.status}`}>
                        {item.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td>{item.updatedAt.toLocaleString()}</td>
                    <td>
                      <Link href={`/doctor/prescriptions/${item.id}`}>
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
