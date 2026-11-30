import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { requireDoctor } from "@/lib/auth-guard";
import { db } from "@/lib/db";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const doctor = await requireDoctor();
  if (!doctor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } }, { status: 401 });
  const doctorId = doctor.id;
  const { id } = await context.params;
  const prescription = await db.prescription.findFirst({ where: { id, doctorId }, include: { approvedVersion: true } });
  if (!prescription) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Prescription not found." } }, { status: 404 });
  if (!prescription.approvedVersion || !["approved", "shared", "clarification_open", "resolved"].includes(prescription.status)) return NextResponse.json({ error: { code: "PRESCRIPTION_NOT_APPROVED", message: "Approve this prescription before sharing." } }, { status: 409 });
  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const ttlDays = Math.max(1, Math.min(30, Number(process.env.SHARE_LINK_TTL_DAYS ?? 7)));
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
  const baseUrl = process.env.APP_BASE_URL ?? process.env.AUTH_URL ?? new URL(_request.url).origin;
  const patientUrl = `${baseUrl.replace(/\/$/, "")}/p/${rawToken}`;
  const qrDataUrl = await QRCode.toDataURL(patientUrl, { errorCorrectionLevel: "M", margin: 2, width: 280 });
  const share = await db.$transaction(async (tx) => {
    await tx.shareLink.updateMany({ where: { prescriptionId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    const created = await tx.shareLink.create({ data: { prescriptionId: id, prescriptionVersionId: prescription.approvedVersion!.id, tokenHash, expiresAt } });
    if (["approved", "shared"].includes(prescription.status)) await tx.prescription.update({ where: { id }, data: { status: "shared" } });
    await tx.auditEvent.create({ data: { actorId: doctorId, prescriptionId: id, action: "share.created", metadata: { shareLinkId: created.id, expiresAt: expiresAt.toISOString() } } });
    return created;
  });
  return NextResponse.json({ shareLinkId: share.id, patientUrl, qrDataUrl, expiresAt: share.expiresAt.toISOString() }, { status: 201 });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const doctor = await requireDoctor();
  if (!doctor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } }, { status: 401 });
  const doctorId = doctor.id;
  const { id } = await context.params;
  const prescription = await db.prescription.findFirst({ where: { id, doctorId }, include: { clarificationFlags: { where: { resolvedAt: null }, select: { id: true } } } });
  if (!prescription) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Prescription not found." } }, { status: 404 });
  await db.$transaction(async (tx) => {
    await tx.shareLink.updateMany({ where: { prescriptionId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    const nextStatus = prescription.approvedVersionId === null ? prescription.status : prescription.clarificationFlags.length ? "clarification_open" : prescription.status === "resolved" ? "resolved" : "approved";
    await tx.prescription.update({ where: { id }, data: { status: nextStatus } });
    await tx.auditEvent.create({ data: { actorId: doctorId, prescriptionId: id, action: "share.revoked" } });
  });
  return NextResponse.json({ prescriptionId: id, status: prescription.approvedVersionId === null ? prescription.status : prescription.clarificationFlags.length ? "clarification_open" : prescription.status === "resolved" ? "resolved" : "approved", revoked: true });
}
