import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Animated, View } from 'react-native';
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
  useGrow,
  useQuotation,
  useQuotationAction,
  useStartConversation, PressableScale } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { Page } from '../components/Page';
import { money, toQuote, type Quote } from '../data/sample';
import { useCurrency } from '../state/prefs';

function TimeBar({ used }: { used: number }) {
  const grow = useGrow(used);
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
      <Animated.View style={{ height: 8, borderRadius: 4, backgroundColor: theme.colors.accent, width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

function Line({ k, v, strong, last }: { k: string; v: string; strong?: boolean; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: '#EEEDE4' }}>
      <AppText variant="label" muted={!strong} style={strong ? { fontSize: 16 } : undefined}>{k}</AppText>
      <AppText style={strong ? { fontFamily: theme.fonts.display, fontSize: 22, color: theme.colors.primary } : { fontWeight: '600' }}>{v}</AppText>
    </View>
  );
}

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

function Detail({ q }: { q: Quote }) {
  useCurrency();
  const router = useRouter();
  const accept = useQuotationAction('accept');
  const decline = useQuotationAction('decline');
  const cancel = useQuotationAction('cancel');
  const chat = useStartConversation();
  const busy = accept.isPending || decline.isPending || cancel.isPending;
  const error = (accept.error ?? decline.error ?? cancel.error) as Error | null;

  const message = () =>
    chat.mutate(q.product.supplierId, {
      onSuccess: (c) => router.push({ pathname: '/messages' as never, params: { c: c.id } }),
    });

  const onAccept = () =>
    Alert.alert('Accept this offer?', `You are agreeing to buy ${q.qty} MT for ${money(q.total)}. The supplier will be notified and an order is created.`, [
      { text: 'Not yet', style: 'cancel' },
      {
        text: 'Accept offer',
        onPress: () =>
          accept.mutate(q.id, {
            onSuccess: (r) => {
              const orderId = (r as { orderId?: string | null }).orderId;
              router.replace((orderId ? `/order/${orderId}` : '/orders') as never);
            },
          }),
      },
    ]);
  const onDecline = () =>
    Alert.alert('Decline this offer?', 'The supplier will be told you are not going ahead.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Decline', style: 'destructive', onPress: () => decline.mutate(q.id, { onSuccess: () => router.back() }) },
    ]);
  const onCancel = () =>
    Alert.alert('Cancel this request?', 'The supplier will no longer be asked to quote.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel request', style: 'destructive', onPress: () => cancel.mutate(q.id, { onSuccess: () => router.back() }) },
    ]);

  const ready = q.state === 'QUOTED';
  const waiting = q.state === 'REQUESTED';

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Page bottomSpace={150}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <BackButton />
          <Chip label={q.left} tone={ready ? 'gold' : 'green'} />
        </View>

        <Surface dark style={{ padding: 22, gap: 6, overflow: 'hidden', borderRadius: 32 }}>
          <View style={{ position: 'absolute', right: -50, top: -60, width: 230, height: 230, borderRadius: 115, backgroundColor: theme.colors.primaryRaised }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <ProductArt kind={q.product.kind} size={48} />
            <View style={{ flex: 1 }}>
              <AppText variant="label" style={{ color: '#fff' }} numberOfLines={1}>{q.product.name.split(',')[0]}</AppText>
              <AppText variant="caption" style={{ color: theme.colors.onDark }}>{q.qty} MT · {q.terms} {q.port}</AppText>
            </View>
          </View>
          <AppText variant="caption" style={{ marginTop: 10, color: '#A9C9B8', fontWeight: '700', letterSpacing: 1.2 }}>{q.total > 0 ? 'TOTAL OFFER' : 'AWAITING OFFER'}</AppText>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 52, lineHeight: 58, color: '#fff' }}>{q.total > 0 ? money(q.total) : '—'}</AppText>
          {q.unitPrice > 0 ? <AppText variant="caption" style={{ color: theme.colors.onDark }}>{money(q.unitPrice)} per MT</AppText> : null}
          {ready ? (
            <View style={{ marginTop: 14, gap: 6 }}>
              <TimeBar used={q.used} />
              <AppText variant="caption" style={{ color: theme.colors.onDark }}>Valid until {fmt(q.validUntil)} · {q.left}</AppText>
            </View>
          ) : null}
        </Surface>

        <Surface style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
          <Avatar initials={q.product.initials} size={50} />
          <View style={{ flex: 1 }}>
            <AppText variant="label" style={{ fontSize: 16 }}>{q.product.supplier}</AppText>
            <AppText variant="caption" muted>{waiting ? 'Reviewing your request' : 'Your supplier'}</AppText>
          </View>
          <PressableScale accessibilityRole="button" accessibilityLabel="Message supplier" onPress={message} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="chat" size={21} color={theme.colors.primary} />
          </PressableScale>
        </Surface>

        <View>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, marginBottom: 10 }} accessibilityRole="header">Your request</AppText>
          <Surface style={{ paddingVertical: 2 }}>
            <Line k="Quantity" v={`${q.qty} MT`} />
            <Line k="Trade terms" v={q.terms} />
            <Line k="Deliver to" v={q.port} />
            <Line k="Needed by" v={fmt(q.neededBy)} />
            <Line k="Requested" v={fmt(q.createdAt)} last />
          </Surface>
        </View>

        {q.total > 0 ? (
          <View>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, marginBottom: 10 }} accessibilityRole="header">Offer</AppText>
            <Surface style={{ paddingVertical: 2 }}>
              <Line k={`${q.qty} MT × ${money(q.unitPrice)}`} v={money(q.total)} />
              <Line k="Total" v={money(q.total)} strong last />
            </Surface>
          </View>
        ) : null}

        {q.note ? (
          <View>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, marginBottom: 10 }} accessibilityRole="header">Note from the supplier</AppText>
            <Surface><AppText>{q.note}</AppText></Surface>
          </View>
        ) : null}

        {error ? <AppText accessibilityRole="alert" style={{ color: theme.colors.danger }}>{error.message}</AppText> : null}

        {q.orderId ? (
          <PressableScale accessibilityRole="button" onPress={() => router.push(`/order/${q.orderId}` as never)} style={{ height: 54, borderRadius: 27, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
            <Icon name="box" size={20} color="#fff" />
            <AppText variant="label" style={{ color: '#fff' }}>View order</AppText>
          </PressableScale>
        ) : null}
      </Page>

      {ready ? (
        <FloatingBar>
          <PressableScale accessibilityRole="button" disabled={busy} onPress={onDecline} style={{ width: 112, height: 56, borderRadius: 28, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center' }}>
            <AppText variant="label" style={{ fontSize: 15 }}>Decline</AppText>
          </PressableScale>
          <PressableScale accessibilityRole="button" disabled={busy} onPress={onAccept} style={{ flex: 1, height: 56, borderRadius: 28, backgroundColor: theme.colors.primary, opacity: busy ? 0.6 : 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
            <Icon name="check" size={20} color="#fff" />
            <AppText style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>{accept.isPending ? 'Accepting…' : 'Accept offer'}</AppText>
          </PressableScale>
        </FloatingBar>
      ) : waiting ? (
        <FloatingBar>
          <PressableScale accessibilityRole="button" disabled={busy} onPress={onCancel} style={{ flex: 1, height: 56, borderRadius: 28, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center' }}>
            <AppText variant="label" style={{ fontSize: 15 }}>Cancel request</AppText>
          </PressableScale>
        </FloatingBar>
      ) : null}
    </View>
  );
}

export default function QuoteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const live = useQuotation(id);
  if (live.data) return <Detail q={toQuote(live.data)} />;
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background, justifyContent: 'center' }}>
      <StateView icon="doc" title={live.isError ? 'Quotation not found' : 'Loading quotation'} message={live.isError ? 'It may have been removed.' : 'Fetching the latest offer.'} />
    </View>
  );
}
