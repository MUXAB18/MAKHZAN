import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Animated, View } from 'react-native';
import {
  AppText,
  Avatar,
  Chip,
  FadeInUp,
  Icon,
  ProductArt,
  Surface,
  theme,
  useGrow, StateView, PressableScale, SkeletonList } from '@makhzan/mobile-core';
import { Page } from '../components/Page';
import { Segments } from '../components/Segments';
import { money, useQuotes, type Quote, type QuoteStatus } from '../data/sample';
import { useCurrency } from '../state/prefs';

const TABS: { id: QuoteStatus; label: string }[] = [
  { id: 'ready', label: 'Ready' },
  { id: 'waiting', label: 'Waiting' },
  { id: 'past', label: 'Past' },
];

/** Thin bar showing how much of the offer's validity is used up. */
function TimeBar({ used, urgent }: { used: number; urgent: boolean }) {
  const grow = useGrow(used);
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: '#EEEDE4', overflow: 'hidden' }}>
      <Animated.View style={{ height: 6, borderRadius: 3, backgroundColor: urgent ? theme.colors.accent : theme.colors.leaf, width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

function ReadyCard({ q, onOpen, onAccept }: { q: Quote; onOpen: () => void; onAccept: () => void }) {
  return (
    <Surface onPress={onOpen} accessibilityLabel={`Quotation for ${q.product.name}`} style={{ padding: 14, gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <ProductArt kind={q.product.kind} size={62} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 18, lineHeight: 24 }} numberOfLines={1}>{q.product.name.split(',')[0]}</AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Avatar initials={q.product.initials} size={20} />
            <AppText variant="caption" muted numberOfLines={1} style={{ flex: 1 }}>{q.product.supplier}</AppText>
          </View>
        </View>
        <Chip label={q.terms} tone="green" />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <AppText variant="caption" muted>{q.qty} MT · total offer</AppText>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 32, lineHeight: 38, color: theme.colors.primary }}>{money(q.total)}</AppText>
        </View>
        <Chip label={q.left} tone={q.urgent ? 'gold' : 'green'} />
      </View>

      <View style={{ gap: 6 }}>
        <TimeBar used={q.used} urgent={q.urgent} />
        <AppText variant="caption" muted>{Math.round((1 - q.used) * 100)}% of the offer period remaining</AppText>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <PressableScale accessibilityRole="button" onPress={onOpen} style={{ flex: 1, height: 48, borderRadius: 24, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center' }}>
          <AppText variant="label">View details</AppText>
        </PressableScale>
        <PressableScale accessibilityRole="button" onPress={onAccept} style={{ flex: 1, height: 48, borderRadius: 24, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}>
          <Icon name="check" size={18} color="#fff" />
          <AppText variant="label" style={{ color: '#fff' }}>Review &amp; accept</AppText>
        </PressableScale>
      </View>
    </Surface>
  );
}

function SimpleCard({ q, onPress }: { q: Quote; onPress: () => void }) {
  const waiting = q.status === 'waiting';
  return (
    <Surface onPress={onPress} accessibilityLabel={q.product.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, opacity: waiting ? 0.95 : 0.85 }}>
      <ProductArt kind={q.product.kind} size={54} />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="label" numberOfLines={1} style={{ fontSize: 15 }}>{q.product.name.split(',')[0]} · {q.qty} MT</AppText>
        <AppText variant="caption" muted numberOfLines={2}>{q.note}</AppText>
      </View>
      <Chip label={q.left} tone={waiting ? 'gold' : 'green'} />
    </Surface>
  );
}

export default function QuotesScreen() {
  useCurrency();
  const router = useRouter();
  const [tab, setTab] = useState<QuoteStatus>('ready');
  const quotes = useQuotes();
  const all = quotes.data;
  const ready = all.filter((q) => q.status === 'ready');
  const openValue = ready.reduce((sum, q) => sum + q.total, 0);
  const items = all.filter((q) => q.status === tab);
  const soonest = ready.filter((q) => q.validUntil).sort((a, b) => a.validUntil!.localeCompare(b.validUntil!))[0];
  const go = (path: string) => router.push(path as never);

  return (
    <Page title="Quotations" subtitle="Compare offers and accept before they expire." refresh={{ refreshing: quotes.isRefetching, onRefresh: () => void quotes.refetch() }}>
      <Surface dark style={{ padding: 20, overflow: 'hidden', borderRadius: 30 }}>
        <View style={{ position: 'absolute', right: -40, top: -50, width: 190, height: 190, borderRadius: 95, backgroundColor: theme.colors.primaryRaised }} />
        <AppText variant="caption" style={{ color: '#A9C9B8', fontWeight: '700', letterSpacing: 1.2 }}>OPEN OFFERS</AppText>
        <AppText style={{ fontFamily: theme.fonts.display, fontSize: 40, lineHeight: 46, color: '#fff' }}>{money(openValue)}</AppText>
        <AppText variant="caption" style={{ color: theme.colors.onDark }}>
          {ready.length === 0 ? 'No offers waiting for you' : `across ${ready.length} ${ready.length === 1 ? 'quotation' : 'quotations'} · the earliest: ${soonest?.left ?? '—'}`}
        </AppText>
      </Surface>

      <Segments
        value={tab}
        onChange={setTab}
        tabs={TABS.map((t) => ({ ...t, count: all.filter((x) => x.status === t.id).length }))}
      />

      {quotes.isLoading ? (
        <SkeletonList />
      ) : quotes.isError ? (
        <StateView icon="doc" title="Can't load quotations" message="Check your connection and try again." action={{ label: 'Retry', onPress: () => void quotes.refetch() }} />
      ) : items.length === 0 ? (
        <StateView key={tab} icon="doc" title="Nothing here yet" message="Request a quotation from any product and it will show up here." action={{ label: 'Browse products', onPress: () => router.push('/explore' as never) }} />
      ) : (
        items.map((q, i) => (
          <FadeInUp key={`${tab}-${q.id}`} index={i}>
            {q.status === 'ready' ? (
              <ReadyCard q={q} onOpen={() => go(`/quote/${q.id}`)} onAccept={() => go(`/quote/${q.id}`)} />
            ) : (
              <SimpleCard q={q} onPress={() => go(q.orderId ? `/order/${q.orderId}` : `/quote/${q.id}`)} />
            )}
          </FadeInUp>
        ))
      )}
    </Page>
  );
}
