'use server';

import { toUserError } from '@makhzan/api-client';
import {
  forgotPasswordFormSchema,
  loginFormSchema,
  resetPasswordFormSchema,
} from '@makhzan/validators';
import { redirect } from 'next/navigation';
import { publicApi } from '@/lib/api';
import { clearSessionCookies, readSession, setSessionCookies } from '@/lib/session';
import { CLIENT_TYPE } from '@/lib/session-cookies';
import { failure, zodFieldErrors, type ActionResult } from './result';

async function run(call: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await call();
  } catch (error) {
    if (error instanceof Error && 'digest' in error) throw error; // Next redirect()/notFound()
    const friendly = toUserError(error);
    return failure(friendly.message, { kind: friendly.kind, fieldErrors: friendly.fieldErrors });
  }
}

/**
 * Staff sign-in. The API only issues ADMIN sessions to accounts holding a staff role (customers get
 * CLIENT_NOT_ALLOWED), and every admin route re-checks permissions on the server: this form is not
 * the gate, only the entry point.
 */
export async function loginAction(input: unknown): Promise<ActionResult> {
  const parsed = loginFormSchema.safeParse(input);
  if (!parsed.success)
    return failure('Check your details.', { fieldErrors: zodFieldErrors(parsed.error.issues) });
  return run(async () => {
    const { tokens } = await publicApi.auth.login({ ...parsed.data, clientType: CLIENT_TYPE });
    await setSessionCookies(tokens);
    return { ok: true, redirectTo: '/' };
  });
}

export async function forgotPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordFormSchema.safeParse(input);
  if (!parsed.success)
    return failure('Enter a valid email address.', {
      fieldErrors: zodFieldErrors(parsed.error.issues),
    });
  return run(async () => {
    const { message } = await publicApi.auth.forgotPassword(parsed.data.email);
    return { ok: true, message };
  });
}

export async function resetPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordFormSchema.safeParse(input);
  if (!parsed.success)
    return failure('Check your details.', { fieldErrors: zodFieldErrors(parsed.error.issues) });
  return run(async () => {
    await publicApi.auth.resetPassword({
      token: parsed.data.token,
      password: parsed.data.password,
    });
    return { ok: true, message: 'Password updated.', redirectTo: '/login?reason=reset' };
  });
}

export async function logoutAction(): Promise<void> {
  const { refreshToken } = await readSession();
  if (refreshToken) {
    try {
      await publicApi.auth.logout(refreshToken);
    } catch {
      // Local cleanup below is what matters; an unreachable API must not keep the console open.
    }
  }
  await clearSessionCookies();
  redirect('/login?reason=signed-out');
}
