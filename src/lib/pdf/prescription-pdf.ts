import PDFDocument from "pdfkit";
import type { LocalizedPrescription } from "@/lib/ai/translator";

export interface PrescriptionPdfInput {
  doctorName: string;
  clinicName: string;
  clinicPhone: string;
  approvedAt: string;
  localized: LocalizedPrescription;
  qrDataUrl?: string;
}

/**
 * Generates a clean, patient-friendly PDF derived strictly from an approved prescription.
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

    // Header
    doc
      .fillColor("#0F766E")
      .fontSize(20)
      .text("MediScript AI — Patient Care Plan", { align: "left" });
    doc
      .fillColor("#1E3A5F")
      .fontSize(11)
      .text(
        `${input.clinicName} · ${input.doctorName} · Clinic Phone: ${input.clinicPhone}`
      );
    doc
      .fillColor("#475569")
      .fontSize(10)
      .text(`Approved: ${new Date(input.approvedAt).toLocaleString("en-IN")}`);
    doc.moveDown(1);

    // Divider
    doc
      .moveTo(48, doc.y)
      .lineTo(547, doc.y)
      .strokeColor("#CBD5E1")
      .stroke();
    doc.moveDown(1);

    // Medications
    doc.fillColor("#1E3A5F").fontSize(14).text("Your Medicines");
    doc.moveDown(0.5);

    input.localized.medications.forEach((med, idx) => {
      doc
        .fillColor("#0F766E")
        .fontSize(12)
        .text(`${idx + 1}. ${med.name}${med.strength ? ` (${med.strength})` : ""}`);
      doc.fillColor("#1E293B").fontSize(11).text(`   ${med.plainInstruction}`);
      doc.moveDown(0.4);
    });

    if (input.localized.precautions.length > 0) {
      doc.moveDown(0.5);
      doc.fillColor("#1E3A5F").fontSize(14).text("Important Precautions");
      doc.moveDown(0.4);
      for (const item of input.localized.precautions) {
        doc.fillColor("#1E293B").fontSize(11).text(`• ${item}`);
      }
    }

    if (input.localized.followUp) {
      doc.moveDown(0.8);
      doc.fillColor("#1E3A5F").fontSize(14).text("Follow-Up");
      doc.moveDown(0.3);
      doc.fillColor("#1E293B").fontSize(11).text(input.localized.followUp);
    }

    if (input.qrDataUrl) {
      const base64 = input.qrDataUrl.split(",")[1];
      if (base64) {
        doc.moveDown(1.2);
        doc
          .fillColor("#475569")
          .fontSize(10)
          .text("Scan QR code to listen to audio instructions:");
        doc.image(Buffer.from(base64, "base64"), { width: 100 });
      }
    }

    doc.moveDown(1.5);
    doc
      .fillColor("#64748B")
      .fontSize(9)
      .text(
        "Generated from your doctor-approved prescription. Contact your clinic if anything is unclear."
      );

    doc.end();
  });
}
