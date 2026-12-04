import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import {
  AppText, Avatar, Chip, FadeInUp, Icon, ProductArt, Surface, theme, useMyProducts, useNotifications,
  useOrders, useQuotations, useSessionStore, usd, timeAgo, kindOfCategory, PressableScale } from '@makhzan/mobile-core';
import { LineChart } from '../components/LineChart';
import { Page } from '../components/Page';
import { Failed, Loader, shortName } from '../lib/ui';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

function Stat({ label, value, tone, onPress }: { label: string; value: string; tone: 'green' | 'gold'; onPress?: () => void }) {
  const c = tone === 'green' ? [theme.colors.primarySoft, theme.colors.primary] : [theme.colors.accentSoft, theme.colors.accentInk];
  return (
    <PressableScale onPress={onPress} style={{ flex: 1, padding: 16, borderRadius: 24, backgroundColor: c[0], gap: 2 }}>
      <AppText variant="caption" style={{ color: c[1], fontWeight: '700' }}>{label}</AppText>
      <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34, color: c[1] }}>{value}</AppText>
    </PressableScale>
  );
}

/** Order value per day for the last 7 days. */
function weekSeries(orders: { createdAt: string; totalPrice: string; status: string }[]) {
  const days: number[] = Array(7).fill(0);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  for (const o of orders) {
    if (o.status === 'CANCELLED') continue;
    const d = new Date(o.createdAt);
    d.setHours(0, 0, 0, 0);
    const idx = 6 - Math.round((start.getTime() - d.getTime()) / 86_400_000);
    if (idx >= 0 && idx < 7) days[idx]! += Number(o.totalPrice);
  }
  return days;
}

export default function HomeScreen() {
  const router = useRouter();
  const go = (p: string) => router.push(p as never);
  const user = useSessionStore((s) => s.user);
  const quotes = useQuotations('REQUESTED');
  const orders = useOrders();
  const products = useMyProducts();
  const notices = useNotifications();
  const [w, setW] = useState(0);

  const first = (user?.fullName ?? 'there').split(' ')[0]!;
  const fresh = quotes.data ?? [];
  const all = orders.data ?? [];
  const active = all.filter((o) => o.status === 'PREPARING' || o.status === 'IN_TRANSIT');
  const week = weekSeries(all);
  const weekTotal = week.reduce((a, b) => a + b, 0);
  const lifetime = all.filter((o) => o.status !== 'CANCELLED').reduce((n, o) => n + Number(o.totalPrice), 0);
  const unread = (notices.data ?? []).filter((n) => !n.read).length;
  const hidden = (products.data ?? []).filter((p) => !p.isActive).length;

  return (
    <Page refresh={{ refreshing: quotes.isRefetching || orders.isRefetching, onRefresh: () => { void quotes.refetch(); void orders.refetch(); void products.refetch(); void notices.refetch(); } }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar initials={first.slice(0, 1).toUpperCase()} size={48} />
        <View style={{ flex: 1 }}>
          <AppText variant="caption" muted>{greeting()}</AppText>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 24, lineHeight: 30 }} numberOfLines={1}>{first}</AppText>
        </View>
        <PressableScale accessibilityRole="button" accessibilityLabel="Messages" onPress={() => go('/messages')} style={iconBtn}>
          <Icon name="chat" size={22} color={theme.colors.primary} />
        </PressableScale>
        <PressableScale accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => go('/notifications')} style={iconBtn}>
          <Icon name="bell" size={22} color={theme.colors.primary} />
          {unread > 0 ? <View style={{ position: 'absolute', top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: theme.colors.accent, borderWidth: 1.5, borderColor: '#fff' }} /> : null}
        </PressableScale>
      </View>

      <Surface dark style={{ padding: 20, gap: 4, overflow: 'hidden', borderRadius: 30 }}>
        <View style={{ position: 'absolute', right: -50, top: -60, width: 210, height: 210, borderRadius: 105, backgroundColor: theme.colors.primaryRaised }} />
        <AppText variant="caption" style={{ color: '#A9C9B8', fontWeight: '700', letterSpacing: 1.2 }}>ORDERS THIS WEEK</AppText>
        <AppText style={{ fontFamily: theme.fonts.display, fontSize: 42, lineHeight: 50, color: '#fff' }}>{usd(weekTotal)}</AppText>
        <AppText variant="caption" style={{ color: theme.colors.onDark }}>{usd(lifetime)} in orders overall</AppText>
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ marginTop: 10 }}>
          {w > 0 ? <LineChart data={week} width={w} height={96} color={theme.colors.accent} /> : <View style={{ height: 96 }} />}
        </View>
      </Surface>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="NEW REQUESTS" value={String(fresh.length)} tone="gold" onPress={() => go('/requests')} />
        <Stat label="ACTIVE ORDERS" value={String(active.length)} tone="green" onPress={() => go('/orders')} />
      </View>

      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, lineHeight: 28 }}>Needs your reply</AppText>
          <PressableScale onPress={() => go('/requests')}><AppText variant="label" style={{ color: theme.colors.primary }}>See all</AppText></PressableScale>
        </View>
        {quotes.isPending ? <Loader /> : quotes.isError ? <Failed what="requests" onRetry={() => void quotes.refetch()} /> : fresh.length === 0 ? (
          <Surface><AppText muted>You are all caught up. New buyer requests will show here.</AppText></Surface>
        ) : (
          fresh.slice(0, 3).map((r, i) => (
            <FadeInUp key={r.id} index={i}>
              <Surface onPress={() => go(`/request/${r.id}`)} accessibilityLabel={`Request from ${r.buyer.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
                <ProductArt kind={kindOfCategory(r.product.category)} size={56} />
                <View style={{ flex: 1 }}>
                  <AppText style={{ fontFamily: theme.fonts.display, fontSize: 17, lineHeight: 22 }} numberOfLines={1}>{shortName(r.product.name)}, {Number(r.quantity)} MT</AppText>
                  <AppText variant="caption" muted numberOfLines={1}>{r.buyer.name} · {timeAgo(r.createdAt)}</AppText>
                </View>
                <Icon name="next" size={20} color={theme.colors.textMuted} />
              </Surface>
            </FadeInUp>
          ))
        )}
      </View>

      {hidden > 0 ? (
        <Surface onPress={() => go('/products')} accessibilityLabel="Hidden products" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.colors.accentSoft }}>
          <Icon name="warning" size={26} color={theme.colors.accentInk} filled />
          <View style={{ flex: 1 }}>
            <AppText variant="label" style={{ color: theme.colors.accentInk }}>{hidden} product{hidden > 1 ? 's' : ''} hidden from buyers</AppText>
            <AppText variant="caption" style={{ color: theme.colors.accentInk }}>Turn them back on in Products.</AppText>
          </View>
        </Surface>
      ) : null}

      <Chip label={`Signed in as ${user?.email ?? ''}`} />
    </Page>
  );
}

const iconBtn = { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', ...theme.shadows.card } as const;
