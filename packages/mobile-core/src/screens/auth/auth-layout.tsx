import { Redirect, Stack } from 'expo-router';
import { redirectFor } from '../../lib/route';
import { useSessionStore } from '../../stores/session-store';

export default function AuthLayout() {
  const status = useSessionStore((s) => s.status);
  const target = redirectFor(status, 'auth');
  if (target) return <Redirect href={target} />;
  return <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />;
}
