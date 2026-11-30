import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { PrescriptionContentSchema } from "@/lib/schemas/prescription";

/** Resolve a raw, patient-held token to only the immutable version it grants access to. */
export async function resolveApprovedShare(rawToken: string) {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(rawToken)) return null;
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const share = await db.shareLink.findFirst({
    where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
    include: {
      prescriptionVersion: true,
    },
  });
  if (!share || share.prescriptionVersion.approvedAt > new Date()) return null;
  // The share is pinned to its immutable approved version. A later doctor edit or
  // approval cannot silently change what this particular link represents.
  const parsed = PrescriptionContentSchema.safeParse(share.prescriptionVersion.contentJson);
  if (!parsed.success) return null;
  const { clinicianNotes: _privateNotes, ...patientSafeContent } = parsed.data;
  return {
    shareLinkId: share.id,
    prescriptionId: share.prescriptionId,
    prescriptionVersionId: share.prescriptionVersionId,
    expiresAt: share.expiresAt,
    content: patientSafeContent,
  };
}
