import { Pressable, StyleSheet, View } from 'react-native';
import { theme } from '../../theme';
import { AppText } from './AppText';

interface Props {
  title: string;
  description: string;
  points?: string[];
  selected: boolean;
  onSelect: () => void;
}

/** One option of a "what are you?" radio group. */
export function RoleCard({ title, description, points, selected, onSelect }: Props) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${title}. ${description}`}
      accessibilityState={{ selected, checked: selected }}
      onPress={onSelect}
      style={[styles.card, selected && styles.selected]}
    >
      <View style={styles.header}>
        <AppText variant="heading">{title}</AppText>
        <View style={[styles.radio, selected && styles.radioOn]}>
          {selected ? <View style={styles.dot} /> : null}
        </View>
      </View>
      <AppText muted>{description}</AppText>
      {points?.map((p) => (
        <View key={p} style={styles.point}>
          <AppText style={{ color: theme.colors.accent }}>●</AppText>
          <AppText variant="caption" style={{ flex: 1 }}>
            {p}
          </AppText>
        </View>
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 2,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
  },
  selected: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primary },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.onPrimary },
  point: { flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'flex-start' },
});
