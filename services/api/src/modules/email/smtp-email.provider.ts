import nodemailer, { type Transporter } from 'nodemailer';
import { EmailProvider, type EmailMessage } from './email-provider.js';

export interface SmtpOptions {
  host: string;
  port: number;
  /** true = implicit TLS (port 465). false = plain, upgraded with STARTTLS when offered. */
  secure: boolean;
  user?: string;
  password?: string;
  from: string;
}

export class SmtpEmailProvider extends EmailProvider {
  readonly configured = true;
  private readonly transport: Transporter;

  constructor(private readonly options: SmtpOptions) {
    super();
    this.transport = nodemailer.createTransport({
      host: options.host,
      port: options.port,
      secure: options.secure,
      auth: options.user ? { user: options.user, pass: options.password } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transport.sendMail({
      from: this.options.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  }
}
