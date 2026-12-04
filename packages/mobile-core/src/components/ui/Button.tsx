import { ActivityIndicator, Animated, Pressable, StyleSheet } from 'react-native';
import { TOUCH_TARGET, theme } from '../../theme';
import { AppText } from './AppText';
import { haptic } from './haptics';
import { usePressScale } from './motion';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  /** Shows a spinner and blocks presses while an action is in flight. */
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  accessibilityHint,
}: ButtonProps) {
  const inactive = disabled || loading;
  const press = usePressScale(0.96);
  const textColor = variant === 'primary' ? theme.colors.onPrimary : theme.colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      <Animated.View
        style={[
          styles.base,
          variant === 'primary' && styles.primary,
          variant === 'secondary' && styles.secondary,
          variant === 'ghost' && styles.ghost,
          inactive && styles.inactive,
          { transform: [{ scale: press.scale }] },
        ]}
      >
        {loading ? <ActivityIndicator color={textColor} /> : null}
        <AppText variant="label" style={{ color: textColor, fontSize: 16 }}>
          {title}
        </AppText>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TOUCH_TARGET + 4,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  primary: { backgroundColor: theme.colors.primary, ...theme.shadows.card },
  secondary: {
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.surface,
  },
  ghost: { backgroundColor: 'transparent' },
  inactive: { opacity: 0.55 },
});
