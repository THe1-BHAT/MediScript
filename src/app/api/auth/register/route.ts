import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const RegisterDoctorSchema = z.object({
  name: z.string().trim().min(2, "Doctor name is required"),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  medicalRegNumber: z.string().trim().min(2, "Medical registration number is required"),
  specialization: z.string().trim().min(2, "Specialization is required"),
  qualification: z.string().trim().optional().default(""),
  clinicName: z.string().trim().min(2, "Hospital / clinic name is required"),
  clinicPhone: z.string().trim().optional().default(""),
  clinicAddress: z.string().trim().min(3, "Clinic address is required"),
  digitalSignature: z.string().trim().min(2, "Digital signature text is required"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = RegisterDoctorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message || "Invalid registration details.",
          },
        },
        { status: 400 }
      );
    }

    const existing = await db.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        {
          error: {
            code: "EMAIL_EXISTS",
            message: "An account with this email already exists.",
          },
        },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const user = await db.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        role: "doctor",
        medicalRegNumber: parsed.data.medicalRegNumber,
        specialization: parsed.data.specialization,
        qualification: parsed.data.qualification || null,
        clinicName: parsed.data.clinicName,
        clinicPhone: parsed.data.clinicPhone || null,
        clinicAddress: parsed.data.clinicAddress,
        digitalSignature: parsed.data.digitalSignature,
      },
      select: {
        id: true,
        name: true,
        email: true,
        clinicName: true,
      },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: err instanceof Error ? err.message : "Registration failed.",
        },
      },
      { status: 500 }
    );
  }
}
