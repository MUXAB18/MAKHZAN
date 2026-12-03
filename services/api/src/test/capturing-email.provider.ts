import { EmailProvider, type EmailMessage } from '../modules/email/email-provider.js';

/** Test double: records outgoing mail so tests can read the links a real user would receive. */
export class CapturingEmailProvider extends EmailProvider {
  readonly configured = true;
  readonly sent: EmailMessage[] = [];
  failWith: Error | null = null;

  async send(message: EmailMessage): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.sent.push(message);
  }

  to(address: string): EmailMessage[] {
    return this.sent.filter((m) => m.to === address);
  }

  /** The `token` query parameter from the most recent email to `address`. */
  latestToken(address: string): string {
    const message = this.to(address).at(-1);
    const token = /token=([A-Za-z0-9_-]+)/.exec(message?.text ?? '')?.[1];
    if (!token) throw new Error(`No token email captured for ${address}`);
    return token;
  }
}
