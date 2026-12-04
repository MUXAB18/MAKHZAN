import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { LogoMark } from './Logo';
import { FadeInUp } from './motion';

interface AuthShellProps {
  title: string;
  subtitle?: string;
  /** Small label above the title, e.g. "STEP 1 OF 2". */
  eyebrow?: string;
  /** Hide the back button (first screen of a flow). */
  noBack?: boolean;
  children: ReactNode;
  /** Sits under the card: secondary links such as "New to Makhzan?". */
  footer?: ReactNode;
}

/**
 * Shared frame for sign-in, sign-up and recovery: a deep-green curved header with the title,
 * and a white form card that overlaps it. Keyboard-aware and safe-area aware.
 */
export function AuthShell({ title, subtitle, eyebrow, noBack, children, footer }: AuthShellProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <StatusBar style="light" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: Math.max(insets.bottom, 16) + 16 }}
      >
        <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
          <View style={styles.circleA} />
          <View style={styles.circleB} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {noBack ? (
            <View style={{ height: 46 }} />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/welcome'))}
              style={styles.back}
            >
              <Icon name="back" size={26} color="#fff" />
            </Pressable>
          )}
            <View style={styles.brand}>
              <LogoMark size={30} />
              <AppText style={styles.brandText}>Makhzan</AppText>
            </View>
          </View>
          <FadeInUp style={{ marginTop: 22, gap: 6 }}>
            {eyebrow ? (
              <AppText variant="caption" style={{ color: theme.colors.accent, fontWeight: '700', letterSpacing: 1.4 }}>
                {eyebrow}
              </AppText>
            ) : null}
            <AppText accessibilityRole="header" style={styles.title}>
              {title}
            </AppText>
            {subtitle ? <AppText style={{ color: theme.colors.onDark }}>{subtitle}</AppText> : null}
          </FadeInUp>
        </View>

        <FadeInUp index={2} style={styles.card}>
          {children}
        </FadeInUp>

        {footer ? <View style={styles.footer}>{footer}</View> : null}
        <View style={styles.trust}>
          <Icon name="shield" size={14} color={theme.colors.textMuted} />
          <AppText variant="caption" muted>Secured by Makhzan · your data stays private</AppText>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    paddingHorizontal: 22,
    paddingBottom: 56,
    borderBottomLeftRadius: 38,
    borderBottomRightRadius: 38,
    backgroundColor: theme.colors.primary,
    overflow: 'hidden',
  },
  circleA: {
    position: 'absolute',
    right: -70,
    top: -60,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: theme.colors.primaryRaised,
  },
  circleB: {
    position: 'absolute',
    left: -50,
    bottom: -90,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(224,176,74,0.14)',
  },
  back: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { width: 28, height: 28, borderRadius: 9, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center' },
  brandText: { fontFamily: theme.fonts.display, fontSize: 18, color: '#fff' },
  title: { fontFamily: theme.fonts.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.5, color: '#fff' },
  card: {
    marginTop: -30,
    marginHorizontal: 18,
    padding: 22,
    gap: 16,
    borderRadius: 30,
    backgroundColor: theme.colors.surface,
    ...theme.shadows.float,
  },
  trust: { marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  footer: { marginTop: 18, alignItems: 'center', gap: 2 },
});
