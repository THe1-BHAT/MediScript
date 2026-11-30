import { NextResponse } from "next/server";
import {
  hasOpenFlagsForPrescription,
  resolveClarificationFlag,
} from "@/lib/ai/clarification-store";
import { requireDoctor } from "@/lib/auth-guard";
import { db } from "@/lib/db";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let resolutionNote = "";

  try {
    const body = (await request.json()) as { resolutionNote?: string };
    resolutionNote = body.resolutionNote || "";
  } catch {
    // Allow empty body
  }

  try {
    const doctor = await requireDoctor();
    if (!doctor) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Sign in as a clinician." } },
        { status: 401 }
      );
    }

    const existing = await db.clarificationFlag.findFirst({
      where: { id, prescription: { doctorId: doctor.id } },
      select: { id: true, prescriptionId: true },
    });

    if (!existing) {
      return NextResponse.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "Clarification flag not found.",
          },
        },
        { status: 404 }
      );
    }

    const result = await db.$transaction(async (tx) => {
      const updated = await tx.clarificationFlag.update({
        where: { id: existing.id },
        data: {
          resolvedAt: new Date(),
          resolutionNote: resolutionNote.trim() || null,
        },
      });

      const remainingOpen = await tx.clarificationFlag.count({
        where: { prescriptionId: existing.prescriptionId, resolvedAt: null },
      });

      const nextStatus =
        remainingOpen > 0 ? "clarification_open" : "resolved";

      await tx.prescription.update({
        where: { id: existing.prescriptionId },
        data: { status: nextStatus },
      });

      await tx.auditEvent.create({
        data: {
          actorId: doctor.id,
          prescriptionId: existing.prescriptionId,
          action: "flag_resolved",
          metadata: { flagId: existing.id, nextStatus },
        },
      });

      return { updated, nextStatus };
    });

    return NextResponse.json({
      flagId: result.updated.id,
      resolvedAt: result.updated.resolvedAt?.toISOString() ?? null,
      prescriptionStatus: result.nextStatus,
    });
  } catch {
    // Fallback to in-memory demo store when PostgreSQL is not running
    const resolved = resolveClarificationFlag(id, resolutionNote);
    if (!resolved) {
      return NextResponse.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "Clarification flag not found.",
          },
        },
        { status: 404 }
      );
    }

    const stillOpen = hasOpenFlagsForPrescription(resolved.prescriptionId);
    return NextResponse.json({
      flagId: resolved.flagId,
      resolvedAt: resolved.resolvedAt,
      prescriptionStatus: stillOpen ? "clarification_open" : "resolved",
    });
  }
}
