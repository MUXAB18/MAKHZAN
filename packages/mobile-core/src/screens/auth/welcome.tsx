import { useRouter } from 'expo-router';
import { Alert, AppText, Button, Logo, Screen } from '../../components/ui';
import { getAppConfig } from '../../config/app-config';
import { useSessionStore } from '../../stores/session-store';

export default function WelcomeScreen() {
  const router = useRouter();
  const endedReason = useSessionStore((s) => s.endedReason);
  const { role } = getAppConfig();

  return (
    <Screen scroll centered>
      <Logo size={140} />
      <AppText variant="title" center>
        {role === 'BUYER'
          ? 'Source agricultural goods with confidence'
          : 'Sell agricultural goods with confidence'}
      </AppText>
      <AppText muted center>
        {role === 'BUYER'
          ? 'Makhzan connects international wholesale buyers with verified Pakistani suppliers and exporters.'
          : 'Makhzan connects verified Pakistani suppliers and exporters with international wholesale buyers.'}
      </AppText>
      {endedReason ? (
        <Alert
          tone="info"
          message={
            endedReason === 'revoked'
              ? 'Your access was changed. Please sign in again.'
              : 'Your session has ended. Please sign in again.'
          }
        />
      ) : null}
      <Button title="Sign in" onPress={() => router.push('/(auth)/login')} />
      <Button
        title="Create account"
        variant="secondary"
        onPress={() => router.push('/(auth)/register')}
      />
    </Screen>
  );
}
