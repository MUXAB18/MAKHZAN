import { StyleSheet, View } from 'react-native';
import { theme } from '../../theme';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type Tone = 'error' | 'success' | 'info';

const tones: Record<Tone, { bg: string; fg: string; icon: IconName }> = {
  error: { bg: theme.colors.dangerSoft, fg: theme.colors.danger, icon: 'alert' },
  success: { bg: theme.colors.successSoft, fg: theme.colors.success, icon: 'check' },
  info: { bg: theme.colors.primarySoft, fg: theme.colors.primary, icon: 'info' },
};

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
  const t = tones[tone];
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      style={[styles.box, { backgroundColor: t.bg }]}
    >
      <View style={[styles.badge, { backgroundColor: t.fg }]}>
        <Icon name={t.icon} size={14} color="#fff" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        {title ? (
          <AppText variant="label" style={{ color: t.fg }}>
            {title}
          </AppText>
        ) : null}
        {message ? (
          <AppText variant="caption" style={{ color: t.fg }}>
            {message}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: 10, borderRadius: 18, padding: 14, alignItems: 'flex-start' },
  badge: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
});
