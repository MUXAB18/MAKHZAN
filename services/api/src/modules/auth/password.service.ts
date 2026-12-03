import { hash, verify } from '@node-rs/argon2';
import { Injectable } from '@nestjs/common';

/** Argon2id with the OWASP-recommended minimum (19 MiB, 2 iterations, 1 lane). Salt is generated per hash. */
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

@Injectable()
export class PasswordService {
  private dummyHash?: Promise<string>;

  hash(plain: string): Promise<string> {
    return hash(plain, OPTIONS);
  }

  /** False for a wrong password *or* a malformed stored hash; never throws. */
  async verify(storedHash: string, plain: string): Promise<boolean> {
    try {
      return await verify(storedHash, plain);
    } catch {
      return false;
    }
  }

  /**
   * Spends the same time as a real verification. Call when the account does not exist so response
   * time does not reveal which emails are registered.
   */
  async burn(plain: string): Promise<void> {
    this.dummyHash ??= hash('timing-equalisation-dummy', OPTIONS);
    await this.verify(await this.dummyHash, plain);
  }
}
