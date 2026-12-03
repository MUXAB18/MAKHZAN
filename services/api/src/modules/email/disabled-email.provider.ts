import { EmailNotConfiguredError, EmailProvider, type EmailMessage } from './email-provider.js';

/** Used when EMAIL_PROVIDER=none. Sending is an explicit error, not a silent success. */
export class DisabledEmailProvider extends EmailProvider {
  readonly configured = false;

  send(_message: EmailMessage): Promise<void> {
    return Promise.reject(new EmailNotConfiguredError());
  }
}
