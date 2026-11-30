import { DEMO_CLARIFICATION_FLAGS } from "@/lib/fixtures/rx-demo";
import type {
  ClarificationFlagRecord,
  LanguageCode,
  TeachBackResult,
} from "@/lib/schemas";

/**
 * In-memory clarification queue store seeded with demo data.
 * Replace internals with Teammate 2's PostgreSQL queries when DB is wired.
 */
const flags: ClarificationFlagRecord[] = [...DEMO_CLARIFICATION_FLAGS];

export function listClarificationFlags(
  status: "open" | "resolved" | "all" = "open"
): ClarificationFlagRecord[] {
  const sorted = [...flags].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  if (status === "open") return sorted.filter((f) => f.resolvedAt === null);
  if (status === "resolved") return sorted.filter((f) => f.resolvedAt !== null);
  return sorted;
}

export function recordTeachBackFlags(params: {
  prescriptionId: string;
  patientDisplayName: string;
  language: LanguageCode;
  result: TeachBackResult;
}): ClarificationFlagRecord[] {
  if (!params.result.requiresClinicianReview) {
    return [];
  }

  const now = new Date().toISOString();
  const created: ClarificationFlagRecord[] = [];

  if (params.result.items.length > 0) {
    for (const item of params.result.items) {
      const record: ClarificationFlagRecord = {
        flagId: `flg_${crypto.randomUUID().slice(0, 8)}`,
        prescriptionId: params.prescriptionId,
        patientDisplayName: params.patientDisplayName,
        field: item.field,
        approvedValue: item.approvedInstruction,
        patientValue: item.patientInterpretation,
        confidence: item.confidence,
        teachBackLanguage: params.language,
        resolutionNote: null,
        createdAt: now,
        resolvedAt: null,
      };
      flags.push(record);
      created.push(record);
    }
  } else if (params.result.status === "unable_to_assess") {
    const record: ClarificationFlagRecord = {
      flagId: `flg_${crypto.randomUUID().slice(0, 8)}`,
      prescriptionId: params.prescriptionId,
      patientDisplayName: params.patientDisplayName,
      field: "general",
      approvedValue: "Unable to assess patient teach-back automatically.",
      patientValue: params.result.transcript || "(Audio unclear or silent)",
      confidence: null,
      teachBackLanguage: params.language,
      resolutionNote: null,
      createdAt: now,
      resolvedAt: null,
    };
    flags.push(record);
    created.push(record);
  }

  return created;
}

export function resolveClarificationFlag(
  flagId: string,
  resolutionNote: string
): ClarificationFlagRecord | null {
  const target = flags.find((f) => f.flagId === flagId);
  if (!target) return null;

  target.resolvedAt = new Date().toISOString();
  target.resolutionNote = resolutionNote.trim() || null;
  return target;
}

export function hasOpenFlagsForPrescription(prescriptionId: string): boolean {
  return flags.some(
    (f) => f.prescriptionId === prescriptionId && f.resolvedAt === null
  );
}
