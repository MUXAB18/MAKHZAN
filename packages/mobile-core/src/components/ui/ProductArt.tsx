import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

export type ProductKind = 'rice' | 'mango' | 'chilli' | 'citrus';

const ART: Record<ProductKind, { bg: string; ring: string; emoji: string }> = {
  rice: { bg: '#EFE5BF', ring: '#E5D69B', emoji: '🌾' },
  mango: { bg: '#F7D9A0', ring: '#F0C46E', emoji: '🥭' },
  chilli: { bg: '#F4C7BC', ring: '#EBA595', emoji: '🌶️' },
  citrus: { bg: '#F9E3A6', ring: '#F2D17A', emoji: '🍊' },
};

/** Illustrated product tile, used until suppliers upload photos. */
export function ProductArt({
  kind,
  size,
  style,
  emojiSize,
  ringSize,
}: {
  kind: ProductKind;
  size?: number;
  style?: StyleProp<ViewStyle>;
  /** Override the emoji size (hero tiles). */
  emojiSize?: number;
  /** Fixed ring diameter; defaults to 70% of the tile width. */
  ringSize?: number;
}) {
  const art = ART[kind];
  const dim = size ?? 0;
  return (
    <View
      accessible={false}
      style={[
        styles.base,
        { backgroundColor: art.bg },
        size ? { width: dim, height: dim, borderRadius: dim * 0.3 } : styles.fill,
        style,
      ]}
    >
      <View
        style={[
          styles.ring,
          { backgroundColor: art.ring },
          ringSize ? { width: ringSize, height: ringSize, borderRadius: ringSize / 2, aspectRatio: undefined } : null,
        ]}
      />
      <Text style={{ fontSize: emojiSize ?? (size ? dim * 0.5 : 64) }}>{art.emoji}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fill: { alignSelf: 'stretch', flex: 1 },
  ring: { position: 'absolute', width: '70%', aspectRatio: 1, borderRadius: 999, opacity: 0.6 },
});
