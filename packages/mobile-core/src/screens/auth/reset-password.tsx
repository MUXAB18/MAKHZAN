import { resetPasswordFormSchema, type ResetPasswordFormValues } from '@makhzan/validators';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FormTextField, useZodForm } from '../../components/forms';
import { Alert, AppText, Button, Screen, TextLink } from '../../components/ui';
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
      <Screen centered>
        <Alert tone="success" title="Password updated" message="Sign in with your new password." />
        <Button title="Go to sign in" onPress={() => router.replace('/(auth)/login')} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <AppText variant="title">Choose a new password</AppText>
      <AppText muted>
        Whether the reset code is genuine and still valid is checked when you submit.
      </AppText>
      <FormTextField
        control={control}
        name="token"
        label="Reset code"
        autoCapitalize="none"
        autoCorrect={false}
        hint="From the email we sent you"
      />
      <FormTextField
        control={control}
        name="password"
        label="New password"
        secure
        autoComplete="new-password"
        textContentType="newPassword"
        hint="At least 10 characters, with a letter and a number."
      />
      <FormTextField
        control={control}
        name="confirmPassword"
        label="Confirm new password"
        secure
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Alert tone="error" message={reset.error?.message} />
      <Button title="Set new password" loading={reset.isPending} onPress={() => void onSubmit()} />
      {reset.error?.kind === 'validation' ? (
        <TextLink href="/(auth)/forgot-password">Request a new link</TextLink>
      ) : null}
      <TextLink href="/(auth)/login">Back to sign in</TextLink>
    </Screen>
  );
}
