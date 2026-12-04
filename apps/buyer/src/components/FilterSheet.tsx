import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Chip, theme } from '@makhzan/mobile-core';

export interface Filters {
  verifiedOnly: boolean;
  maxMoq: number | null;
  maxPrice: number | null;
}

export const NO_FILTERS: Filters = { verifiedOnly: false, maxMoq: null, maxPrice: null };

export function activeFilterCount(f: Filters): number {
  return Number(f.verifiedOnly) + Number(f.maxMoq !== null) + Number(f.maxPrice !== null);
}

const MOQ = [10, 25, 50, null] as const;
const PRICE = [800, 1200, 2000, null] as const;

interface Props {
  visible: boolean;
  value: Filters;
  resultCount: number;
  onChange: (f: Filters) => void;
  onClose: () => void;
}

/** Bottom sheet: slides up over a dimmed backdrop. */
export function FilterSheet({ visible, value, resultCount, onChange, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [t] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);

  // Mount before animating in (state adjusted during render, as React recommends).
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      Animated.timing(t, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else {
      Animated.timing(t, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setMounted(false));
    }
  }, [visible, t]);

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,32,26,0.55)', opacity: t }]}>
        <Pressable accessibilityLabel="Close filters" style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheet,
          { paddingBottom: Math.max(insets.bottom, 16) + 8, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [520, 0] }) }] },
        ]}
      >
        <View style={styles.grab} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 26, lineHeight: 32 }} accessibilityRole="header">Filters</AppText>
          <Pressable accessibilityRole="button" onPress={() => onChange(NO_FILTERS)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <AppText variant="label" style={{ color: theme.colors.primary }}>Reset</AppText>
          </Pressable>
        </View>

        <AppText variant="label" muted style={{ marginTop: 8 }}>Minimum order up to</AppText>
        <View style={styles.row}>
          {MOQ.map((m) => (
            <Chip key={String(m)} label={m ? `${m} MT` : 'Any'} selected={value.maxMoq === m} onPress={() => onChange({ ...value, maxMoq: m })} />
          ))}
        </View>

        <AppText variant="label" muted style={{ marginTop: 18 }}>Price per MT up to</AppText>
        <View style={styles.row}>
          {PRICE.map((m) => (
            <Chip key={String(m)} label={m ? `$${m.toLocaleString('en-US')}` : 'Any'} selected={value.maxPrice === m} onPress={() => onChange({ ...value, maxPrice: m })} />
          ))}
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <AppText variant="label" style={{ fontSize: 15 }}>Verified suppliers only</AppText>
            <AppText variant="caption" muted>Checked business and trade licence</AppText>
          </View>
          <Switch
            accessibilityLabel="Verified suppliers only"
            value={value.verifiedOnly}
            onValueChange={(v) => onChange({ ...value, verifiedOnly: v })}
            trackColor={{ false: '#D2D8CE', true: theme.colors.primary }}
            thumbColor="#fff"
          />
        </View>

        <Pressable accessibilityRole="button" onPress={onClose} style={styles.cta}>
          <AppText style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>
            Show {resultCount} {resultCount === 1 ? 'product' : 'products'}
          </AppText>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: theme.colors.background,
  },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#CFD4C8', marginBottom: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  switchRow: { marginTop: 20, padding: 14, borderRadius: 22, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', gap: 12 },
  cta: { marginTop: 20, height: 56, borderRadius: 28, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
});
