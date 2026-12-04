import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { AppText, Button, Chip, ProductArt, Surface, TextField, Toggle, haptic, kindOfCategory, theme, useProduct, useUpdateProduct, usd } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { Page } from '../components/Page';
import { Failed, Loader } from '../lib/ui';

function Row({ k, v, last }: { k: string; v: string; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 13, borderBottomWidth: last ? 0 : 1, borderBottomColor: '#EEEDE4' }}>
      <AppText variant="label" muted>{k}</AppText>
      <AppText style={{ fontWeight: '600' }}>{v}</AppText>
    </View>
  );
}

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useProduct(id);
  const update = useUpdateProduct();
  const [from, setFrom] = useState<string>();
  const [to, setTo] = useState<string>();
  const p = q.data;

  if (q.isPending) return <Page><BackButton /><Loader /></Page>;
  if (q.isError || !p) return <Page><BackButton /><Failed what="this product" onRetry={() => void q.refetch()} /></Page>;

  const f = from ?? p.priceFrom;
  const t = to ?? p.priceTo;
  const dirty = f !== p.priceFrom || t !== p.priceTo;
  const save = () =>
    update.mutate(
      { id: p.id, priceFrom: Number(f).toFixed(2), priceTo: Number(t).toFixed(2) },
      {
        onSuccess: () => { haptic.success(); setFrom(undefined); setTo(undefined); },
        onError: () => Alert.alert('Could not save', 'Check the prices (highest must not be below the lowest).'),
      },
    );

  return (
    <Page bottomSpace={40}>
      <BackButton />
      <View style={{ alignItems: 'center' }}><ProductArt kind={kindOfCategory(p.category)} size={140} /></View>
      <View style={{ gap: 6 }}>
        <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34 }}>{p.name}</AppText>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label={p.category.charAt(0) + p.category.slice(1).toLowerCase()} tone="green" />
          <Chip label={p.isActive ? 'Live' : 'Paused'} tone={p.isActive ? 'gold' : 'neutral'} />
        </View>
      </View>
      <Surface style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <AppText variant="label">Visible to buyers</AppText>
          <AppText variant="caption" muted>Paused products are hidden from search.</AppText>
        </View>
        <Toggle value={p.isActive} onValueChange={(v) => update.mutate({ id: p.id, isActive: v })} accessibilityLabel="Visible to buyers" />
      </Surface>
      <Surface>
        <Row k="Price today" v={`${usd(p.priceFrom)}–${usd(p.priceTo)} / MT`} />
        <Row k="Minimum order" v={`${Number(p.moq)} MT`} />
        <Row k="Lead time" v={`${p.leadTimeMinDays}–${p.leadTimeMaxDays} days`} />
        <Row k="Packaging" v={p.packaging ?? '—'} />
        <Row k="Origin" v={p.origin ?? '—'} last />
      </Surface>
      <Surface style={{ gap: 12 }}>
        <AppText variant="label">Update your price (USD per MT)</AppText>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}><TextField label="From" keyboardType="numeric" value={f} onChangeText={setFrom} /></View>
          <View style={{ flex: 1 }}><TextField label="To" keyboardType="numeric" value={t} onChangeText={setTo} /></View>
        </View>
        <Button title="Save prices" onPress={save} loading={update.isPending} disabled={!dirty} />
      </Surface>
    </Page>
  );
}
