import { NextResponse } from "next/server";
import {
  hasOpenFlagsForPrescription,
  resolveClarificationFlag,
} from "@/lib/ai/clarification-store";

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

  const resolved = resolveClarificationFlag(id, resolutionNote);
  if (!resolved) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Clarification flag not found." } },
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
