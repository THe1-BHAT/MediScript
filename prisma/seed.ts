import { readFile } from "node:fs/promises";
import path from "node:path";
import { hash } from "bcryptjs";
import { db } from "../src/lib/db";
import { PrescriptionContentSchema } from "../src/lib/schemas/prescription";

async function main() {
  const email = (process.env.DEMO_DOCTOR_EMAIL ?? "doctor@mediscript.local").toLowerCase();
  const password = process.env.DEMO_DOCTOR_PASSWORD ?? "Demo-MediScript-2026!";
  const passwordHash = await hash(password, 12);
  const doctor = await db.user.upsert({
    where: { email },
    update: { passwordHash },
    create: { id: "doctor_demo_01", name: "Dr. Ananya Rao (Demo)", email, passwordHash, clinicName: "Bengaluru Community Clinic", clinicPhone: "+91-80-0000-0000" },
  });
  const fixture = JSON.parse(await readFile(path.join(process.cwd(), "prisma/fixtures/rx_demo_01.json"), "utf8"));
  const content = PrescriptionContentSchema.parse(fixture.content);
  const wasSeeded = await db.prescription.findUnique({ where: { id: fixture.id }, select: { id: true } });
  await db.$transaction(async (tx) => {
    const patient = await tx.patient.upsert({ where: { id: "pat_demo_01" }, update: { ...content.patient }, create: { id: "pat_demo_01", ...content.patient } });
    const consultation = await tx.consultation.upsert({ where: { id: "con_demo_01" }, update: { doctorId: doctor.id, patientId: patient.id, transcript: fixture.consultationTranscript }, create: { id: "con_demo_01", doctorId: doctor.id, patientId: patient.id, transcript: fixture.consultationTranscript, inputMode: "seed" } });
    const prescription = await tx.prescription.upsert({
      where: { id: fixture.id },
      update: { doctorId: doctor.id, patientId: patient.id, status: "approved", currentDraftJson: content, uncertainFields: [] },
      create: { id: fixture.id, doctorId: doctor.id, patientId: patient.id, consultationId: consultation.id, status: "approved", currentDraftJson: content, uncertainFields: [] },
    });
    const version = await tx.prescriptionVersion.upsert({
      where: { prescriptionId_versionNumber: { prescriptionId: prescription.id, versionNumber: fixture.versionNumber } },
      update: { contentJson: content, createdById: doctor.id },
      create: { id: "ver_demo_01", prescriptionId: prescription.id, versionNumber: fixture.versionNumber, contentJson: content, approvedAt: new Date(fixture.approvedAt), createdById: doctor.id },
    });
    await tx.prescription.update({ where: { id: prescription.id }, data: { approvedVersionId: version.id } });
    if (!wasSeeded) await tx.auditEvent.create({ data: { actorId: doctor.id, prescriptionId: prescription.id, action: "seed.approved_fixture", metadata: { fixtureId: fixture.id } } });
  });
  console.info(`Seeded clinician ${email} and synthetic fixture rx_demo_01`);
}

main().finally(() => db.$disconnect());
