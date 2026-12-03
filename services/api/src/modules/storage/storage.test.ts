import { describe, expect, it } from 'vitest';
import { safeKeySegment, UnconfiguredStorageProvider } from './unconfigured-storage.provider.js';

describe('UnconfiguredStorageProvider', () => {
  const provider = new UnconfiguredStorageProvider();
  const businessId = '0197d0b8-1111-7000-8000-000000000001';

  it('generates unique, namespaced, sanitised object keys', () => {
    const a = provider.createObjectKey({ businessId }, 'Tax Certificate (final).pdf');
    const b = provider.createObjectKey({ businessId }, 'Tax Certificate (final).pdf');
    expect(a).toMatch(
      new RegExp(`^businesses/${businessId}/documents/[0-9a-f-]{36}-Tax_Certificate_final_\\.pdf$`),
    );
    expect(a).not.toBe(b);
  });

  it('never lets a file name escape its folder', () => {
    for (const name of ['../../etc/passwd', '..\\..\\win.ini', '/abs/path.pdf', '....', '']) {
      const key = provider.createObjectKey({ businessId }, name);
      expect(key.startsWith(`businesses/${businessId}/documents/`)).toBe(true);
      expect(key.slice(`businesses/${businessId}/documents/`.length)).not.toMatch(/[\\/]/);
      expect(key).not.toContain('..');
    }
    expect(safeKeySegment('é.pdf')).toBe('e.pdf');
  });

  it('refuses to create upload targets until a real provider is configured', async () => {
    await expect(provider.createUploadTarget()).rejects.toMatchObject({ status: 501 });
  });
});
