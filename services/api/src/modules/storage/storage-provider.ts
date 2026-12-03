/**
 * Port for object storage (S3, GCS, R2, …). Document FILES never go into PostgreSQL: the database
 * only keeps the metadata and the opaque `storageKey` this port generates. A real implementation
 * (signed upload/download URLs, virus scanning, retention) arrives in a later phase and is bound
 * to this token in StorageModule without touching the callers.
 */
export interface UploadTarget {
  url: string;
  /** Headers the client must send with the upload. */
  headers: Record<string, string>;
  expiresAt: Date;
}

export abstract class StorageProvider {
  /** Builds the object key for a new document of a business. The key is server-generated, never client-supplied. */
  abstract createObjectKey(scope: { businessId: string }, fileName: string): string;

  /** Presigned upload target for a key previously returned by `createObjectKey`. */
  abstract createUploadTarget(
    key: string,
    mimeType: string,
    sizeBytes: number,
  ): Promise<UploadTarget>;
}
