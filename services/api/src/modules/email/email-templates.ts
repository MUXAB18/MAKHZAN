import type { EmailMessage } from './email-provider.js';

type Template = Omit<EmailMessage, 'to'>;

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

function layout(
  heading: string,
  intro: string,
  url: string,
  action: string,
  footer: string,
): string {
  return `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;color:#0f172a">
<h2 style="color:#064e3b">${escapeHtml(heading)}</h2>
<p>${intro}</p>
<p><a href="${escapeHtml(url)}" style="display:inline-block;background:#059669;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">${escapeHtml(action)}</a></p>
<p style="font-size:13px;color:#475569">If the button does not work, copy this link into your browser:<br>${escapeHtml(url)}</p>
<p style="font-size:13px;color:#475569">${escapeHtml(footer)}</p></div>`;
}

export function verificationEmail(args: {
  fullName: string;
  url: string;
  ttlHours: number;
}): Template {
  const footer = `This link expires in ${args.ttlHours} hours. If you did not create a Makhzan account, ignore this email.`;
  return {
    subject: 'Verify your Makhzan email address',
    text: `Hello ${args.fullName},\n\nConfirm your email address to activate your Makhzan account:\n${args.url}\n\n${footer}\n`,
    html: layout(
      'Verify your email',
      `Hello ${escapeHtml(args.fullName)}, confirm your email address to activate your Makhzan account.`,
      args.url,
      'Verify email',
      footer,
    ),
  };
}

export function passwordResetEmail(args: {
  fullName: string;
  url: string;
  ttlMinutes: number;
}): Template {
  const footer = `This link expires in ${args.ttlMinutes} minutes and can be used once. If you did not request a password reset, ignore this email - your password is unchanged.`;
  return {
    subject: 'Reset your Makhzan password',
    text: `Hello ${args.fullName},\n\nUse this link to choose a new password:\n${args.url}\n\n${footer}\n`,
    html: layout(
      'Reset your password',
      `Hello ${escapeHtml(args.fullName)}, use the button below to choose a new password.`,
      args.url,
      'Reset password',
      footer,
    ),
  };
}
