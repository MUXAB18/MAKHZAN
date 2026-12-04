import { Animated, Pressable, StyleSheet } from 'react-native';
import { theme } from '../../theme';
import { AppText } from './AppText';
import { haptic } from './haptics';
import { usePressScale } from './motion';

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
  const press = usePressScale(0.93);
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={onPress ? { selected: !!selected } : undefined}
      disabled={!onPress}
      onPress={() => {
        haptic.select();
        onPress?.();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      <Animated.View
        style={[styles.chip, { backgroundColor: t.bg }, onPress && styles.tappable, { transform: [{ scale: press.scale }] }]}
      >
        <AppText variant="caption" style={{ color: t.fg, fontWeight: '700' }}>
          {label}
        </AppText>
      </Animated.View>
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
