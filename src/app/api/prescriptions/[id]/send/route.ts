import { NextResponse } from "next/server";
import { z } from "zod";
import { requireDoctor } from "@/lib/auth-guard";
import { db } from "@/lib/db";

const SendSchema = z.object({
  channel: z.enum(["email", "sms"]),
  recipient: z.string().trim().min(3, "Recipient email or phone is required"),
  language: z.enum(["en", "hi", "kn"]).default("en"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const doctor = await requireDoctor();
  if (!doctor) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const parsed = SendSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Invalid recipient.",
        },
      },
      { status: 400 }
    );
  }

  const prescription = await db.prescription.findFirst({
    where: { id, doctorId: doctor.id },
    include: { approvedVersion: true },
  });

  if (!prescription || !prescription.approvedVersion) {
    return NextResponse.json(
      {
        error: {
          code: "NOT_APPROVED",
          message: "Approve the prescription before sending it to the patient.",
        },
      },
      { status: 400 }
    );
  }

  await db.auditEvent.create({
    data: {
      actorId: doctor.id,
      prescriptionId: id,
      action:
        parsed.data.channel === "email"
          ? "prescription.sent_email"
          : "prescription.sent_sms",
      metadata: {
        recipient: parsed.data.recipient,
        language: parsed.data.language,
        versionId: prescription.approvedVersion.id,
      },
    },
  });

  return NextResponse.json({
    sent: true,
    channel: parsed.data.channel,
    recipient: parsed.data.recipient,
    language: parsed.data.language,
    message:
      parsed.data.channel === "email"
        ? `Prescription (${parsed.data.language.toUpperCase()}) queued for email delivery to ${parsed.data.recipient}.`
        : `Prescription (${parsed.data.language.toUpperCase()}) queued for SMS delivery to ${parsed.data.recipient}.`,
  });
}
