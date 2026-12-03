export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export class EmailNotConfiguredError extends Error {
  constructor() {
    super('No email provider is configured (EMAIL_PROVIDER=none)');
    this.name = 'EmailNotConfiguredError';
  }
}

/**
 * Port for outbound email. The abstract class doubles as the Nest DI token. Implementations:
 *   - SmtpEmailProvider  (EMAIL_PROVIDER=smtp)
 *   - DisabledEmailProvider (EMAIL_PROVIDER=none, default) - refuses to send, never pretends to.
 * Add API-based providers (SES, Postmark, …) by implementing this class and selecting it in EmailModule.
 */
export abstract class EmailProvider {
  /** False when no real delivery channel exists. */
  abstract readonly configured: boolean;
  abstract send(message: EmailMessage): Promise<void>;
}
