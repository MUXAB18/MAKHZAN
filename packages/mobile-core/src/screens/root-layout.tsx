import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { fontAssets } from '../theme/fonts';
import { AppProviders } from '../providers/AppProviders';

export default function RootLayout() {
  const [fontsReady, fontError] = useFonts(fontAssets);
  if (!fontsReady && !fontError) return null;
  return (
    <AppProviders>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', gestureEnabled: true }} />
    </AppProviders>
  );
}
