import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TOUCH_TARGET, theme } from '../../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

interface Props {
  value: boolean;
  onChange: (value: boolean) => void;
  label: ReactNode;
  accessibilityLabel: string;
  error?: string;
}

export function CheckboxField({ value, onChange, label, accessibilityLabel, error }: Props) {
  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ checked: value }}
        onPress={() => onChange(!value)}
        style={styles.row}
      >
        <View style={[styles.box, value && styles.checked, Boolean(error) && styles.invalid]}>
          {value ? <Icon name="check" size={16} color={theme.colors.onPrimary} /> : null}
        </View>
        <AppText variant="caption" style={styles.label}>
          {label}
        </AppText>
      </Pressable>
      {error ? (
        <AppText variant="caption" accessibilityRole="alert" style={{ color: theme.colors.danger }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: theme.spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: TOUCH_TARGET },
  box: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
  },
  checked: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  invalid: { borderColor: theme.colors.danger },
  label: { flex: 1, color: theme.colors.text },
});
