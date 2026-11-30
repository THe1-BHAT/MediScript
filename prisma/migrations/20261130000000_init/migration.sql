CREATE TYPE "UserRole" AS ENUM ('doctor', 'admin');
CREATE TYPE "PrescriptionStatus" AS ENUM ('draft', 'needs_review', 'approved', 'shared', 'clarification_open', 'resolved');
CREATE TYPE "TeachBackStatus" AS ENUM ('understood', 'needs_clarification', 'unable_to_assess');
CREATE TYPE "ArtifactType" AS ENUM ('pdf', 'audio');

CREATE TABLE "User" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "email" TEXT NOT NULL, "passwordHash" TEXT NOT NULL,
  "role" "UserRole" NOT NULL DEFAULT 'doctor', "clinicName" TEXT NOT NULL DEFAULT 'MediScript Demo Clinic',
  "clinicPhone" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Patient" (
  "id" TEXT NOT NULL, "displayName" TEXT NOT NULL, "age" INTEGER,
  "preferredLanguage" TEXT NOT NULL DEFAULT 'en', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Patient_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Consultation" (
  "id" TEXT NOT NULL, "doctorId" TEXT NOT NULL, "patientId" TEXT, "transcript" TEXT NOT NULL,
  "inputMode" TEXT NOT NULL DEFAULT 'wispr_flow', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Consultation_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Prescription" (
  "id" TEXT NOT NULL, "doctorId" TEXT NOT NULL, "patientId" TEXT, "consultationId" TEXT NOT NULL,
  "status" "PrescriptionStatus" NOT NULL DEFAULT 'draft', "currentDraftJson" JSONB NOT NULL,
  "uncertainFields" JSONB NOT NULL DEFAULT '[]', "approvedVersionId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Prescription_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "PrescriptionVersion" (
  "id" TEXT NOT NULL, "prescriptionId" TEXT NOT NULL, "versionNumber" INTEGER NOT NULL,
  "contentJson" JSONB NOT NULL, "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdById" TEXT NOT NULL, CONSTRAINT "PrescriptionVersion_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ShareLink" (
  "id" TEXT NOT NULL, "prescriptionId" TEXT NOT NULL, "prescriptionVersionId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL, "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ShareLink_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "TeachBackSession" (
  "id" TEXT NOT NULL, "prescriptionId" TEXT NOT NULL, "shareLinkId" TEXT NOT NULL,
  "status" "TeachBackStatus" NOT NULL, "language" TEXT NOT NULL, "transcript" TEXT NOT NULL,
  "resultJson" JSONB NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeachBackSession_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ClarificationFlag" (
  "id" TEXT NOT NULL, "prescriptionId" TEXT NOT NULL, "sessionId" TEXT, "field" TEXT NOT NULL,
  "approvedValue" TEXT NOT NULL, "patientValue" TEXT NOT NULL, "confidence" DOUBLE PRECISION,
  "resolutionNote" TEXT, "resolvedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ClarificationFlag_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Artifact" (
  "id" TEXT NOT NULL, "prescriptionVersionId" TEXT NOT NULL, "type" "ArtifactType" NOT NULL,
  "language" TEXT NOT NULL, "storageKey" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Artifact_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "AuditEvent" (
  "id" TEXT NOT NULL, "actorId" TEXT, "prescriptionId" TEXT, "action" TEXT NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "Consultation_doctorId_createdAt_idx" ON "Consultation"("doctorId", "createdAt");
CREATE UNIQUE INDEX "Prescription_consultationId_key" ON "Prescription"("consultationId");
CREATE UNIQUE INDEX "Prescription_approvedVersionId_key" ON "Prescription"("approvedVersionId");
CREATE INDEX "Prescription_doctorId_status_updatedAt_idx" ON "Prescription"("doctorId", "status", "updatedAt");
CREATE UNIQUE INDEX "PrescriptionVersion_prescriptionId_versionNumber_key" ON "PrescriptionVersion"("prescriptionId", "versionNumber");
CREATE INDEX "PrescriptionVersion_prescriptionId_approvedAt_idx" ON "PrescriptionVersion"("prescriptionId", "approvedAt");
CREATE UNIQUE INDEX "ShareLink_tokenHash_key" ON "ShareLink"("tokenHash");
CREATE INDEX "ShareLink_prescriptionId_revokedAt_expiresAt_idx" ON "ShareLink"("prescriptionId", "revokedAt", "expiresAt");
CREATE INDEX "TeachBackSession_prescriptionId_createdAt_idx" ON "TeachBackSession"("prescriptionId", "createdAt");
CREATE INDEX "ClarificationFlag_prescriptionId_resolvedAt_createdAt_idx" ON "ClarificationFlag"("prescriptionId", "resolvedAt", "createdAt");
CREATE UNIQUE INDEX "Artifact_prescriptionVersionId_type_language_key" ON "Artifact"("prescriptionVersionId", "type", "language");
CREATE INDEX "AuditEvent_prescriptionId_createdAt_idx" ON "AuditEvent"("prescriptionId", "createdAt");
CREATE INDEX "AuditEvent_actorId_createdAt_idx" ON "AuditEvent"("actorId", "createdAt");

ALTER TABLE "Consultation" ADD CONSTRAINT "Consultation_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Consultation" ADD CONSTRAINT "Consultation_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_consultationId_fkey" FOREIGN KEY ("consultationId") REFERENCES "Consultation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PrescriptionVersion" ADD CONSTRAINT "PrescriptionVersion_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "Prescription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PrescriptionVersion" ADD CONSTRAINT "PrescriptionVersion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_approvedVersionId_fkey" FOREIGN KEY ("approvedVersionId") REFERENCES "PrescriptionVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ShareLink" ADD CONSTRAINT "ShareLink_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "Prescription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ShareLink" ADD CONSTRAINT "ShareLink_prescriptionVersionId_fkey" FOREIGN KEY ("prescriptionVersionId") REFERENCES "PrescriptionVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TeachBackSession" ADD CONSTRAINT "TeachBackSession_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "Prescription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TeachBackSession" ADD CONSTRAINT "TeachBackSession_shareLinkId_fkey" FOREIGN KEY ("shareLinkId") REFERENCES "ShareLink"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ClarificationFlag" ADD CONSTRAINT "ClarificationFlag_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "Prescription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ClarificationFlag" ADD CONSTRAINT "ClarificationFlag_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TeachBackSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Artifact" ADD CONSTRAINT "Artifact_prescriptionVersionId_fkey" FOREIGN KEY ("prescriptionVersionId") REFERENCES "PrescriptionVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "Prescription"("id") ON DELETE SET NULL ON UPDATE CASCADE;
