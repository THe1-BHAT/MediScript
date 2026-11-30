import QRCode from "qrcode";

/**
 * Generates a scannable QR code PNG data URL for a patient share link.
 */
export async function generatePatientQrDataUrl(
  patientUrl: string
): Promise<string> {
  return QRCode.toDataURL(patientUrl, {
    width: 280,
    margin: 2,
    color: {
      dark: "#1E3A5F",
      light: "#FFFFFF",
    },
  });
}
