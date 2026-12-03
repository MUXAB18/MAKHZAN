import type { BusinessDocument } from '@makhzan/database';
import type { BusinessDocumentView } from '@makhzan/shared';

/** Public document shape: `storageKey` and checksum are internal and never returned. */
export const toDocumentView = (d: BusinessDocument): BusinessDocumentView => ({
  id: d.id,
  businessId: d.businessId,
  documentType: d.type,
  fileName: d.fileName,
  mimeType: d.mimeType,
  sizeBytes: d.sizeBytes,
  verificationStatus: d.status,
  rejectionReason: d.rejectionReason,
  issuedAt: d.issuedAt?.toISOString() ?? null,
  expiresAt: d.expiresAt?.toISOString() ?? null,
  uploadedAt: d.createdAt.toISOString(),
  reviewedAt: d.reviewedAt?.toISOString() ?? null,
});
