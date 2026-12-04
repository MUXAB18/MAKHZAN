import { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { AppText, theme } from '@makhzan/mobile-core';

/** Segmented control with a sliding thumb. */
export function Segments<T extends string>({
  value,
  onChange,
  tabs,
}: {
  value: T;
  onChange: (v: T) => void;
  tabs: { id: T; label: string; count?: number }[];
}) {
  const [w, setW] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  const index = tabs.findIndex((t) => t.id === value);
  useEffect(() => {
    Animated.spring(x, { toValue: index, speed: 18, bounciness: 8, useNativeDriver: true }).start();
  }, [x, index]);
  const seg = w > 0 ? (w - 8) / tabs.length : 0;
  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ height: 54, borderRadius: 27, padding: 4, backgroundColor: '#E9E7DC', flexDirection: 'row' }}
    >
      {seg > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 4,
            top: 4,
            width: seg,
            height: 46,
            borderRadius: 23,
            backgroundColor: '#fff',
            ...theme.shadows.card,
            transform: [{ translateX: x.interpolate({ inputRange: tabs.map((_, i) => i), outputRange: tabs.map((_, i) => i * seg) }) }],
          }}
        />
      ) : null}
      {tabs.map((t) => {
        const count = t.count ?? 0;
        const on = t.id === value;
        return (
          <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(t.id)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}>
            <AppText variant="label" style={{ color: on ? theme.colors.primary : theme.colors.textMuted, fontWeight: on ? '700' : '600' }}>{t.label}</AppText>
            {count > 0 ? (
              <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? theme.colors.accent : '#D2D8CE' }}>
                <AppText style={{ fontSize: 11, fontWeight: '700', color: on ? '#3A2A05' : theme.colors.textMuted }}>{count}</AppText>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
