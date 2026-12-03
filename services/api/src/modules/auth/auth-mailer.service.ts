import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service.js';
import { EmailNotConfiguredError, EmailProvider } from '../email/email-provider.js';
import { passwordResetEmail, verificationEmail } from '../email/email-templates.js';

interface Recipient {
  id: string;
  email: string;
  fullName: string;
}

/**
 * Builds and sends the account emails. Failures never propagate to the HTTP caller (a mail
 * outage must not break registration or leak account existence) and the token is never logged.
 */
@Injectable()
export class AuthMailer {
  private readonly logger = new Logger(AuthMailer.name);

  constructor(
    private readonly provider: EmailProvider,
    private readonly config: AppConfigService,
  ) {}

  sendVerification(user: Recipient, token: string): Promise<boolean> {
    const url = `${this.config.get('APP_BASE_URL')}/verify-email?token=${encodeURIComponent(token)}`;
    const template = verificationEmail({
      fullName: user.fullName,
      url,
      ttlHours: this.config.get('EMAIL_VERIFICATION_TTL_HOURS'),
    });
    return this.deliver(user, 'verification', template);
  }

  sendPasswordReset(user: Recipient, token: string): Promise<boolean> {
    const url = `${this.config.get('APP_BASE_URL')}/reset-password?token=${encodeURIComponent(token)}`;
    const template = passwordResetEmail({
      fullName: user.fullName,
      url,
      ttlMinutes: this.config.get('PASSWORD_RESET_TTL_MINUTES'),
    });
    return this.deliver(user, 'password-reset', template);
  }

  private async deliver(
    user: Recipient,
    kind: string,
    template: { subject: string; text: string; html: string },
  ): Promise<boolean> {
    try {
      await this.provider.send({ to: user.email, ...template });
      return true;
    } catch (error) {
      const reason =
        error instanceof EmailNotConfiguredError
          ? 'no email provider configured (EMAIL_PROVIDER=none)'
          : error instanceof Error
            ? error.message
            : 'unknown error';
      this.logger.warn(`Could not send ${kind} email to user ${user.id}: ${reason}`);
      return false;
    }
  }
}
