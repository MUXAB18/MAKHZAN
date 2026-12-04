import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { AppText, Avatar, Button, Chip, FloatingBar, ProductArt, Surface, TextField, haptic, kindOfCategory, theme, useQuotation, useQuotationAction, useRespondQuotation, useStartConversation, usd } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { Page } from '../components/Page';
import { Sheet } from '../components/Sheet';
import { Failed, Loader, QUOTE_LABEL, shortName } from '../lib/ui';

function Line({ k, v, last }: { k: string; v: string; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 13, borderBottomWidth: last ? 0 : 1, borderBottomColor: '#EEEDE4' }}>
      <AppText variant="label" muted>{k}</AppText>
      <AppText style={{ fontWeight: '600', flexShrink: 1, textAlign: 'right' }}>{v}</AppText>
    </View>
  );
}

export default function RequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const q = useQuotation(id);
  const respond = useRespondQuotation();
  const decline = useQuotationAction('decline');
  const chat = useStartConversation();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState('');
  const [days, setDays] = useState('7');
  const [note, setNote] = useState('');
  const r = q.data;

  if (q.isPending) return <Page><BackButton /><Loader /></Page>;
  if (q.isError || !r) return <Page><BackButton /><Failed what="this request" onRetry={() => void q.refetch()} /></Page>;

  const qty = Number(r.quantity);
  const p = Number(price.replace(/[^0-9.]/g, '')) || 0;
  const canQuote = r.status === 'REQUESTED' || r.status === 'QUOTED';

  const send = () => {
    if (p <= 0) return haptic.error();
    respond.mutate(
      { id: r.id, unitPrice: p.toFixed(2), validDays: Math.min(60, Math.max(1, Number(days) || 7)), supplierNote: note.trim() || undefined },
      {
        onSuccess: () => {
          haptic.success();
          setOpen(false);
          Alert.alert('Quote sent', `${r.buyer.name} will see your offer of ${usd(p * qty)}.`, [{ text: 'Done', onPress: () => router.back() }]);
        },
        onError: (e) => Alert.alert('Could not send', e instanceof Error ? e.message : 'Please try again.'),
      },
    );
  };
  const refuse = () =>
    Alert.alert('Decline this request?', 'The buyer will be told you cannot supply this order.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Decline', style: 'destructive', onPress: () => decline.mutate(r.id, { onSuccess: () => router.back() }) },
    ]);
  const message = () => chat.mutate(r.buyer.id, { onSuccess: () => router.push('/messages' as never) });

  return (
    <Page bottomSpace={130}>
      <BackButton />
      <Surface dark style={{ gap: 10, overflow: 'hidden', borderRadius: 30, padding: 20 }}>
        <View style={{ position: 'absolute', right: -40, top: -50, width: 190, height: 190, borderRadius: 95, backgroundColor: theme.colors.primaryRaised }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <ProductArt kind={kindOfCategory(r.product.category)} size={60} />
          <View style={{ flex: 1 }}>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, lineHeight: 28, color: '#fff' }}>{shortName(r.product.name)}</AppText>
            <AppText variant="caption" style={{ color: theme.colors.onDark }}>{qty} MT · {r.incoterm} {r.destinationPort}</AppText>
          </View>
        </View>
        <Chip label={QUOTE_LABEL[r.status]} tone="gold" />
      </Surface>

      <Surface style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar initials={r.buyer.name.slice(0, 2).toUpperCase()} gold />
        <View style={{ flex: 1 }}>
          <AppText variant="label">{r.buyer.name}</AppText>
          <AppText variant="caption" muted>{[r.buyer.city, r.buyer.country].filter(Boolean).join(', ')}</AppText>
        </View>
        <Chip label="Message" tone="green" onPress={message} />
      </Surface>

      {r.notes ? (
        <Surface style={{ gap: 6 }}>
          <AppText variant="caption" muted style={{ fontWeight: '700' }}>BUYER NOTES</AppText>
          <AppText>{r.notes}</AppText>
        </Surface>
      ) : null}

      <Surface>
        <Line k="Quantity" v={`${qty} MT`} />
        <Line k="Incoterm" v={r.incoterm} />
        <Line k="Deliver to" v={r.destinationPort} />
        <Line k="Needed by" v={r.neededBy} />
        <Line k="Sample wanted" v={r.wantsSample ? 'Yes' : 'No'} />
        {r.unitPrice ? <Line k="Your quote" v={`${usd(r.unitPrice)} / MT · total ${usd(r.totalPrice ?? 0)}`} last /> : <Line k="Status" v={QUOTE_LABEL[r.status]} last />}
      </Surface>

      {r.orderId ? <Button title="Open the order" onPress={() => router.push(`/order/${r.orderId}` as never)} /> : null}

      {canQuote ? (
        <FloatingBar>
          <View style={{ flex: 1 }}><Button title="Decline" variant="secondary" onPress={refuse} loading={decline.isPending} /></View>
          <View style={{ flex: 1.4 }}><Button title={r.status === 'QUOTED' ? 'Revise quote' : 'Send a quote'} onPress={() => { setPrice(r.unitPrice ? String(Number(r.unitPrice)) : ''); setOpen(true); }} /></View>
        </FloatingBar>
      ) : null}

      <Sheet visible={open} onClose={() => setOpen(false)} title="Your quote" subtitle={`${qty} MT · ${r.incoterm} ${r.destinationPort}`}>
        <TextField label="Price per MT (USD)" keyboardType="numeric" value={price} onChangeText={setPrice} />
        <TextField label="Valid for (days, 1-60)" keyboardType="numeric" value={days} onChangeText={setDays} />
        <TextField label="Note to buyer (optional)" value={note} onChangeText={setNote} placeholder="Packaging, inspection, payment terms…" multiline />
        <Surface style={{ backgroundColor: theme.colors.primarySoft, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <AppText variant="label" style={{ color: theme.colors.primary }}>Order total</AppText>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 24, color: theme.colors.primary }}>{usd(p * qty)}</AppText>
        </Surface>
        <Button title="Send quote" onPress={send} loading={respond.isPending} />
      </Sheet>
    </Page>
  );
}
