import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { theme } from '../../theme';
import { AppText } from './AppText';

const LEVELS = [
  { label: 'Too short', color: '#D9534F' },
  { label: 'Weak', color: '#E58A3A' },
  { label: 'Okay', color: '#E0B04A' },
  { label: 'Strong', color: '#3FA46A' },
  { label: 'Very strong', color: theme.colors.success },
] as const;

export function scorePassword(p: string): number {
  if (p.length < 10) return p.length === 0 ? -1 : 0;
  let s = 1;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 14) s++;
  return Math.min(s, 4);
}

/** Four-segment password strength bar that fills as you type. */
export function StrengthMeter({ password }: { password: string }) {
  const score = scorePassword(password);
  const [fill] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(fill, { toValue: Math.max(score, 0), stiffness: 200, damping: 20, useNativeDriver: false }).start();
  }, [score, fill]);
  if (score < 0) return null;
  const level = LEVELS[score]!;
  return (
    <View style={{ gap: 6, marginTop: -6 }} accessibilityLabel={`Password strength: ${level.label}`}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: '#E3E7DE', overflow: 'hidden' }}>
            <Animated.View style={{ flex: 1, backgroundColor: level.color, opacity: fill.interpolate({ inputRange: [i, i + 1], outputRange: [0, 1], extrapolate: 'clamp' }) }} />
          </View>
        ))}
      </View>
      <AppText variant="caption" style={{ color: level.color, fontWeight: '700' }}>{level.label}</AppText>
    </View>
  );
}
