import { loginFormSchema, type LoginFormValues } from '@makhzan/validators';
import { useRouter } from 'expo-router';
import { FormTextField, useZodForm } from '../../components/forms';
import { Alert, AppText, Button, Screen, TextLink } from '../../components/ui';
import { useAuthMutation } from '../../features/auth/use-auth-mutation';
import { useSessionStore } from '../../stores/session-store';

export default function LoginScreen() {
  const router = useRouter();
  const signIn = useSessionStore((s) => s.signIn);
  const endedReason = useSessionStore((s) => s.endedReason);
  const { control, handleSubmit, getValues } = useZodForm<LoginFormValues>(loginFormSchema, {
    email: '',
    password: '',
  });
  // On success the session store flips to "signed-in" and the (auth) layout redirects into the app.
  const login = useAuthMutation<LoginFormValues, void>(async (values) => {
    const parsed = loginFormSchema.parse(values);
    await signIn(parsed.email, parsed.password);
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await login.run(values);
    } catch {
      // Shown from `login.error`.
    }
  });

  const unverified = login.error?.kind === 'unverified';

  return (
    <Screen scroll>
      <AppText variant="title">Welcome back</AppText>
      <AppText muted>Sign in to your Makhzan account.</AppText>
      {endedReason ? (
        <Alert tone="info" message="Your session has ended. Please sign in again." />
      ) : null}
      <FormTextField
        control={control}
        name="email"
        label="Email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="username"
        textContentType="username"
        returnKeyType="next"
      />
      <FormTextField
        control={control}
        name="password"
        label="Password"
        secure
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={() => void onSubmit()}
      />
      <Alert tone="error" message={login.error?.message} />
      {unverified ? (
        <Button
          title="Resend verification email"
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/(auth)/verify-email',
              params: { email: getValues('email').trim().toLowerCase(), resend: '1' },
            })
          }
        />
      ) : null}
      <Button title="Sign in" loading={login.isPending} onPress={() => void onSubmit()} />
      <TextLink href="/(auth)/forgot-password">Forgot password?</TextLink>
      <TextLink href="/(auth)/register">New to Makhzan? Create an account</TextLink>
    </Screen>
  );
}
