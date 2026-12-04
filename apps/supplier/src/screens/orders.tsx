import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AppText, Chip, FadeInUp, Icon, ProductArt, Surface, kindOfCategory, theme, useOrders, usd } from '@makhzan/mobile-core';
import { Page } from '../components/Page';
import { Segments } from '../components/Segments';
import { Empty, Failed, Loader, ORDER_STAGES, shortName, stageOf } from '../lib/ui';

export function Stepper({ stage }: { stage: number }) {
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {ORDER_STAGES.map((s, i) => (
          <View key={s} style={{ flexDirection: 'row', alignItems: 'center', flex: i === ORDER_STAGES.length - 1 ? 0 : 1 }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: i < stage || stage === 2 ? theme.colors.primary : i === stage ? theme.colors.accent : '#E9E7DC' }}>
              {i < stage || stage === 2 ? <Icon name="check" size={13} color="#fff" /> : null}
              {i === stage && stage < 2 ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' }} /> : null}
            </View>
            {i < ORDER_STAGES.length - 1 ? <View style={{ flex: 1, height: 3, borderRadius: 2, marginHorizontal: 2, backgroundColor: i < stage ? theme.colors.primary : '#E9E7DC' }} /> : null}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        {ORDER_STAGES.map((s, i) => (
          <AppText key={s} variant="caption" style={{ fontSize: 11, color: i <= stage ? theme.colors.text : theme.colors.textMuted, fontWeight: i === stage ? '700' : '500' }}>{s}</AppText>
        ))}
      </View>
    </View>
  );
}

type Tab = 'active' | 'done';

export default function OrdersScreen() {
  const router = useRouter();
  const q = useOrders();
  const [tab, setTab] = useState<Tab>('active');
  const all = q.data ?? [];
  const active = all.filter((o) => o.status === 'PREPARING' || o.status === 'IN_TRANSIT');
  const done = all.filter((o) => o.status === 'DELIVERED' || o.status === 'CANCELLED');
  const list = tab === 'active' ? active : done;
  const open = active.reduce((n, o) => n + Number(o.totalPrice), 0);

  return (
    <Page title="Orders" subtitle="Pack, ship and get paid." refresh={{ refreshing: q.isRefetching, onRefresh: () => void q.refetch() }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1.4, padding: 16, borderRadius: 26, backgroundColor: theme.colors.primarySoft }}>
          <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '700' }}>OPEN ORDER VALUE</AppText>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34, color: theme.colors.primary }}>{usd(open)}</AppText>
        </View>
        <View style={{ flex: 1, padding: 16, borderRadius: 26, backgroundColor: theme.colors.accentSoft }}>
          <AppText variant="caption" style={{ color: theme.colors.accentInk, fontWeight: '700' }}>ACTIVE</AppText>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34, color: theme.colors.accentInk }}>{active.length}</AppText>
        </View>
      </View>
      <Segments value={tab} onChange={setTab} tabs={[{ id: 'active', label: 'Active', count: active.length }, { id: 'done', label: 'Finished', count: done.length }]} />
      {q.isPending ? <Loader /> : q.isError ? <Failed what="orders" onRetry={() => void q.refetch()} /> : list.length === 0 ? (
        <Empty icon="ship" title="No orders here" message="Accepted quotes become orders you can fulfil here." />
      ) : (
        list.map((o, i) => (
          <FadeInUp key={`${tab}-${o.id}`} index={i}>
            <Surface onPress={() => router.push(`/order/${o.id}` as never)} accessibilityLabel={`Order ${o.reference}`} style={{ gap: 14, padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <ProductArt kind={kindOfCategory(o.product.category)} size={56} />
                <View style={{ flex: 1 }}>
                  <AppText style={{ fontFamily: theme.fonts.display, fontSize: 18, lineHeight: 24 }} numberOfLines={1}>{shortName(o.product.name)}</AppText>
                  <AppText variant="caption" muted numberOfLines={1}>{o.reference} · {o.buyer.name} · {usd(o.totalPrice)}</AppText>
                </View>
                <Chip label={o.status === 'CANCELLED' ? 'Cancelled' : ORDER_STAGES[stageOf(o.status)]!} tone={o.status === 'DELIVERED' ? 'green' : o.status === 'CANCELLED' ? 'neutral' : 'gold'} />
              </View>
              {o.status !== 'CANCELLED' ? <Stepper stage={stageOf(o.status)} /> : null}
            </Surface>
          </FadeInUp>
        ))
      )}
    </Page>
  );
}
