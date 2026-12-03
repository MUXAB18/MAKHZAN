import { describe, expect, it } from 'vitest';
import { PasswordService } from './password.service.js';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('hashes with Argon2id, uses a unique salt, and never contains the plaintext', async () => {
    const [a, b] = await Promise.all([
      service.hash('s3cret-passphrase'),
      service.hash('s3cret-passphrase'),
    ]);
    expect(a).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(a).not.toBe(b);
    expect(a).not.toContain('s3cret');
  });

  it('verifies correct passwords and rejects wrong ones', async () => {
    const hash = await service.hash('s3cret-passphrase');
    expect(await service.verify(hash, 's3cret-passphrase')).toBe(true);
    expect(await service.verify(hash, 's3cret-passphrasE')).toBe(false);
  });

  it('treats a malformed stored hash as a failed verification instead of throwing', async () => {
    expect(await service.verify('not-a-hash', 'anything')).toBe(false);
  });

  it('burn() completes without throwing (timing equalisation for unknown accounts)', async () => {
    await expect(service.burn('whatever')).resolves.toBeUndefined();
  });
});
