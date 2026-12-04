import { type AuthUser } from '@makhzan/shared';
import {
  registerFormSchema,
  toRegisterRequest,
  type RegisterFormValues,
} from '@makhzan/validators';
import { useRouter } from 'expo-router';
import { Controller, useWatch } from 'react-hook-form';
import { FormTextField, useZodForm } from '../../components/forms';
import { Alert, AuthShell, Button, CheckboxField, StrengthMeter, TextLink, haptic } from '../../components/ui';
import { GoogleSignIn } from '../../features/auth/google';
import { useAuthMutation } from '../../features/auth/use-auth-mutation';
import { sessionManager } from '../../lib/session';

type Registered = { verificationEmailSent: boolean; user: AuthUser };

export default function RegisterScreen() {
  const router = useRouter();
  const { control, handleSubmit } = useZodForm<RegisterFormValues>(registerFormSchema, {
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    acceptTerms: false,
  });
  const password = useWatch({ control, name: 'password' }) ?? '';
  const register = useAuthMutation<RegisterFormValues, Registered>((values, signal) =>
    sessionManager.client.auth.register(toRegisterRequest(registerFormSchema.parse(values)), {
      signal,
    }),
  );

  const onSubmit = handleSubmit(async (values) => {
    try {
      const result = await register.run(values);
      router.replace({
        pathname: '/(auth)/verify-email',
        params: {
          email: values.email.trim().toLowerCase(),
          sent: result.verificationEmailSent ? '1' : '0',
        },
      });
    } catch {
      haptic.error();
      // The error is shown from `register.error`.
    }
  });

  return (
    <AuthShell
      eyebrow="CREATE ACCOUNT"
      title="Join Makhzan"
      subtitle="Verified suppliers and buyers, one marketplace."
      footer={<TextLink href="/(auth)/login">Already registered? Sign in</TextLink>}
    >
      <FormTextField
        control={control}
        name="fullName"
        icon="user"
        label="Full name"
        placeholder="e.g. Ahmed Khan"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
      />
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
        returnKeyType="next"
      />
      <FormTextField
        control={control}
        name="phone"
        icon="phone"
        label="Phone (optional)"
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        placeholder="+923001234567"
        hint="International format"
      />
      <FormTextField
        control={control}
        name="password"
        icon="lock"
        label="Password"
        placeholder="Create a password"
        secure
        autoComplete="new-password"
        textContentType="newPassword"
        hint="At least 10 characters, with a letter and a number."
      />
      <StrengthMeter password={password} />
      <FormTextField
        control={control}
        name="confirmPassword"
        icon="lock"
        label="Confirm password"
        placeholder="Re-enter your password"
        secure
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Controller
        control={control}
        name="acceptTerms"
        render={({ field, fieldState }) => (
          <CheckboxField
            value={field.value}
            onChange={field.onChange}
            accessibilityLabel="Accept the terms of service and privacy policy"
            label="I agree to the Makhzan terms of service and privacy policy."
            error={fieldState.error?.message}
          />
        )}
      />
      <Alert tone="error" message={register.error?.message} />
      <Button title="Create account" loading={register.isPending} onPress={() => void onSubmit()} />
      <GoogleSignIn label="Sign up with Google" />
    </AuthShell>
  );
}
