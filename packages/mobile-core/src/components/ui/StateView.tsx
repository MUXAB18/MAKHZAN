import { Pressable, StyleSheet, View } from 'react-native';
import { theme } from '../../theme';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { FadeInUp } from './motion';

type Tone = 'empty' | 'error' | 'offline';

const TONE: Record<Tone, { bg: string; fg: string; ring: string }> = {
  empty: { bg: theme.colors.primarySoft, fg: theme.colors.primary, ring: 'rgba(15,61,43,0.08)' },
  error: { bg: theme.colors.dangerSoft, fg: theme.colors.danger, ring: 'rgba(179,64,47,0.1)' },
  offline: { bg: theme.colors.accentSoft, fg: theme.colors.accentInk, ring: 'rgba(224,176,74,0.2)' },
};

interface Action {
  label: string;
  onPress: () => void;
}

interface StateViewProps {
  icon: IconName;
  title: string;
  message?: string;
  tone?: Tone;
  action?: Action;
  /** Quieter second action, e.g. "Go home". */
  secondary?: Action;
  /** Fill the screen and centre (full-page states) instead of sitting inline in a list. */
  fill?: boolean;
}

/** Shared empty, error and offline state: a layered icon badge, a serif title, a short message and actions. */
export function StateView({ icon, title, message, tone = 'empty', action, secondary, fill }: StateViewProps) {
  const t = TONE[tone];
  return (
    <FadeInUp style={[styles.wrap, fill && styles.fill]}>
      <View style={[styles.outer, { backgroundColor: t.ring }]}>
        <View style={[styles.inner, { backgroundColor: t.bg }]}>
          <Icon name={icon} size={44} color={t.fg} filled />
        </View>
      </View>
      <AppText accessibilityRole="header" center style={styles.title}>
        {title}
      </AppText>
      {message ? (
        <AppText muted center style={styles.message}>
          {message}
        </AppText>
      ) : null}
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          style={({ pressed }) => [styles.primary, { backgroundColor: tone === 'error' ? theme.colors.danger : theme.colors.primary }, pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] }]}
        >
          <AppText style={{ color: '#fff', fontWeight: '700' }}>{action.label}</AppText>
        </Pressable>
      ) : null}
      {secondary ? (
        <Pressable accessibilityRole="button" onPress={secondary.onPress} style={styles.secondary}>
          <AppText variant="label" style={{ color: theme.colors.primary }}>
            {secondary.label}
          </AppText>
        </Pressable>
      ) : null}
    </FadeInUp>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 10, paddingVertical: 40, paddingHorizontal: 24 },
  fill: { flex: 1, justifyContent: 'center', backgroundColor: theme.colors.background },
  outer: { width: 140, height: 140, borderRadius: 70, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  inner: { width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: theme.fonts.display, fontSize: 26, lineHeight: 32 },
  message: { maxWidth: 280 },
  primary: { marginTop: 10, minHeight: 52, paddingHorizontal: 30, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  secondary: { minHeight: 46, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
});
