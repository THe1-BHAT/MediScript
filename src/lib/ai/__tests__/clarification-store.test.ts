import { describe, expect, it } from "vitest";
import {
  hasOpenFlagsForPrescription,
  listClarificationFlags,
  recordTeachBackFlags,
  resolveClarificationFlag,
} from "../clarification-store";

describe("clarification-store", () => {
  it("lists seeded open flag and resolves it", () => {
    const open = listClarificationFlags("open");
    expect(open.some((f) => f.flagId === "flg_demo_01")).toBe(true);

    const resolved = resolveClarificationFlag(
      "flg_demo_01",
      "Confirmed twice daily with caregiver."
    );
    expect(resolved?.resolvedAt).not.toBeNull();
    expect(resolved?.resolutionNote).toBe("Confirmed twice daily with caregiver.");
    expect(hasOpenFlagsForPrescription("rx_demo_01")).toBe(false);
  });

  it("records new clarification flags from teach-back mismatch", () => {
    const created = recordTeachBackFlags({
      prescriptionId: "rx_test_02",
      patientDisplayName: "Test Patient",
      language: "hi",
      result: {
        status: "needs_clarification",
        transcript: "I will take it before food.",
        items: [
          {
            field: "timing",
            approvedInstruction: "Take after food.",
            patientInterpretation: "I will take it before food.",
            confidence: 0.89,
          },
        ],
        requiresClinicianReview: true,
        patientMessage: "Please double-check timing.",
      },
    });

    expect(created).toHaveLength(1);
    expect(hasOpenFlagsForPrescription("rx_test_02")).toBe(true);
  });
});
