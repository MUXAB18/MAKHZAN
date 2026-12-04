import type { ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from '../../theme';
import { haptic } from './haptics';
import { usePressScale } from './motion';

interface SurfaceProps {
  children: ReactNode;
  onPress?: () => void;
  dark?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Rounded premium card. Dark variant is the forest hero card. Tappable cards spring on press. */
export function Surface({ children, onPress, dark, style, accessibilityLabel }: SurfaceProps) {
  const base = [styles.card, dark ? styles.dark : styles.light, style];
  const press = usePressScale(0.975);
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      <Animated.View style={[base, { transform: [{ scale: press.scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: theme.radii.xl, padding: theme.spacing.lg },
  light: { backgroundColor: theme.colors.surface, ...theme.shadows.card },
  dark: { backgroundColor: theme.colors.primary },
});
