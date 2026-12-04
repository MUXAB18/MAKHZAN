import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { AppText, Button, Chip, ProductArt, TextField, haptic, kindOfCategory, theme, useCreateProduct } from '@makhzan/mobile-core';
import type { ProductCategory } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { Page } from '../components/Page';

const CATEGORIES: { id: ProductCategory; label: string }[] = [
  { id: 'RICE', label: 'Rice' },
  { id: 'FRUIT', label: 'Fruit' },
  { id: 'SPICES', label: 'Spices' },
  { id: 'CITRUS', label: 'Citrus' },
  { id: 'OTHER', label: 'Other' },
];

const num = (v: string) => Number(v.replace(/[^0-9.]/g, '')) || 0;

export default function AddProductScreen() {
  const router = useRouter();
  const create = useCreateProduct();
  const [category, setCategory] = useState<ProductCategory>('RICE');
  const [f, setF] = useState({ name: '', from: '', to: '', moq: '', min: '', max: '', pack: '', origin: '', desc: '' });
  const [tried, setTried] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  const nameErr = tried && f.name.trim().length < 3 ? 'Give the product a clear name' : undefined;
  const priceErr = tried && (num(f.from) <= 0 || num(f.to) < num(f.from)) ? 'Enter a price range (USD per MT)' : undefined;
  const moqErr = tried && num(f.moq) <= 0 ? 'Minimum order is required' : undefined;
  const leadErr = tried && (num(f.max) < num(f.min) || num(f.max) <= 0) ? 'Enter lead time in days (shortest to longest)' : undefined;

  const save = () => {
    setTried(true);
    if (nameErr !== undefined || f.name.trim().length < 3 || num(f.from) <= 0 || num(f.to) < num(f.from) || num(f.moq) <= 0 || num(f.max) < num(f.min) || num(f.max) <= 0) {
      haptic.error();
      return;
    }
    create.mutate(
      {
        name: f.name.trim(),
        category,
        description: f.desc.trim() || undefined,
        origin: f.origin.trim() || undefined,
        packaging: f.pack.trim() || undefined,
        priceFrom: num(f.from).toFixed(2),
        priceTo: num(f.to).toFixed(2),
        moq: num(f.moq).toFixed(2),
        leadTimeMinDays: Math.round(num(f.min)),
        leadTimeMaxDays: Math.round(num(f.max)),
      },
      {
        onSuccess: () => {
          haptic.success();
          Alert.alert('Product published', 'Buyers can now find it and request quotes.', [{ text: 'Done', onPress: () => router.back() }]);
        },
        onError: (e) => Alert.alert('Could not publish', e instanceof Error ? e.message : 'Please try again.'),
      },
    );
  };

  return (
    <Page bottomSpace={40}>
      <BackButton />
      <AppText variant="display" style={{ fontFamily: theme.fonts.display }}>Add a product</AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <ProductArt kind={kindOfCategory(category)} size={72} />
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {CATEGORIES.map((c) => <Chip key={c.id} label={c.label} selected={c.id === category} onPress={() => setCategory(c.id)} />)}
        </View>
      </View>
      <TextField label="Product name" icon="box" placeholder="e.g. 1121 Basmati Rice, extra long grain" value={f.name} onChangeText={set('name')} error={nameErr} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><TextField label="Price from (USD/MT)" keyboardType="numeric" placeholder="1150" value={f.from} onChangeText={set('from')} error={priceErr} /></View>
        <View style={{ flex: 1 }}><TextField label="Price to (USD/MT)" keyboardType="numeric" placeholder="1240" value={f.to} onChangeText={set('to')} /></View>
      </View>
      <TextField label="Minimum order (MT)" keyboardType="numeric" placeholder="25" value={f.moq} onChangeText={set('moq')} error={moqErr} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><TextField label="Lead time from (days)" keyboardType="numeric" placeholder="14" value={f.min} onChangeText={set('min')} error={leadErr} /></View>
        <View style={{ flex: 1 }}><TextField label="Lead time to (days)" keyboardType="numeric" placeholder="21" value={f.max} onChangeText={set('max')} /></View>
      </View>
      <TextField label="Packaging" placeholder="25 kg bags" value={f.pack} onChangeText={set('pack')} />
      <TextField label="Origin" placeholder="Punjab" value={f.origin} onChangeText={set('origin')} />
      <TextField label="Description (optional)" placeholder="Grade, certifications, anything buyers should know" value={f.desc} onChangeText={set('desc')} multiline />
      <Button title="Publish product" onPress={save} loading={create.isPending} />
    </Page>
  );
}
