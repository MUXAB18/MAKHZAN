import { randomUUID } from 'node:crypto';
import { ApiErrorCode } from '@makhzan/shared';
import { Injectable } from '@nestjs/common';
import { ApiException } from '../../common/errors/api-exception.js';
import { StorageProvider, type UploadTarget } from './storage-provider.js';

/** Safe object-key segment: ASCII letters, digits, dot, dash, underscore only. */
export function safeKeySegment(fileName: string): string {
  const cleaned = fileName
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^[._-]+/, '')
    .slice(-100);
  return cleaned || 'file';
}

/**
 * Phase 6 placeholder: generates correct keys (so metadata can be registered) but cannot hand out
 * upload URLs yet, and says so instead of pretending.
 */
@Injectable()
export class UnconfiguredStorageProvider extends StorageProvider {
  createObjectKey({ businessId }: { businessId: string }, fileName: string): string {
    return `businesses/${businessId}/documents/${randomUUID()}-${safeKeySegment(fileName)}`;
  }

  createUploadTarget(): Promise<UploadTarget> {
    return Promise.reject(
      new ApiException(
        501,
        ApiErrorCode.INTERNAL_ERROR,
        'File storage is not configured yet; only document metadata can be registered',
      ),
    );
  }
}
