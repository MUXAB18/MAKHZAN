import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Icon, theme } from '@makhzan/mobile-core';

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const same = (a: Date, b: Date) => a.getTime() === b.getTime();
const monthLabel = (d: Date) => d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

interface Props {
  visible: boolean;
  value: Date;
  /** Earliest selectable day. */
  min: Date;
  title?: string;
  onConfirm: (d: Date) => void;
  onClose: () => void;
}

/** Bottom sheet with a month grid. Days before `min` are disabled. */
export function DatePickerSheet({ visible, value, min, title = 'Pick a date', onConfirm, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [t] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);
  const [picked, setPicked] = useState(() => startOfDay(value));
  const [month, setMonth] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1));

  if (visible && !mounted) {
    setMounted(true);
    setPicked(startOfDay(value));
    setMonth(new Date(value.getFullYear(), value.getMonth(), 1));
  }

  useEffect(() => {
    if (visible) {
      Animated.timing(t, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else {
      Animated.timing(t, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setMounted(false));
    }
  }, [visible, t]);

  const minDay = startOfDay(min);
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7; // Monday-first
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: count }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)),
  ];
  const canPrev = new Date(month.getFullYear(), month.getMonth(), 0) >= minDay;
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,32,26,0.55)', opacity: t }]}>
        <Pressable accessibilityLabel="Close date picker" style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheet,
          { paddingBottom: Math.max(insets.bottom, 16) + 8, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [560, 0] }) }] },
        ]}
      >
        <View style={styles.grab} />
        <AppText accessibilityRole="header" style={{ fontFamily: theme.fonts.display, fontSize: 26, lineHeight: 32 }}>{title}</AppText>

        <View style={styles.monthRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous month" disabled={!canPrev} onPress={() => shift(-1)} style={[styles.nav, !canPrev && { opacity: 0.35 }]}>
            <Icon name="back" size={22} color={theme.colors.primary} />
          </Pressable>
          <AppText variant="label" style={{ fontSize: 17 }}>{monthLabel(month)}</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => shift(1)} style={styles.nav}>
            <Icon name="next" size={22} color={theme.colors.primary} />
          </Pressable>
        </View>

        <View style={styles.grid}>
          {DAYS.map((d, i) => (
            <View key={`h${i}`} style={styles.cell}>
              <AppText variant="caption" muted style={{ fontWeight: '700' }}>{d}</AppText>
            </View>
          ))}
          {cells.map((d, i) => {
            if (!d) return <View key={`e${i}`} style={styles.cell} />;
            const disabled = d < minDay;
            const on = same(d, picked);
            return (
              <View key={d.getTime()} style={styles.cell}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
                  accessibilityState={{ selected: on, disabled }}
                  disabled={disabled}
                  onPress={() => setPicked(d)}
                  style={[styles.day, on && { backgroundColor: theme.colors.primary }]}
                >
                  <AppText style={{ fontSize: 15, fontWeight: on ? '700' : '500', color: on ? '#fff' : disabled ? '#B9C0B5' : theme.colors.text }}>
                    {d.getDate()}
                  </AppText>
                </Pressable>
              </View>
            );
          })}
        </View>

        <Pressable accessibilityRole="button" onPress={() => onConfirm(picked)} style={styles.cta}>
          <AppText style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>
            Confirm {picked.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
          </AppText>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: theme.colors.background },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#CFD4C8', marginBottom: 10 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 6 },
  nav: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' },
  day: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  cta: { marginTop: 16, height: 56, borderRadius: 28, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
});
