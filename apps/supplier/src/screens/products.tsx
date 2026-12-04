import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AppText, Chip, FadeInUp, Icon, ProductArt, Surface, Toggle, haptic, kindOfCategory, theme, useMyProducts, useUpdateProduct, usd, PressableScale } from '@makhzan/mobile-core';
import { Page } from '../components/Page';
import { Segments } from '../components/Segments';
import { Empty, Failed, Loader, shortName } from '../lib/ui';

type Tab = 'all' | 'live' | 'paused';

export default function ProductsScreen() {
  const router = useRouter();
  const q = useMyProducts();
  const update = useUpdateProduct();
  const [tab, setTab] = useState<Tab>('all');
  const all = q.data ?? [];
  const live = all.filter((l) => l.isActive);
  const list = tab === 'all' ? all : tab === 'live' ? live : all.filter((l) => !l.isActive);

  return (
    <Page title="Products" subtitle="Your catalogue as buyers see it." refresh={{ refreshing: q.isRefetching, onRefresh: () => void q.refetch() }}>
      <PressableScale
        accessibilityRole="button"
        onPress={() => { haptic.tap(); router.push('/add-product' as never); }}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 54, borderRadius: 27, backgroundColor: theme.colors.primary, ...theme.shadows.card }}
      >
        <Icon name="plus" size={22} color="#fff" />
        <AppText variant="label" style={{ color: '#fff', fontSize: 16 }}>Add a product</AppText>
      </PressableScale>

      <Segments value={tab} onChange={setTab} tabs={[{ id: 'all', label: 'All', count: all.length }, { id: 'live', label: 'Live', count: live.length }, { id: 'paused', label: 'Paused' }]} />

      {q.isPending ? <Loader /> : q.isError ? <Failed what="your products" onRetry={() => void q.refetch()} /> : list.length === 0 ? (
        <Empty icon="box" title="Nothing here" message="Add a product to start receiving buyer requests." />
      ) : (
        list.map((l, i) => (
          <FadeInUp key={l.id} index={i}>
            <Surface onPress={() => router.push(`/product/${l.id}` as never)} accessibilityLabel={l.name} style={{ gap: 12, padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <ProductArt kind={kindOfCategory(l.category)} size={64} />
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText style={{ fontFamily: theme.fonts.display, fontSize: 18, lineHeight: 23 }} numberOfLines={2}>{shortName(l.name)}</AppText>
                  <AppText variant="caption" muted>{usd(l.priceFrom)}–{usd(l.priceTo)} / MT · MOQ {Number(l.moq)} MT</AppText>
                </View>
                <Toggle value={l.isActive} onValueChange={(v) => update.mutate({ id: l.id, isActive: v })} accessibilityLabel={`${l.name} live`} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <Chip label={l.isActive ? 'Live' : 'Paused'} tone={l.isActive ? 'green' : 'neutral'} />
                <Chip label={`${l.leadTimeMinDays}–${l.leadTimeMaxDays} days`} />
                {l.origin ? <Chip label={l.origin} /> : null}
              </View>
            </Surface>
          </FadeInUp>
        ))
      )}
    </Page>
  );
}
