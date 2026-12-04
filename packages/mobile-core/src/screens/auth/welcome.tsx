import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert, AppText, FadeInUp, Float, Icon, LogoLockup, Nudge, Pop, ProductArt, RiseWords, haptic } from '../../components/ui';
import { getAppConfig } from '../../config/app-config';
import { useSessionStore } from '../../stores/session-store';
import { theme } from '../../theme';

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const endedReason = useSessionStore((s) => s.endedReason);
  const { role } = getAppConfig();
  const buyer = role === 'BUYER';

  return (
    <View style={[styles.root, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 20 }]}>
      <StatusBar style="light" />
      <Float amplitude={30} duration={4200} style={styles.circleA}><View style={styles.fillA} /></Float>
      <Float amplitude={24} duration={3400} delay={500} style={styles.circleB}><View style={styles.fillB} /></Float>

      <FadeInUp style={styles.brandRow}>
        <LogoLockup height={50} />
      </FadeInUp>

      <View style={styles.art}>
        <View style={[styles.tile, { left: 8, top: 30, transform: [{ rotate: '-8deg' }] }]}>
          <Pop delay={150}><Float amplitude={12} tilt={1.5} duration={2700}><ProductArt kind="rice" size={120} /></Float></Pop>
        </View>
        <View style={[styles.tile, { right: 6, top: 0, transform: [{ rotate: '6deg' }] }]}>
          <Pop delay={300}><Float amplitude={14} tilt={1.5} duration={3100} delay={300}><ProductArt kind="mango" size={132} /></Float></Pop>
        </View>
        <View style={[styles.tile, { left: 52, bottom: 0, transform: [{ rotate: '4deg' }] }]}>
          <Pop delay={450}><Float amplitude={10} tilt={2} duration={2400} delay={600}><ProductArt kind="chilli" size={104} /></Float></Pop>
        </View>
        <Pop delay={800} style={styles.badge}>
          <Float amplitude={6} duration={2000}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="shield" size={16} color={theme.colors.accentInk} filled />
              <AppText variant="caption" style={{ color: theme.colors.accentInk, fontWeight: '700' }}>Verified suppliers</AppText>
            </View>
          </Float>
        </Pop>
      </View>

      <View style={{ gap: 14 }}>
        <View accessibilityRole="header" accessible accessibilityLabel={buyer ? 'Source Pakistani produce with confidence' : 'Sell your harvest to the world'}>
          <RiseWords text={buyer ? 'Source Pakistani produce with confidence' : 'Sell your harvest to the world'} style={styles.title} delay={500} step={90} />
        </View>
        <FadeInUp index={8}>
          <AppText style={{ color: theme.colors.onDark }}>
            {buyer
              ? 'Request quotes from verified suppliers and exporters, and track every order.'
              : 'Reach verified international wholesale buyers and manage quotes in one place.'}
          </AppText>
        </FadeInUp>
        {endedReason ? (
          <Alert
            tone="info"
            message={
              endedReason === 'revoked'
                ? 'Your access was changed. Please sign in again.'
                : 'Your session has ended. Please sign in again.'
            }
          />
        ) : null}
        <FadeInUp index={10} style={{ gap: 12, marginTop: 6 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              haptic.firm();
              router.push('/(auth)/register');
            }}
            style={({ pressed }) => [styles.cta, pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] }]}
          >
            <AppText variant="label" style={{ color: theme.colors.accentInk, fontSize: 16 }}>
              Get started
            </AppText>
            <Nudge distance={6}><Icon name="next" size={20} color={theme.colors.accentInk} /></Nudge>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              haptic.tap();
              router.push('/(auth)/login');
            }}
            style={({ pressed }) => [styles.ghost, pressed && { opacity: 0.8 }]}
          >
            <AppText variant="label" style={{ color: '#fff', fontSize: 16 }}>
              I already have an account
            </AppText>
          </Pressable>
        </FadeInUp>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.primary, paddingHorizontal: 24, justifyContent: 'space-between', overflow: 'hidden' },
  circleA: { position: 'absolute', right: -120, top: 80, width: 340, height: 340 },
  circleB: { position: 'absolute', left: -90, bottom: 180, width: 220, height: 220 },
  fillA: { flex: 1, borderRadius: 170, backgroundColor: theme.colors.primaryRaised },
  fillB: { flex: 1, borderRadius: 110, backgroundColor: 'rgba(224,176,74,0.12)' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: { width: 38, height: 38, borderRadius: 12, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center' },
  brand: { fontFamily: theme.fonts.display, fontSize: 24, color: '#fff' },
  art: { height: 250, marginVertical: 8 },
  tile: { position: 'absolute', ...theme.shadows.float },
  badge: {
    position: 'absolute',
    right: 14,
    bottom: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.accent,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  title: { fontFamily: theme.fonts.display, fontSize: 36, lineHeight: 42, letterSpacing: -0.6, color: '#fff' },
  cta: { minHeight: 58, borderRadius: 999, backgroundColor: theme.colors.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  ghost: { minHeight: 54, borderRadius: 999, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' },
});
