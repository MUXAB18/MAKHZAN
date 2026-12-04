import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { usePrefs } from './prefs';

export type AlertKind = 'quotes' | 'orders' | 'messages';

// Show alerts as banners even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const enabled = (kind: AlertKind) => {
  const p = usePrefs.getState();
  if (!p.push) return false;
  return kind === 'quotes' ? p.notifyQuotes : kind === 'orders' ? p.notifyOrders : p.notifyMessages;
};

/** Ask for permission (once). Resolves true when alerts can be shown. */
export async function ensureAlertPermission(): Promise<boolean> {
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Show an alert now, if the user has that kind switched on. Returns whether it was sent. */
export async function notify(kind: AlertKind, title: string, body: string, href?: string): Promise<boolean> {
  if (!enabled(kind) || !(await ensureAlertPermission())) return false;
  try {
    await Notifications.scheduleNotificationAsync({ content: { title, body, data: { href } }, trigger: null });
    return true;
  } catch {
    return false;
  }
}

export const SAMPLE: Record<AlertKind, { title: string; body: string; href: string }> = {
  quotes: { title: 'Quotations are on', body: "We'll tell you the moment a supplier sends you a quote.", href: '/quotes' },
  orders: { title: 'Order updates are on', body: "You'll get a note when an order ships, clears customs or arrives.", href: '/orders' },
  messages: { title: 'Supplier messages are on', body: 'Replies from suppliers will appear here.', href: '/messages' },
};

/** Mount once: opens the right screen when an alert is tapped. */
export function useAlertTaps() {
  useEffect(() => {
    const go = (res: Notifications.NotificationResponse | null) => {
      const href = res?.notification.request.content.data?.href;
      if (typeof href === 'string') setTimeout(() => router.push(href as never), 200);
    };
    go(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(go);
    return () => sub.remove();
  }, []);
}
