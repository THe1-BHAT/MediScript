import { NextResponse } from "next/server";
import { z } from "zod";
import { requireDoctor } from "@/lib/auth-guard";
import { db } from "@/lib/db";

const ProfileUpdateSchema = z.object({
  name: z.string().trim().min(2),
  medicalRegNumber: z.string().trim().optional().default(""),
  specialization: z.string().trim().optional().default(""),
  qualification: z.string().trim().optional().default(""),
  clinicName: z.string().trim().min(2),
  clinicPhone: z.string().trim().optional().default(""),
  clinicAddress: z.string().trim().optional().default(""),
  digitalSignature: z.string().trim().optional().default(""),
});

export async function GET() {
  const doctor = await requireDoctor();
  if (!doctor) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } },
      { status: 401 }
    );
  }

  const profile = await db.user.findUnique({
    where: { id: doctor.id },
    select: {
      name: true,
      email: true,
      medicalRegNumber: true,
      specialization: true,
      qualification: true,
      clinicName: true,
      clinicPhone: true,
      clinicAddress: true,
      digitalSignature: true,
    },
  });

  return NextResponse.json({ profile });
}

export async function PATCH(request: Request) {
  const doctor = await requireDoctor();
  if (!doctor) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } },
      { status: 401 }
    );
  }

  const body = await request.json();
  const parsed = ProfileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Invalid profile fields.",
        },
      },
      { status: 400 }
    );
  }

  const updated = await db.user.update({
    where: { id: doctor.id },
    data: {
      name: parsed.data.name,
      medicalRegNumber: parsed.data.medicalRegNumber || null,
      specialization: parsed.data.specialization || null,
      qualification: parsed.data.qualification || null,
      clinicName: parsed.data.clinicName,
      clinicPhone: parsed.data.clinicPhone || null,
      clinicAddress: parsed.data.clinicAddress || null,
      digitalSignature: parsed.data.digitalSignature || null,
    },
    select: {
      name: true,
      email: true,
      medicalRegNumber: true,
      specialization: true,
      qualification: true,
      clinicName: true,
      clinicPhone: true,
      clinicAddress: true,
      digitalSignature: true,
    },
  });

  return NextResponse.json({ profile: updated });
}
