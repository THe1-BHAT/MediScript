import { NextResponse } from "next/server";
import { requireDoctor } from "@/lib/auth-guard";
import { db } from "@/lib/db";

export async function GET() {
  const doctor = await requireDoctor();
  if (!doctor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } }, { status: 401 });
  const doctorId = doctor.id;
  const items = await db.prescription.findMany({ where: { doctorId }, include: { patient: true, consultation: { select: { createdAt: true } } }, orderBy: { updatedAt: "desc" }, take: 50 });
  return NextResponse.json({ items: items.map((item) => ({ id: item.id, status: item.status, patientDisplayName: item.patient?.displayName ?? "Demo patient", updatedAt: item.updatedAt, consultationAt: item.consultation.createdAt })) });
}
