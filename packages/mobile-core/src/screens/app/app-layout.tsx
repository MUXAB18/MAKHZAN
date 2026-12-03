import { Redirect, Stack } from 'expo-router';
import { Loading } from '../../components/ui';
import { getAppConfig } from '../../config/app-config';
import { redirectFor } from '../../lib/route';
import { useSessionStore } from '../../stores/session-store';

export default function AppLayout() {
  const status = useSessionStore((s) => s.status);
  const target = redirectFor(status, 'app');
  if (target) return <Redirect href={target} />;
  if (status !== 'signed-in') return <Loading label={`Opening ${getAppConfig().appName}`} />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
