import { resetPasswordFormSchema, type ResetPasswordFormValues } from '@makhzan/validators';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FormTextField, useZodForm } from '../../components/forms';
import { Alert, AuthShell, Button, TextLink } from '../../components/ui';
import { useAuthMutation } from '../../features/auth/use-auth-mutation';
import { sessionManager } from '../../lib/session';

export default function ResetPasswordScreen() {
  const router = useRouter();
  // Arrives as `makhzan://reset-password?token=…` (deep link) or is pasted from the email.
  const { token } = useLocalSearchParams<{ token?: string }>();
  const { control, handleSubmit } = useZodForm<ResetPasswordFormValues>(resetPasswordFormSchema, {
    token: typeof token === 'string' ? token : '',
    password: '',
    confirmPassword: '',
  });
  const reset = useAuthMutation<ResetPasswordFormValues, { message: string }>((values, signal) => {
    const parsed = resetPasswordFormSchema.parse(values);
    return sessionManager.client.auth.resetPassword(
      { token: parsed.token, password: parsed.password },
      { signal },
    );
  });
  const onSubmit = handleSubmit(async (values) => {
    try {
      await reset.run(values);
    } catch {
      // Shown from `reset.error`.
    }
  });

  if (reset.isSuccess) {
    return (
      <AuthShell noBack eyebrow="ALL SET" title="Password updated" subtitle="Your account is secure again.">
        <Alert tone="success" title="Password updated" message="Sign in with your new password." />
        <Button title="Go to sign in" onPress={() => router.replace('/(auth)/login')} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="RECOVERY"
      title="Choose a new password"
      subtitle="The reset code is checked when you submit."
      footer={<TextLink href="/(auth)/login">Back to sign in</TextLink>}
    >
      <FormTextField
        control={control}
        name="token"
        icon="key"
        label="Reset code"
        placeholder="Paste the code from your email"
        autoCapitalize="none"
        autoCorrect={false}
        hint="From the email we sent you"
      />
      <FormTextField
        control={control}
        name="password"
        icon="lock"
        label="New password"
        placeholder="At least 10 characters"
        secure
        autoComplete="new-password"
        textContentType="newPassword"
        hint="At least 10 characters, with a letter and a number."
      />
      <FormTextField
        control={control}
        name="confirmPassword"
        icon="lock"
        label="Confirm new password"
        placeholder="Re-enter your new password"
        secure
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Alert tone="error" message={reset.error?.message} />
      <Button title="Set new password" loading={reset.isPending} onPress={() => void onSubmit()} />
      {reset.error?.kind === 'validation' ? (
        <TextLink href="/(auth)/forgot-password">Request a new link</TextLink>
      ) : null}
    </AuthShell>
  );
}
