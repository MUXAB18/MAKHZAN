import { resendVerificationFormSchema, verifyEmailFormSchema } from '@makhzan/validators';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, AppText, AuthShell, Button, TextField, TextLink } from '../../components/ui';
import { useAuthMutation } from '../../features/auth/use-auth-mutation';
import { sessionManager } from '../../lib/session';

export default function VerifyEmailScreen() {
  const router = useRouter();
  // The token is never spent automatically (mail scanners/deep-link previews): the user confirms below.
  // `email`/`sent` come from registration or login; `token` from a `makhzan://verify-email?token=…` link.
  const params = useLocalSearchParams<{
    email?: string;
    sent?: string;
    token?: string;
    resend?: string;
  }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState(typeof params.token === 'string' ? params.token : '');

  const verify = useAuthMutation<string, { message: string }>((token, signal) =>
    sessionManager.client.auth.verifyEmail(verifyEmailFormSchema.parse({ token }).token, {
      signal,
    }),
  );
  const resend = useAuthMutation<string, { message: string }>((address, signal) =>
    sessionManager.client.auth.resendVerification(
      resendVerificationFormSchema.parse({ email: address }).email,
      { signal },
    ),
  );

  if (verify.isSuccess) {
    return (
      <AuthShell noBack eyebrow="VERIFIED" title="Email confirmed" subtitle="Your account is ready.">
        <Alert tone="success" title="Email confirmed" message="You can now sign in." />
        <Button title="Go to sign in" onPress={() => router.replace('/(auth)/login')} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="ALMOST THERE"
      title="Confirm your email"
      footer={<TextLink href="/(auth)/login">Back to sign in</TextLink>}
    >
      {params.sent === '1' ? (
        <Alert
          tone="success"
          title="Account created"
          message={`We emailed a confirmation link to ${params.email ?? 'your address'}.`}
        />
      ) : params.sent === '0' ? (
        <Alert
          tone="info"
          message="Your account was created, but email delivery is not configured, so no email was sent."
        />
      ) : (
        <AppText muted>Confirm your address to finish setting up your account.</AppText>
      )}

      <TextField
        label="Confirmation code"
        icon="key"
        value={code}
        onChangeText={setCode}
        autoCapitalize="none"
        autoCorrect={false}
        hint="Paste the code from the email, or open the link on this device."
      />
      <Alert tone="error" message={verify.error?.message} />
      <Button
        title="Confirm email"
        disabled={!code.trim()}
        loading={verify.isPending}
        onPress={() => void verify.run(code.trim()).catch(() => undefined)}
      />

      <AppText variant="label">Did not get the email?</AppText>
      <TextField
        label="Email"
        icon="mail"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      {resend.isSuccess ? (
        <Alert
          tone="success"
          message="If an unverified account exists for this address, a new email is on its way."
        />
      ) : null}
      <Alert tone="error" message={resend.error?.message} />
      <Button
        title="Resend verification email"
        variant="secondary"
        disabled={!email.trim()}
        loading={resend.isPending}
        onPress={() => void resend.run(email.trim().toLowerCase()).catch(() => undefined)}
      />
    </AuthShell>
  );
}
