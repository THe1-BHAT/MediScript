import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const RegisterDoctorSchema = z.object({
  name: z.string().min(2, "Doctor name is required"),
  email: z.string().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  clinicName: z.string().min(2, "Hospital or clinic name is required"),
  clinicPhone: z.string().optional().default(""),
  qualification: z.string().min(2, "Qualification is required"),
  registrationNumber: z.string().min(2, "Registration number is required"),
  signature: z.string().min(2, "Signature name/text is required"),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = RegisterDoctorSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message ?? "Invalid input.",
          },
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.user.findUnique({ where: { email } });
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
        name: parsed.data.name.trim(),
        email,
        passwordHash,
        role: "doctor",
        clinicName: parsed.data.clinicName.trim(),
        clinicPhone: parsed.data.clinicPhone.trim() || null,
        qualification: parsed.data.qualification.trim(),
        registrationNumber: parsed.data.registrationNumber.trim(),
        signature: parsed.data.signature.trim(),
      },
      select: { id: true, name: true, email: true, clinicName: true },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not register doctor.";
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message } },
      { status: 500 }
    );
  }
}
