import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import { AppText, Avatar, Button, Chip, FloatingBar, ProductArt, Surface, haptic, kindOfCategory, theme, useOrder, useStartConversation, useUpdateOrderStatus, usd } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { Page } from '../components/Page';
import { Failed, Loader, shortName, stageOf } from '../lib/ui';
import { Stepper } from './orders';

function Line({ k, v, last }: { k: string; v: string; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 13, borderBottomWidth: last ? 0 : 1, borderBottomColor: '#EEEDE4' }}>
      <AppText variant="label" muted>{k}</AppText>
      <AppText style={{ fontWeight: '600' }}>{v}</AppText>
    </View>
  );
}

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const q = useOrder(id);
  const update = useUpdateOrderStatus();
  const chat = useStartConversation();
  const o = q.data;

  if (q.isPending) return <Page><BackButton /><Loader /></Page>;
  if (q.isError || !o) return <Page><BackButton /><Failed what="this order" onRetry={() => void q.refetch()} /></Page>;

  const finished = o.status === 'DELIVERED' || o.status === 'CANCELLED';
  const next = o.status === 'PREPARING' ? { label: 'Mark as shipped', status: 'IN_TRANSIT' as const } : { label: 'Confirm delivery', status: 'DELIVERED' as const };

  const advance = () => {
    const run = (eta?: string) =>
      update.mutate({ id: o.id, status: next.status, eta }, {
        onSuccess: () => haptic.success(),
        onError: (e) => Alert.alert('Could not update', e instanceof Error ? e.message : 'Please try again.'),
      });
    Alert.alert(next.label, `${o.buyer.name} will be told order ${o.reference} is now "${next.status === 'IN_TRANSIT' ? 'Shipped' : 'Delivered'}".`, [
      { text: 'Not yet', style: 'cancel' },
      // Shipping: the buyer's expected arrival is kept unless the supplier changes it later.
      { text: 'Confirm', onPress: () => run(next.status === 'IN_TRANSIT' ? o.eta : undefined) },
    ]);
  };
  const cancel = () =>
    Alert.alert('Cancel this order?', 'The buyer will be told. This cannot be undone.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel order', style: 'destructive', onPress: () => update.mutate({ id: o.id, status: 'CANCELLED' }) },
    ]);

  return (
    <Page bottomSpace={finished ? 40 : 130}>
      <BackButton />
      <Surface dark style={{ gap: 10, overflow: 'hidden', borderRadius: 30, padding: 20 }}>
        <View style={{ position: 'absolute', right: -40, top: -50, width: 190, height: 190, borderRadius: 95, backgroundColor: theme.colors.primaryRaised }} />
        <AppText variant="caption" style={{ color: '#A9C9B8', fontWeight: '700', letterSpacing: 1.2 }}>{o.reference}</AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <ProductArt kind={kindOfCategory(o.product.category)} size={60} />
          <View style={{ flex: 1 }}>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, lineHeight: 28, color: '#fff' }}>{shortName(o.product.name)}</AppText>
            <AppText variant="caption" style={{ color: theme.colors.onDark }}>{Number(o.quantity)} MT · {usd(o.totalPrice)}</AppText>
          </View>
        </View>
        <Chip label={o.status === 'DELIVERED' ? 'Delivered' : o.status === 'CANCELLED' ? 'Cancelled' : `ETA ${o.eta}`} tone="gold" />
      </Surface>

      {o.status !== 'CANCELLED' ? <Surface><Stepper stage={stageOf(o.status)} /></Surface> : null}

      <Surface style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar initials={o.buyer.name.slice(0, 2).toUpperCase()} gold />
        <View style={{ flex: 1 }}>
          <AppText variant="label">{o.buyer.name}</AppText>
          <AppText variant="caption" muted>{[o.buyer.city, o.buyer.country].filter(Boolean).join(', ')}</AppText>
        </View>
        <Chip label="Message" tone="green" onPress={() => chat.mutate(o.buyer.id, { onSuccess: () => router.push('/messages' as never) })} />
      </Surface>

      <Surface>
        <Line k="Unit price" v={`${usd(o.unitPrice)} / MT`} />
        <Line k="Order total" v={usd(o.totalPrice)} />
        <Line k="Incoterm" v={o.incoterm} />
        <Line k="Deliver to" v={o.destinationPort} />
        <Line k="Expected" v={o.eta} last={!o.shippedAt && !o.deliveredAt} />
        {o.shippedAt ? <Line k="Shipped" v={o.shippedAt.slice(0, 10)} last={!o.deliveredAt} /> : null}
        {o.deliveredAt ? <Line k="Delivered" v={o.deliveredAt.slice(0, 10)} last /> : null}
      </Surface>

      {!finished ? (
        <FloatingBar>
          <View style={{ flex: 1 }}><Button title="Cancel" variant="secondary" onPress={cancel} disabled={update.isPending} /></View>
          <View style={{ flex: 1.6 }}><Button title={next.label} onPress={advance} loading={update.isPending} /></View>
        </FloatingBar>
      ) : null}
    </Page>
  );
}
