import { describe, expect, it } from "vitest";
import { simplifyAndTranslate } from "@/lib/ai/translator";
import { DEMO_APPROVED_PRESCRIPTION } from "@/lib/fixtures/rx-demo";
import { generatePrescriptionPdf } from "@/lib/pdf/prescription-pdf";
import { generatePatientQrDataUrl } from "@/lib/qr/generate-qr";
import { resolveApprovedPrescriptionByToken } from "../patient-service";

describe("patient service, PDF, and QR artifacts", () => {
  it("resolves valid demo token and rejects expired/revoked tokens", async () => {
    const valid = await resolveApprovedPrescriptionByToken("demo-token");
    expect(valid?.prescriptionVersionId).toBe("ver_demo_01");

    expect(await resolveApprovedPrescriptionByToken("expired")).toBeNull();
    expect(await resolveApprovedPrescriptionByToken("revoked")).toBeNull();
  });

  it("generates a scannable QR data URL", async () => {
    const qr = await generatePatientQrDataUrl("https://mediscript.example/p/demo");
    expect(qr.startsWith("data:image/png;base64,")).toBe(true);
  });

  it("generates a valid PDF buffer from approved prescription", async () => {
    const localized = await simplifyAndTranslate(DEMO_APPROVED_PRESCRIPTION, "en");
    const qr = await generatePatientQrDataUrl("https://mediscript.example/p/demo");
    const pdf = await generatePrescriptionPdf({
      doctorName: "Dr. Ananya Rao",
      clinicName: "Bengaluru Community Clinic",
      clinicPhone: "+91-80-0000-0000",
      approvedAt: "2026-11-30T06:50:00.000Z",
      localized,
      qrDataUrl: qr,
    });

    expect(pdf.subarray(0, 4).toString("ascii")).toBe("%PDF");
  });
});
