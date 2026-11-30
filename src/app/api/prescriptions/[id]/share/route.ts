import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { requireDoctor } from "@/lib/auth-guard";
import { db } from "@/lib/db";

async function deliver(channel: "email" | "sms", recipient: string, patientUrl: string, clinicName: string) {
  const message = `Your approved prescription from ${clinicName} is ready. View it securely: ${patientUrl}`;
  if (channel === "email") {
    const key = process.env.RESEND_API_KEY;
    const from = process.env.SHARE_EMAIL_FROM;
    if (!key || !from) throw new Error("Email delivery is not configured. Set RESEND_API_KEY and SHARE_EMAIL_FROM.");
    const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: [recipient], subject: `Your prescription from ${clinicName}`, text: message }) });
    if (!response.ok) throw new Error("The email provider could not send the prescription link.");
    return;
  }
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) throw new Error("SMS delivery is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM_NUMBER.");
  const body = new URLSearchParams({ To: recipient, From: from, Body: message });
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, { method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" }, body });
  if (!response.ok) throw new Error("The SMS provider could not send the prescription link.");
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const doctor = await requireDoctor();
  if (!doctor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } }, { status: 401 });
  const doctorId = doctor.id;
  const { id } = await context.params;
  const prescription = await db.prescription.findFirst({ where: { id, doctorId }, include: { approvedVersion: true } });
  if (!prescription) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Prescription not found." } }, { status: 404 });
  if (!prescription.approvedVersion || !["approved", "shared", "clarification_open", "resolved"].includes(prescription.status)) return NextResponse.json({ error: { code: "PRESCRIPTION_NOT_APPROVED", message: "Approve this prescription before sharing." } }, { status: 409 });
  let delivery: { channel: "email" | "sms"; recipient: string } | null = null;
  try {
    const payload = await request.json();
    if (payload?.channel !== undefined || payload?.recipient !== undefined) {
      const channel = payload?.channel;
      const recipient = typeof payload?.recipient === "string" ? payload.recipient.trim() : "";
      if (!["email", "sms"].includes(channel) || !recipient || recipient.length > 254 || (channel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) || (channel === "sms" && !/^\+[1-9]\d{7,14}$/.test(recipient))) return NextResponse.json({ error: { code: "INVALID_RECIPIENT", message: "Enter a valid email address or phone number in international format (for example, +919876543210)." } }, { status: 400 });
      delivery = { channel, recipient };
    }
  } catch { /* Empty request body keeps link-only sharing available. */ }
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
  if (delivery) {
    try {
      await deliver(delivery.channel, delivery.recipient, patientUrl, doctor.clinicName);
      await db.auditEvent.create({ data: { actorId: doctorId, prescriptionId: id, action: `share.sent.${delivery.channel}`, metadata: { shareLinkId: share.id } } });
    } catch (error) {
      return NextResponse.json({ error: { code: "DELIVERY_FAILED", message: error instanceof Error ? error.message : "Could not deliver the link." }, shareLinkId: share.id, patientUrl, qrDataUrl, expiresAt: share.expiresAt.toISOString() }, { status: 502 });
    }
  }
  return NextResponse.json({ shareLinkId: share.id, patientUrl, qrDataUrl, expiresAt: share.expiresAt.toISOString(), deliveredTo: delivery?.recipient ?? null, channel: delivery?.channel ?? null }, { status: 201 });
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
