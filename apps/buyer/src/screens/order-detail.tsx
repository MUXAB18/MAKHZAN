import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import {
  AppText,
  Avatar,
  Chip,
  FloatingBar,
  Icon,
  ProductArt,
  StateView,
  Surface,
  theme,
  useOrder,
  useStartConversation, PressableScale } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { Page } from '../components/Page';
import { money, toOrder, type Order } from '../data/sample';
import { RouteLine } from './orders';
import { useCurrency } from '../state/prefs';

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flex: 1, padding: 10, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)' }}>
      <AppText variant="caption" style={{ color: theme.colors.onDark, fontSize: 11 }}>{k}</AppText>
      <AppText variant="label" numberOfLines={1} style={{ color: '#fff', fontSize: 13 }}>{v}</AppText>
    </View>
  );
}

function Detail({ o }: { o: Order }) {
  useCurrency();
  const router = useRouter();
  const chat = useStartConversation();
  const [now] = useState(() => Date.now());
  const delivered = o.status === 'Delivered';
  const cancelled = o.status === 'Cancelled';
  const message = () =>
    chat.mutate(o.product.supplierId, {
      onSuccess: (c) => router.push({ pathname: '/messages' as never, params: { c: c.id } }),
    });

  const steps = [
    { title: 'Order confirmed', time: fmt(o.createdAt) },
    { title: 'Packed and inspected', time: o.stage >= 1 || delivered ? 'Ready for shipment' : 'In preparation' },
    { title: 'At sea', time: o.shippedAt ? `Departed ${fmt(o.shippedAt)}` : 'Not shipped yet' },
    { title: `Delivered at ${o.port}`, time: o.deliveredAt ? fmt(o.deliveredAt) : `Expected ${fmt(o.etaDate)}` },
  ];
  const stage = delivered ? 4 : o.status === 'In transit' ? 2 : 1;
  const daysToGo = Math.max(0, Math.ceil((new Date(o.etaDate).getTime() - now) / 86_400_000));

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Page bottomSpace={150}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BackButton />
          <View style={{ flex: 1 }}>
            <AppText variant="caption" muted style={{ fontWeight: '700', letterSpacing: 1.2 }}>ORDER {o.ref}</AppText>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34 }}>{o.status}</AppText>
          </View>
          <Chip label={delivered ? 'Completed' : cancelled ? 'Cancelled' : 'In progress'} tone={delivered ? 'green' : 'gold'} />
        </View>

        <Surface dark style={{ padding: 20, gap: 16, overflow: 'hidden', borderRadius: 30 }}>
          <View style={{ position: 'absolute', right: -50, top: -60, width: 220, height: 220, borderRadius: 110, backgroundColor: theme.colors.primaryRaised }} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <View>
              <AppText variant="caption" style={{ color: '#A9C9B8', fontWeight: '700', letterSpacing: 1.2 }}>{delivered ? 'DELIVERED' : cancelled ? 'CANCELLED' : 'ESTIMATED ARRIVAL'}</AppText>
              <AppText style={{ fontFamily: theme.fonts.display, fontSize: 38, lineHeight: 44, color: '#fff' }}>
                {delivered ? fmt(o.deliveredAt) : cancelled ? '—' : fmt(o.etaDate)}
              </AppText>
            </View>
            {!delivered && !cancelled ? (
              <View style={{ alignItems: 'flex-end' }}>
                <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34, color: theme.colors.accent }}>{daysToGo}</AppText>
                <AppText variant="caption" style={{ color: theme.colors.onDark }}>{daysToGo === 1 ? 'day to go' : 'days to go'}</AppText>
              </View>
            ) : null}
          </View>
          {!cancelled ? <RouteLine progress={o.progress} to={o.port} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Fact k="Terms" v={o.terms} />
            <Fact k="Destination" v={o.port} />
            <Fact k="Quantity" v={`${o.qty} MT`} />
          </View>
        </Surface>

        <Surface style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
          <ProductArt kind={o.product.kind} size={56} />
          <View style={{ flex: 1 }}>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 18, lineHeight: 24 }} numberOfLines={1}>{o.product.name.split(',')[0]}</AppText>
            <AppText variant="caption" muted>{o.qty} MT · {money(o.total / o.qty)} per MT</AppText>
          </View>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 20, color: theme.colors.primary }}>{money(o.total)}</AppText>
        </Surface>

        {!cancelled ? (
          <View>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, marginBottom: 10 }} accessibilityRole="header">Journey</AppText>
            <Surface>
              {steps.map((s, i) => {
                const complete = i < stage;
                const current = i === stage;
                return (
                  <View key={s.title} style={{ flexDirection: 'row', gap: 14 }}>
                    <View style={{ alignItems: 'center' }}>
                      <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: complete ? theme.colors.primary : current ? theme.colors.accent : '#E9E7DC' }}>
                        {complete ? <Icon name="check" size={15} color="#fff" /> : null}
                        {current ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: '#fff' }} /> : null}
                      </View>
                      {i < steps.length - 1 ? <View style={{ width: 3, height: 34, borderRadius: 2, backgroundColor: complete ? theme.colors.primary : '#E9E7DC' }} /> : null}
                    </View>
                    <View style={{ paddingBottom: 14, flex: 1 }}>
                      <AppText variant="label" style={{ fontSize: 15, color: complete || current ? theme.colors.text : theme.colors.textMuted }}>{s.title}</AppText>
                      <AppText variant="caption" muted>{s.time}</AppText>
                    </View>
                  </View>
                );
              })}
            </Surface>
          </View>
        ) : (
          <Surface><AppText muted>This order was cancelled. Message the supplier if you have questions.</AppText></Surface>
        )}

        <Surface style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
          <Avatar initials={o.product.initials} />
          <View style={{ flex: 1 }}>
            <AppText variant="label">{o.product.supplier}</AppText>
            <AppText variant="caption" muted>Your supplier</AppText>
          </View>
        </Surface>
      </Page>

      <FloatingBar>
        <PressableScale accessibilityRole="button" onPress={message} style={{ flex: 1, height: 56, borderRadius: 28, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
          <Icon name="chat" size={22} color="#fff" />
          <AppText style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Message supplier</AppText>
        </PressableScale>
      </FloatingBar>
    </View>
  );
}

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const live = useOrder(id);
  if (live.data) return <Detail o={toOrder(live.data)} />;
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background, justifyContent: 'center' }}>
      <StateView icon="box" title={live.isError ? 'Order not found' : 'Loading order'} message={live.isError ? 'It may have been removed.' : 'Fetching the latest status.'} />
    </View>
  );
}
