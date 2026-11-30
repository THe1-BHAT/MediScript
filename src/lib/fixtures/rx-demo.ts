import type {
  ClarificationFlagRecord,
  PrescriptionContent,
} from "@/lib/schemas";

export const DEMO_CONSULTATION_TRANSCRIPT =
  "Patient Ramesh, 64 years old, prefers Kannada. Prescribe Paracetamol 500 mg, one tablet twice daily after food for 3 days. Also prescribe Cetirizine 10 mg, one tablet at night for 5 days. Precautions: avoid alcohol and avoid driving after Cetirizine. Follow up after 3 days.";

export const DEMO_APPROVED_PRESCRIPTION: PrescriptionContent = {
  patientId: "pat_demo_01",
  symptoms: "Fever and seasonal allergic rhinitis",
  symptomDuration: "2 days",
  medicalHistory: "No chronic conditions reported",
  allergies: [],
  diagnosis: "Acute viral upper respiratory symptoms",
  medications: [
    {
      name: "Paracetamol",
      strength: "500 mg",
      route: "oral",
      dose: "1 tablet",
      frequency: "twice daily",
      timing: "after food",
      duration: "3 days",
      instructions: "",
    },
    {
      name: "Cetirizine",
      strength: "10 mg",
      route: "oral",
      dose: "1 tablet",
      frequency: "once daily",
      timing: "at night",
      duration: "5 days",
      instructions: "May cause drowsiness",
    },
  ],
  precautions: ["Avoid alcohol", "Avoid driving after Cetirizine"],
  followUp: "Review after 3 days",
};

export const DEMO_CLARIFICATION_FLAGS: ClarificationFlagRecord[] = [
  {
    flagId: "flg_demo_01",
    prescriptionId: "rx_demo_01",
    patientDisplayName: "Ramesh K.",
    field: "frequency",
    approvedValue: "Paracetamol 500 mg: Take 1 tablet twice daily after food for 3 days.",
    patientValue: "I will take Paracetamol once at night for 3 days.",
    confidence: 0.91,
    teachBackLanguage: "kn",
    resolutionNote: null,
    createdAt: "2026-11-30T07:05:00.000Z",
    resolvedAt: null,
  },
];
