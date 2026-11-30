import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { PrescriptionEditor } from "@/components/prescription-editor";
import { PrescriptionContentSchema, UncertainFieldSchema } from "@/lib/schemas/prescription";

export default async function PrescriptionPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth(); if (!session?.user) redirect("/login");
  const doctorId = (session.user as typeof session.user & { id: string }).id;
  const { id } = await params;
  const prescription = await db.prescription.findFirst({ where: { id, doctorId }, include: { consultation: { select: { transcript: true } }, approvedVersion: true, shareLinks: { where: { revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!prescription) notFound();
  const draft = PrescriptionContentSchema.parse(prescription.currentDraftJson);
  const uncertain = UncertainFieldSchema.array().parse(prescription.uncertainFields);
  return <PrescriptionEditor prescriptionId={id} transcript={prescription.consultation.transcript} initialDraft={draft} initialUncertain={uncertain} initialStatus={prescription.status} hasApprovedVersion={!!prescription.approvedVersion} initialShare={prescription.shareLinks[0] ? { expiresAt: prescription.shareLinks[0].expiresAt.toISOString() } : null} />;
}
