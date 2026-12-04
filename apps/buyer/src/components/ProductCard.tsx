import { View } from 'react-native';
import { AppText, Avatar, Chip, ProductArt, Surface, theme } from '@makhzan/mobile-core';
import { money, type Product } from '../data/sample';

export function ProductCard({ product, onPress }: { product: Product; onPress: () => void }) {
  return (
    <Surface onPress={onPress} accessibilityLabel={product.name} style={{ padding: 10 }}>
      <View style={{ height: 150, borderRadius: 21, overflow: 'hidden' }}>
        <ProductArt kind={product.kind} />
      </View>
      <View style={{ padding: 8, gap: 6 }}>
        <AppText variant="heading" numberOfLines={2}>
          {product.name}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Avatar initials={product.initials} size={24} />
          <AppText variant="caption" muted>
            {product.supplier} · {product.city}
          </AppText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <AppText
            style={{
              fontFamily: theme.fonts.display,
              fontSize: 24,
              fontWeight: '700',
              color: theme.colors.primary,
            }}
          >
            {money(product.priceFrom)}
            <AppText variant="caption" muted>
              {' '}
              / MT
            </AppText>
          </AppText>
          <Chip label={`MOQ ${product.moq} MT`} tone="green" />
        </View>
      </View>
    </Surface>
  );
}
