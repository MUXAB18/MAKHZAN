import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import {
  AppText,
  Chip,
  FadeInUp,
  Icon,
  ProductArt,
  Surface,
  theme,
  useGrow, StateView, SkeletonList } from '@makhzan/mobile-core';
import { Page } from '../components/Page';
import { Segments } from '../components/Segments';
import { money, useOrders } from '../data/sample';
import { useCurrency } from '../state/prefs';

const STAGES = ['Confirmed', 'Packed', 'At sea', 'Delivered'] as const;

/** Karachi to Jebel Ali line. The ship marker slides to the current progress. */
export function RouteLine({ progress, light, to = 'Jebel Ali' }: { progress: number; light?: boolean; to?: string }) {
  const track = light ? theme.colors.border : 'rgba(255,255,255,0.25)';
  const fg = light ? theme.colors.primary : theme.colors.accent;
  const text = light ? theme.colors.text : '#fff';
  const grow = useGrow(Math.min(progress, 0.95));
  const pct = grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <AppText variant="label" style={{ color: text }}>Karachi</AppText>
      <View style={{ flex: 1, height: 30, justifyContent: 'center' }}>
        <View style={{ height: 3, borderRadius: 2, backgroundColor: track }} />
        <Animated.View style={{ position: 'absolute', left: 0, width: pct, height: 3, borderRadius: 2, backgroundColor: fg }} />
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: pct, marginLeft: -15, width: 30, height: 30 }}>
          <Animated.View
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: fg,
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.3] }) }],
            }}
          />
        </Animated.View>
        <Animated.View style={{ position: 'absolute', left: pct, marginLeft: -15, width: 30, height: 30, borderRadius: 15, backgroundColor: fg, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: light ? '#fff' : theme.colors.primary }}>
          <Icon name="ship" size={15} filled color={light ? '#fff' : theme.colors.primary} />
        </Animated.View>
      </View>
      <AppText variant="label" style={{ color: text }}>{to}</AppText>
    </View>
  );
}

/** Four-step progress: filled dots up to the current stage, joined by a line. */
function Stepper({ stage }: { stage: number }) {
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {STAGES.map((s, i) => (
          <View key={s} style={{ flexDirection: 'row', alignItems: 'center', flex: i === STAGES.length - 1 ? 0 : 1 }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: i < stage ? theme.colors.primary : i === stage ? theme.colors.accent : '#E9E7DC' }}>
              {i < stage ? <Icon name="check" size={13} color="#fff" /> : null}
              {i === stage ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' }} /> : null}
            </View>
            {i < STAGES.length - 1 ? <View style={{ flex: 1, height: 3, borderRadius: 2, marginHorizontal: 2, backgroundColor: i < stage ? theme.colors.primary : '#E9E7DC' }} /> : null}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        {STAGES.map((s, i) => (
          <AppText key={s} variant="caption" style={{ fontSize: 11, color: i <= stage ? theme.colors.text : theme.colors.textMuted, fontWeight: i === stage ? '700' : '500' }}>{s}</AppText>
        ))}
      </View>
    </View>
  );
}

type Tab = 'active' | 'delivered';

export default function OrdersScreen() {
  useCurrency();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('active');
  const orders = useOrders();
  const all = orders.data;
  const active = all.filter((o) => o.status === 'Preparing' || o.status === 'In transit');
  const delivered = all.filter((o) => o.status === 'Delivered' || o.status === 'Cancelled');
  const live = active.find((o) => o.status === 'In transit');
  const list = tab === 'active' ? active.filter((o) => o !== live) : delivered;
  const inTransitValue = active.reduce((n, o) => n + o.total, 0);
  const go = (path: string) => router.push(path as never);

  return (
    <Page title="Orders" subtitle="Track every shipment from farm to port." refresh={{ refreshing: orders.isRefetching, onRefresh: () => void orders.refetch() }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1.4, padding: 16, borderRadius: 26, backgroundColor: theme.colors.primarySoft }}>
          <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '700' }}>IN PROGRESS</AppText>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34, color: theme.colors.primary }}>{money(inTransitValue)}</AppText>
        </View>
        <View style={{ flex: 1, padding: 16, borderRadius: 26, backgroundColor: theme.colors.accentSoft }}>
          <AppText variant="caption" style={{ color: theme.colors.accentInk, fontWeight: '700' }}>ORDERS</AppText>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34, color: theme.colors.accentInk }}>{all.length}</AppText>
        </View>
      </View>

      <Segments
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'active', label: 'Active', count: active.length },
          { id: 'delivered', label: 'Closed', count: delivered.length },
        ]}
      />

      {tab === 'active' && live ? (
        <Surface dark onPress={() => go(`/order/${live.id}`)} accessibilityLabel={`Track order ${live.ref}`} style={{ padding: 20, gap: 8, overflow: 'hidden', borderRadius: 30 }}>
          <View style={{ position: 'absolute', right: -50, top: -60, width: 210, height: 210, borderRadius: 105, backgroundColor: theme.colors.primaryRaised }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.accent }} />
              <AppText variant="caption" style={{ color: '#A9C9B8', fontWeight: '700', letterSpacing: 1.2 }}>{live.ref} · IN TRANSIT</AppText>
            </View>
            <Chip label={`ETA ${live.eta}`} tone="gold" />
          </View>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 26, lineHeight: 32, color: '#fff' }}>
            {live.product.name.split(',')[0]}, {live.qty} MT
          </AppText>
          <AppText variant="caption" style={{ color: theme.colors.onDark }}>{live.product.supplier} · {money(live.total)}</AppText>
          <View style={{ marginTop: 14 }}>
            <RouteLine progress={live.progress} to={live.port} />
          </View>
        </Surface>
      ) : null}

      {orders.isLoading ? (
        <SkeletonList />
      ) : orders.isError ? (
        <StateView key="error" icon="box" title="Can't load orders" message="Check your connection and try again." action={{ label: 'Retry', onPress: () => void orders.refetch() }} />
      ) : list.length === 0 && !(tab === 'active' && live) ? (
        <StateView key={tab} icon="box" title="No orders here" message="Accepted quotations become orders you can track here." />
      ) : (
        list.map((o, i) => (
          <FadeInUp key={`${tab}-${o.id}`} index={i}>
            <Surface onPress={() => go(`/order/${o.id}`)} accessibilityLabel={`Order ${o.ref}`} style={{ gap: 14, padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <ProductArt kind={o.product.kind} size={56} />
                <View style={{ flex: 1 }}>
                  <AppText style={{ fontFamily: theme.fonts.display, fontSize: 18, lineHeight: 24 }} numberOfLines={1}>{o.product.name.split(',')[0]}</AppText>
                  <AppText variant="caption" muted>{o.ref} · {o.qty} MT · {money(o.total)}</AppText>
                </View>
                <Chip label={o.status} tone={o.status === 'Delivered' ? 'green' : o.status === 'Cancelled' ? 'neutral' : 'gold'} />
              </View>
              {o.status === 'Cancelled' ? null : <Stepper stage={o.stage} />}
            </Surface>
          </FadeInUp>
        ))
      )}
    </Page>
  );
}
