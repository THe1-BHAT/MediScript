import PDFDocument from "pdfkit";
import type { LocalizedPrescription } from "@/lib/ai/translator";

export interface PrescriptionPdfInput {
  doctorName: string;
  qualification?: string | null;
  registrationNumber?: string | null;
  signature?: string | null;
  clinicName: string;
  clinicPhone: string;
  patientName?: string;
  patientAge?: number | null;
  symptoms?: string[];
  symptomDuration?: string;
  diagnosis?: string;
  approvedAt: string;
  localized: LocalizedPrescription;
  qrDataUrl?: string;
}

/**
 * Generates a clean, hospital-formatted PDF derived strictly from an approved prescription.
 * Never includes clinicianNotes or unapproved draft metadata.
 */
export async function generatePrescriptionPdf(
  input: PrescriptionPdfInput
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Hospital & Doctor Header
    doc
      .fillColor("#0F766E")
      .fontSize(20)
      .text(input.clinicName.toUpperCase(), { align: "left" });

    const docLine = [
      input.doctorName,
      input.qualification,
      input.registrationNumber ? `Reg: ${input.registrationNumber}` : null,
    ]
      .filter(Boolean)
      .join(" | ");
    doc.fillColor("#1E3A5F").fontSize(11).text(docLine);
    doc
      .fillColor("#475569")
      .fontSize(10)
      .text(
        `Clinic Phone: ${input.clinicPhone} · Date: ${new Date(input.approvedAt).toLocaleDateString("en-IN")}`
      );
    doc.moveDown(0.8);

    doc
      .moveTo(48, doc.y)
      .lineTo(547, doc.y)
      .strokeColor("#CBD5E1")
      .stroke();
    doc.moveDown(0.8);

    // Patient Details
    doc.fillColor("#1E3A5F").fontSize(13).text("PATIENT PRESCRIPTION");
    doc.moveDown(0.3);
    doc
      .fillColor("#1E293B")
      .fontSize(11)
      .text(
        `Patient: ${input.patientName || "Patient"}${input.patientAge ? ` · Age: ${input.patientAge} years` : ""}`
      );

    if (input.symptoms && input.symptoms.length > 0) {
      doc.moveDown(0.6);
      doc.fillColor("#1E3A5F").fontSize(12).text("Symptoms");
      doc
        .fillColor("#1E293B")
        .fontSize(11)
        .text(
          `${input.symptoms.join(", ")}${input.symptomDuration ? ` (${input.symptomDuration})` : ""}`
        );
    }

    if (input.diagnosis) {
      doc.moveDown(0.5);
      doc.fillColor("#1E3A5F").fontSize(12).text("Diagnosis");
      doc.fillColor("#1E293B").fontSize(11).text(input.diagnosis);
    }

    // Medications
    doc.moveDown(0.8);
    doc.fillColor("#1E3A5F").fontSize(13).text("Medication");
    doc.moveDown(0.4);

    input.localized.medications.forEach((med, idx) => {
      doc
        .fillColor("#0F766E")
        .fontSize(12)
        .text(
          `${idx + 1}. ${med.name}${med.strength ? ` (${med.strength})` : ""}`
        );
      doc.fillColor("#1E293B").fontSize(11).text(`   ${med.plainInstruction}`);
      doc.moveDown(0.35);
    });

    if (input.localized.precautions.length > 0) {
      doc.moveDown(0.4);
      doc.fillColor("#1E3A5F").fontSize(12).text("Important Precautions");
      doc.moveDown(0.25);
      for (const item of input.localized.precautions) {
        doc.fillColor("#1E293B").fontSize(11).text(`• ${item}`);
      }
    }

    if (input.localized.followUp) {
      doc.moveDown(0.6);
      doc.fillColor("#1E3A5F").fontSize(12).text("Follow-Up");
      doc.fillColor("#1E293B").fontSize(11).text(input.localized.followUp);
    }

    doc.moveDown(1.2);
    doc
      .fillColor("#1E3A5F")
      .fontSize(11)
      .text(`Doctor's Signature: ${input.signature || input.doctorName}`);

    if (input.qrDataUrl) {
      const base64 = input.qrDataUrl.split(",")[1];
      if (base64) {
        doc.moveDown(0.8);
        doc
          .fillColor("#475569")
          .fontSize(9)
          .text("Scan QR code to listen to audio instructions:");
        doc.image(Buffer.from(base64, "base64"), { width: 90 });
      }
    }

    doc.moveDown(1);
    doc
      .fillColor("#64748B")
      .fontSize(9)
      .text(
        "Generated from your doctor-approved prescription. Contact your clinic if anything is unclear."
      );

    doc.end();
  });
}
