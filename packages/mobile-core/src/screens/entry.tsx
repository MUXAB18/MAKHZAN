import { Redirect } from 'expo-router';
import { Alert, AppText, Button, Loading, Screen } from '../components/ui';
import { getAppConfig } from '../config/app-config';
import { useSessionStore } from '../stores/session-store';

/** Entry point: waits for session restoration, then routes into the right group. */
export default function Index() {
  const status = useSessionStore((s) => s.status);
  const restore = useSessionStore((s) => s.restore);
  const { appName } = getAppConfig();

  if (status === 'restoring') return <Loading label={`Opening ${appName}`} />;
  if (status === 'offline') {
    return (
      <Screen centered>
        <AppText variant="heading" center>
          You are offline
        </AppText>
        <Alert
          tone="info"
          message="We could not reach Makhzan. Your session is safe on this device; check your connection and try again."
        />
        <Button title="Try again" onPress={() => void restore()} />
      </Screen>
    );
  }
  return <Redirect href={status === 'signed-in' ? '/(app)' : '/(auth)/welcome'} />;
}
