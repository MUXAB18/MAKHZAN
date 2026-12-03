import { SMTPServer } from 'smtp-server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';
import type { AppConfigService } from '../../config/app-config.service.js';
import { AuthMailer } from '../auth/auth-mailer.service.js';
import { DisabledEmailProvider } from './disabled-email.provider.js';
import { EmailNotConfiguredError } from './email-provider.js';
import { passwordResetEmail, verificationEmail } from './email-templates.js';
import { SmtpEmailProvider } from './smtp-email.provider.js';
import { CapturingEmailProvider } from '../../test/capturing-email.provider.js';

const config = (): AppConfigService =>
  ({
    get: (key: string) =>
      ({
        APP_BASE_URL: 'https://makhzan.example',
        EMAIL_VERIFICATION_TTL_HOURS: 24,
        PASSWORD_RESET_TTL_MINUTES: 60,
      })[key],
  }) as unknown as AppConfigService;

describe('email templates', () => {
  it('escapes HTML in user-controlled names and includes the link in both bodies', () => {
    const mail = verificationEmail({
      fullName: '<script>alert(1)</script>',
      url: 'https://x.test/verify?token=abc',
      ttlHours: 24,
    });
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).toContain('&lt;script&gt;');
    expect(mail.text).toContain('https://x.test/verify?token=abc');
    expect(mail.html).toContain('https://x.test/verify?token=abc');
    expect(
      passwordResetEmail({ fullName: 'A', url: 'https://x.test/r?token=t', ttlMinutes: 60 }).text,
    ).toContain('expires in 60 minutes');
  });
});

describe('AuthMailer', () => {
  const user = { id: 'u1', email: 'a@example.test', fullName: 'Ali' };

  it('builds links from APP_BASE_URL and url-encodes the token', async () => {
    const provider = new CapturingEmailProvider();
    await new AuthMailer(provider, config()).sendVerification(user, 'tok_en-123');
    expect(provider.sent[0]?.text).toContain(
      'https://makhzan.example/verify-email?token=tok_en-123',
    );
    await new AuthMailer(provider, config()).sendPasswordReset(user, 'rst-456');
    expect(provider.sent[1]?.text).toContain(
      'https://makhzan.example/reset-password?token=rst-456',
    );
  });

  it('returns false instead of throwing when no provider is configured, and never logs the token', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const sent = await new AuthMailer(new DisabledEmailProvider(), config()).sendVerification(
      user,
      'SECRET-TOKEN-VALUE',
    );
    expect(sent).toBe(false);
    const logged = warn.mock.calls.flat().join(' ');
    expect(logged).toContain('EMAIL_PROVIDER=none');
    expect(logged).not.toContain('SECRET-TOKEN-VALUE');
    expect(logged).not.toContain(user.email);
    warn.mockRestore();
  });

  it('swallows provider failures (a mail outage must not break the request)', async () => {
    const provider = new CapturingEmailProvider();
    provider.failWith = new Error('connection refused');
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    expect(await new AuthMailer(provider, config()).sendPasswordReset(user, 'tok')).toBe(false);
    warn.mockRestore();
  });
});

describe('DisabledEmailProvider', () => {
  it('fails loudly rather than pretending to deliver', async () => {
    const provider = new DisabledEmailProvider();
    expect(provider.configured).toBe(false);
    await expect(
      provider.send({ to: 'a@b.co', subject: 's', text: 't', html: 'h' }),
    ).rejects.toBeInstanceOf(EmailNotConfiguredError);
  });
});

describe('SmtpEmailProvider (against a local SMTP server)', () => {
  let server: SMTPServer;
  let port: number;
  const received: string[] = [];

  beforeAll(async () => {
    server = new SMTPServer({
      authOptional: true,
      disabledCommands: ['STARTTLS'],
      onData(stream, _session, callback) {
        const chunks: Buffer[] = [];
        stream.on('data', (chunk: Buffer) => chunks.push(chunk));
        stream.on('end', () => {
          received.push(Buffer.concat(chunks).toString('utf8'));
          callback();
        });
      },
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = (server.server.address() as { port: number }).port;
  });
  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('delivers a real message over SMTP with from/to/subject and both bodies', async () => {
    const provider = new SmtpEmailProvider({
      host: '127.0.0.1',
      port,
      secure: false,
      from: 'Makhzan <no-reply@makhzan.example>',
    });
    expect(provider.configured).toBe(true);
    await provider.send({
      to: 'buyer@example.test',
      subject: 'Hello Makhzan',
      text: 'plain body https://x.test?token=abc',
      html: '<p>html body</p>',
    });

    expect(received).toHaveLength(1);
    const raw = received[0] ?? '';
    expect(raw).toMatch(/From: .*no-reply@makhzan\.example/);
    expect(raw).toMatch(/To: buyer@example\.test/);
    expect(raw).toMatch(/Subject: Hello Makhzan/);
    expect(raw).toContain('plain body https://x.test?token=abc');
    expect(raw).toContain('<p>html body</p>');
  });

  it('rejects when the server is unreachable', async () => {
    const provider = new SmtpEmailProvider({
      host: '127.0.0.1',
      port: 1,
      secure: false,
      from: 'a@b.co',
    });
    await expect(
      provider.send({ to: 'a@b.co', subject: 's', text: 't', html: 'h' }),
    ).rejects.toThrow();
  });
});
