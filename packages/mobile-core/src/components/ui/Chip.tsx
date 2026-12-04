import { Pressable, StyleSheet } from 'react-native';
import { theme } from '../../theme';
import { AppText } from './AppText';

type Tone = 'neutral' | 'green' | 'gold' | 'dark';

const TONES: Record<Tone, { bg: string; fg: string }> = {
  neutral: { bg: theme.colors.surface, fg: theme.colors.text },
  green: { bg: theme.colors.primarySoft, fg: theme.colors.primary },
  gold: { bg: theme.colors.accentSoft, fg: theme.colors.accentInk },
  dark: { bg: theme.colors.primary, fg: theme.colors.onPrimary },
};

interface ChipProps {
  label: string;
  tone?: Tone;
  selected?: boolean;
  onPress?: () => void;
}

/** Small pill: a status badge, or (with onPress) a selectable filter chip. */
export function Chip({ label, tone = 'neutral', selected, onPress }: ChipProps) {
  const t = TONES[selected ? 'dark' : tone];
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={onPress ? { selected: !!selected } : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: t.bg }, onPress && styles.tappable]}
    >
      <AppText variant="caption" style={{ color: t.fg, fontWeight: '700' }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 28,
    paddingHorizontal: 12,
    borderRadius: theme.radii.pill,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tappable: { minHeight: 40, paddingHorizontal: 16 },
});
