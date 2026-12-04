import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { AppText, Chip, Icon, ProductArt, Surface, theme, StateView, PressableScale, SkeletonList } from '@makhzan/mobile-core';
import { FilterSheet, NO_FILTERS, activeFilterCount, type Filters } from '../components/FilterSheet';
import { Page } from '../components/Page';
import { SaveButton } from '../components/SaveButton';
import { CATEGORIES, money, useProducts, type Product } from '../data/sample';
import { useCurrency } from '../state/prefs';

const EMOJI: Record<string, string> = { All: '✨', Rice: '🌾', Fruit: '🥭', Spices: '🌶️', Citrus: '🍊' };
const SORTS = ['Newest', 'Price: low', 'Price: high'] as const;
type Sort = (typeof SORTS)[number];

function ResultCard({ p, onPress }: { p: Product; onPress: () => void }) {
  return (
    <Surface onPress={onPress} accessibilityLabel={p.name} style={{ padding: 10 }}>
      <View style={{ height: 176, borderRadius: 22, overflow: 'hidden' }}>
        <ProductArt kind={p.kind} />
        <SaveButton />
        {p.tag ? (
          <View style={{ position: 'absolute', left: 10, top: 10 }}>
            <Chip label={p.tag} tone="gold" />
          </View>
        ) : null}
      </View>
      <View style={{ padding: 8, gap: 8 }}>
        <AppText style={{ fontFamily: theme.fonts.display, fontSize: 20, lineHeight: 26 }} numberOfLines={2}>{p.name}</AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="shield" size={15} filled color={theme.colors.leaf} />
          <AppText variant="caption" muted numberOfLines={1} style={{ flex: 1 }}>{p.supplier} · {p.city}</AppText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View>
            <AppText variant="caption" muted>From</AppText>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 26, lineHeight: 30, color: theme.colors.primary }}>
              {money(p.priceFrom)}
              <AppText variant="caption" muted> / MT</AppText>
            </AppText>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            <Chip label={`MOQ ${p.moq} MT`} tone="green" />
            <AppText variant="caption" muted>{p.leadTime}</AppText>
          </View>
        </View>
      </View>
    </Surface>
  );
}

export default function ExploreScreen() {
  useCurrency();
  const router = useRouter();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('Newest');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sheet, setSheet] = useState(false);
  const products = useProducts();

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.data.filter(
      (p) =>
        (category === 'All' || p.category === category) &&
        `${p.name} ${p.supplier}`.toLowerCase().includes(q) &&
        (!filters.verifiedOnly || p.verified) &&
        (filters.maxMoq === null || p.moq <= filters.maxMoq) &&
        (filters.maxPrice === null || p.priceFrom <= filters.maxPrice),
    );
    if (sort === 'Price: low') list.sort((a, b) => a.priceFrom - b.priceFrom);
    if (sort === 'Price: high') list.sort((a, b) => b.priceFrom - a.priceFrom);
    return list;
  }, [products.data, category, query, sort, filters]);

  const badge = activeFilterCount(filters);
  const reset = () => {
    setCategory('All');
    setQuery('');
    setFilters(NO_FILTERS);
  };

  return (
    <>
      <Page refresh={{ refreshing: products.isRefetching, onRefresh: () => void products.refetch() }} title="Explore" subtitle={`${items.length} ${items.length === 1 ? 'product' : 'products'} from verified suppliers`}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, height: 58, borderRadius: 29, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 10, ...theme.shadows.card }}>
            <Icon name="search" size={22} color={theme.colors.textMuted} />
            <TextInput
              accessibilityLabel="Search products"
              value={query}
              onChangeText={setQuery}
              placeholder="Search products or suppliers"
              placeholderTextColor={theme.colors.textMuted}
              returnKeyType="search"
              style={{ flex: 1, fontSize: 16, color: theme.colors.text, fontFamily: theme.fonts.sans }}
            />
            {query ? (
              <PressableScale accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={20} color={theme.colors.textMuted} />
              </PressableScale>
            ) : null}
          </View>
          <PressableScale accessibilityRole="button" accessibilityLabel={`Filters${badge ? `, ${badge} active` : ''}`} onPress={() => setSheet(true)} style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', ...theme.shadows.card }}>
            <Icon name="filter" size={24} color="#fff" />
            {badge ? (
              <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 22, height: 22, borderRadius: 11, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: theme.colors.background }}>
                <AppText style={{ fontSize: 11, fontWeight: '700', color: '#3A2A05' }}>{badge}</AppText>
              </View>
            ) : null}
          </PressableScale>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {CATEGORIES.map((c) => {
            const on = c === category;
            return (
              <PressableScale
                key={c}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setCategory(c)}
                style={{ height: 46, paddingHorizontal: 16, borderRadius: 23, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: on ? theme.colors.primary : '#fff', ...(on ? theme.shadows.card : {}) }}
              >
                <Text style={{ fontSize: 18 }}>{EMOJI[c]}</Text>
                <AppText variant="label" style={{ color: on ? '#fff' : theme.colors.text }}>{c}</AppText>
              </PressableScale>
            );
          })}
        </ScrollView>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="swap" size={18} color={theme.colors.textMuted} />
          {SORTS.map((s) => (
            <Chip key={s} label={s} tone="green" selected={s === sort} onPress={() => setSort(s)} />
          ))}
        </View>

        {products.isLoading ? (
          <SkeletonList />
        ) : products.isError ? (
          <StateView icon="search" title="Can't reach the marketplace" message="Check your connection and try again." action={{ label: 'Retry', onPress: () => void products.refetch() }} />
        ) : items.length === 0 ? (
          <StateView icon="search" title="Nothing matches" message="Try a different search or clear your filters." action={{ label: 'Clear everything', onPress: reset }} />
        ) : (
          items.map((p) => <ResultCard key={p.id} p={p} onPress={() => router.push(`/product/${p.id}` as never)} />)
        )}
      </Page>
      <FilterSheet visible={sheet} value={filters} resultCount={items.length} onChange={setFilters} onClose={() => setSheet(false)} />
    </>
  );
}
