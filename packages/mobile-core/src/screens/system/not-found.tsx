import { useRouter } from 'expo-router';
import { StateView } from '../../components/ui';

/** Unknown route (also reached from a stale deep link). */
export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <StateView
      fill
      icon="compass"
      title="Page not found"
      message="The page you are looking for has moved or no longer exists."
      action={{ label: 'Go to home', onPress: () => router.replace('/') }}
    />
  );
}
