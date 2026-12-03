import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { TOUCH_TARGET, theme } from '../../theme';
import { AppText } from './AppText';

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
  const textColor = variant === 'primary' ? theme.colors.onPrimary : theme.colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && {
          backgroundColor: pressed ? theme.colors.primaryPressed : theme.colors.primary,
        },
        variant === 'secondary' && styles.secondary,
        variant === 'ghost' && styles.ghost,
        inactive && styles.inactive,
      ]}
    >
      {loading ? <ActivityIndicator color={textColor} /> : null}
      <AppText variant="label" style={{ color: textColor, fontSize: 16 }}>
        {title}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  secondary: {
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.surface,
  },
  ghost: { backgroundColor: 'transparent' },
  inactive: { opacity: 0.55 },
});
