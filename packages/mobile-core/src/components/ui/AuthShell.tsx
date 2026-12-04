import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Children, useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../../theme';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { LogoLockup } from './Logo';
import { FadeInUp, Float, RiseWords } from './motion';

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
  const [card] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.sequence([
      Animated.delay(180),
      Animated.spring(card, { toValue: 1, stiffness: 120, damping: 15, mass: 0.9, useNativeDriver: true }),
    ]).start();
  }, [card]);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <StatusBar style="light" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: Math.max(insets.bottom, 16) + 16 }}
      >
        <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
          <Float amplitude={26} duration={3800} style={styles.circleA}><View style={styles.circleFill} /></Float>
          <Float amplitude={20} duration={3200} delay={400} style={styles.circleB}><View style={[styles.circleFill, { backgroundColor: 'rgba(224,176,74,0.14)' }]} /></Float>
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
            <LogoLockup height={40} />
          </View>
          <FadeInUp style={{ marginTop: 22, gap: 6 }}>
            {eyebrow ? (
              <AppText variant="caption" style={{ color: theme.colors.accent, fontWeight: '700', letterSpacing: 1.4 }}>
                {eyebrow}
              </AppText>
            ) : null}
            <View accessibilityRole="header" accessible accessibilityLabel={title}>
              <RiseWords text={title} style={styles.title} delay={120} />
            </View>
            {subtitle ? <AppText style={{ color: theme.colors.onDark }}>{subtitle}</AppText> : null}
          </FadeInUp>
        </View>

        <Animated.View
          style={[
            styles.card,
            {
              opacity: card.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
              transform: [
                { translateY: card.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) },
                { scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
              ],
            },
          ]}
        >
          {Children.toArray(children).map((child, i) => (
            <FadeInUp key={i} index={i + 3}>
              {child}
            </FadeInUp>
          ))}
        </Animated.View>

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
  circleA: { position: 'absolute', right: -70, top: -60, width: 250, height: 250 },
  circleB: { position: 'absolute', left: -50, bottom: -90, width: 170, height: 170 },
  circleFill: { flex: 1, borderRadius: 125, backgroundColor: theme.colors.primaryRaised },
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
