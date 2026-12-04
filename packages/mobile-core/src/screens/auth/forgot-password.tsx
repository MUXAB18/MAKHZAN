import { forgotPasswordFormSchema, type ForgotPasswordFormValues } from '@makhzan/validators';
import { FormTextField, useZodForm } from '../../components/forms';
import { Alert, AppText, AuthShell, Button, TextLink } from '../../components/ui';
import { useAuthMutation } from '../../features/auth/use-auth-mutation';
import { sessionManager } from '../../lib/session';

export default function ForgotPasswordScreen() {
  const { control, handleSubmit } = useZodForm<ForgotPasswordFormValues>(forgotPasswordFormSchema, {
    email: '',
  });
  const request = useAuthMutation<ForgotPasswordFormValues, { message: string }>((values, signal) =>
    sessionManager.client.auth.forgotPassword(forgotPasswordFormSchema.parse(values).email, {
      signal,
    }),
  );
  const onSubmit = handleSubmit(async (values) => {
    try {
      await request.run(values);
    } catch {
      // Shown from `request.error`.
    }
  });

  return (
    <AuthShell
      eyebrow="RECOVERY"
      title="Reset your password"
      subtitle="Enter your email and we will send you a reset link."
      footer={<TextLink href="/(auth)/login">Back to sign in</TextLink>}
    >
      {request.isSuccess ? (
        <>
          <Alert tone="success" title="Check your inbox" message={request.data.message} />
          <AppText muted>
            Open the link in the email, or enter the code from it on the next screen.
          </AppText>
          <TextLink href="/(auth)/reset-password">I have a reset code</TextLink>
        </>
      ) : (
        <>
          <FormTextField
            control={control}
            name="email"
            icon="mail"
            label="Email"
            placeholder="name@company.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
          />
          <Alert tone="error" message={request.error?.message} />
          <Button
            title="Send reset link"
            loading={request.isPending}
            onPress={() => void onSubmit()}
          />
        </>
      )}
    </AuthShell>
  );
}
