import { StyleSheet, View } from 'react-native';
import { theme } from '../../theme';
import { AppText } from './AppText';

type Tone = 'error' | 'success' | 'info';

const tones = {
  error: { bg: theme.colors.dangerSoft, fg: theme.colors.danger },
  success: { bg: theme.colors.successSoft, fg: theme.colors.success },
  info: { bg: theme.colors.primarySoft, fg: theme.colors.primary },
} as const;

/** Inline feedback banner (also used as the form-level error and the success message). */
export function Alert({
  tone = 'info',
  title,
  message,
}: {
  tone?: Tone;
  title?: string;
  message?: string | null;
}) {
  if (!message && !title) return null;
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      style={[styles.box, { backgroundColor: tones[tone].bg }]}
    >
      {title ? (
        <AppText variant="label" style={{ color: tones[tone].fg }}>
          {title}
        </AppText>
      ) : null}
      {message ? (
        <AppText variant="caption" style={{ color: tones[tone].fg }}>
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: theme.radii.md, padding: theme.spacing.md, gap: 2 },
});
