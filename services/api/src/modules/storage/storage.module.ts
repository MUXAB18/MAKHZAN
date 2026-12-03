import { Global, Module } from '@nestjs/common';
import { StorageProvider } from './storage-provider.js';
import { UnconfiguredStorageProvider } from './unconfigured-storage.provider.js';

/** Binds the storage port. Swap `useClass` for the real provider in the storage phase. */
@Global()
@Module({
  providers: [{ provide: StorageProvider, useClass: UnconfiguredStorageProvider }],
  exports: [StorageProvider],
})
export class StorageModule {}
