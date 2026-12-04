import { Tabs } from 'expo-router';
import { useAlertTaps } from '../../../src/state/alerts';
import { FloatingTabBar } from '../../../src/components/FloatingTabBar';

export default function TabsLayout() {
  useAlertTaps();
  return (
    <Tabs tabBar={(props) => <FloatingTabBar {...props} />} screenOptions={{ headerShown: false, animation: 'fade', freezeOnBlur: true }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="quotes" />
      <Tabs.Screen name="orders" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
