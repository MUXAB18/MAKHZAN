import { Global, Logger, Module } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service.js';
import { DisabledEmailProvider } from './disabled-email.provider.js';
import { EmailProvider } from './email-provider.js';
import { SmtpEmailProvider } from './smtp-email.provider.js';

@Global()
@Module({
  providers: [
    {
      provide: EmailProvider,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService): EmailProvider => {
        if (config.get('EMAIL_PROVIDER') === 'smtp') {
          const port = config.get('SMTP_PORT') as number;
          return new SmtpEmailProvider({
            host: config.get('SMTP_HOST') as string,
            port,
            secure: config.get('SMTP_SECURE') ?? port === 465,
            user: config.get('SMTP_USER'),
            password: config.get('SMTP_PASSWORD'),
            from: config.get('EMAIL_FROM') as string,
          });
        }
        new Logger('EmailModule').warn(
          'EMAIL_PROVIDER=none: verification and password-reset emails will NOT be delivered. Configure SMTP (see docs/API.md).',
        );
        return new DisabledEmailProvider();
      },
    },
  ],
  exports: [EmailProvider],
})
export class EmailModule {}
