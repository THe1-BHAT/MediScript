import { NextResponse } from "next/server";
import { listClarificationFlags } from "@/lib/ai/clarification-store";
import { requireDoctor } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { LanguageCodeSchema } from "@/lib/schemas";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawStatus = searchParams.get("status");
  const status =
    rawStatus === "resolved" || rawStatus === "all" ? rawStatus : "open";

  try {
    const doctor = await requireDoctor();
    if (!doctor) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } },
        { status: 401 }
      );
    }

    const whereClause =
      status === "open"
        ? { prescription: { doctorId: doctor.id }, resolvedAt: null }
        : status === "resolved"
          ? { prescription: { doctorId: doctor.id }, resolvedAt: { not: null } }
          : { prescription: { doctorId: doctor.id } };

    const rows = await db.clarificationFlag.findMany({
      where: whereClause,
      include: {
        prescription: {
          select: { patient: { select: { displayName: true } } },
        },
        session: { select: { language: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      items: rows.map((row) => {
        const parsedLang = LanguageCodeSchema.safeParse(row.session?.language);
        return {
          flagId: row.id,
          prescriptionId: row.prescriptionId,
          patientDisplayName:
            row.prescription.patient?.displayName ?? "Demo patient",
          field: row.field,
          approvedValue: row.approvedValue,
          patientValue: row.patientValue,
          confidence: row.confidence,
          teachBackLanguage: parsedLang.success ? parsedLang.data : "en",
          resolutionNote: row.resolutionNote,
          createdAt: row.createdAt.toISOString(),
          resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
        };
      }),
    });
  } catch {
    // Fallback to in-memory demo store when PostgreSQL is not running
    return NextResponse.json({
      items: listClarificationFlags(status),
    });
  }
}
