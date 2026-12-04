import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Animated, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Float, Icon, LogoLockup, Nudge, ProductArt, haptic } from '../components/ui';
import { getAppConfig } from '../config/app-config';
import { setOnboarded } from '../lib/onboarding';
import { theme } from '../theme';

type Art = 'discover' | 'quote' | 'ship';

const SLIDES: Record<'BUYER' | 'SUPPLIER', { art: Art; title: string; body: string }[]> = {
  BUYER: [
    { art: 'discover', title: 'Find verified suppliers', body: 'Browse rice, mangoes, spices and citrus from exporters checked by Makhzan.' },
    { art: 'quote', title: 'Request quotes in seconds', body: 'Set your quantity, terms and port. Compare offers side by side and message suppliers directly.' },
    { art: 'ship', title: 'Track every shipment', body: 'Follow your order from the farm gate to your port, with documents in one place.' },
  ],
  SUPPLIER: [
    { art: 'discover', title: 'Reach buyers worldwide', body: 'List your harvest once and be found by verified wholesale buyers.' },
    { art: 'quote', title: 'Answer quotes faster', body: 'Reply to requests, agree terms and keep every conversation in one inbox.' },
    { art: 'ship', title: 'Ship with confidence', body: 'Manage orders, paperwork and delivery updates from your phone.' },
  ],
};

function Illustration({ art, scrollX, index, width }: { art: Art; scrollX: Animated.Value; index: number; width: number }) {
  if (art === 'discover') {
    return (
      <View style={styles.art}>
        <View style={[styles.tile, { left: 10, top: 40, transform: [{ rotate: '-9deg' }] }]}><Float amplitude={12} tilt={1.5} duration={2700}><ProductArt kind="rice" size={118} /></Float></View>
        <View style={[styles.tile, { right: 8, top: 6, transform: [{ rotate: '7deg' }] }]}><Float amplitude={14} tilt={1.5} duration={3100} delay={300}><ProductArt kind="mango" size={130} /></Float></View>
        <View style={[styles.tile, { left: 70, bottom: 4, transform: [{ rotate: '3deg' }] }]}><Float amplitude={10} tilt={2} duration={2400} delay={600}><ProductArt kind="chilli" size={104} /></Float></View>
        <View style={styles.badge}>
          <Icon name="shield" size={16} color={theme.colors.accentInk} filled />
          <AppText variant="caption" style={{ color: theme.colors.accentInk, fontWeight: '700' }}>Verified</AppText>
        </View>
      </View>
    );
  }
  if (art === 'quote') {
    return (
      <View style={[styles.art, { justifyContent: 'center', alignItems: 'center' }]}>
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <ProductArt kind="rice" size={52} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="label">1121 Basmati Rice</AppText>
              <AppText variant="caption" muted>100 MT · CIF Jebel Ali</AppText>
            </View>
          </View>
          <View style={styles.rule} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <AppText variant="caption" muted>Quotation ready</AppText>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 24 }}>$1,185 / MT</AppText>
          </View>
        </View>
        <Animated.View
          style={{
            position: 'absolute',
            bottom: 18,
            right: 0,
            transform: [
              { translateY: scrollX.interpolate({ inputRange: [(index - 1) * width, index * width, (index + 1) * width], outputRange: [60, 0, 60], extrapolate: 'clamp' }) },
              { rotate: '4deg' },
            ],
          }}
        >
          <Float amplitude={10} tilt={1.5} duration={2300}>
            <View style={[styles.card, { width: 190, padding: 12, backgroundColor: theme.colors.accent }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name="chat" size={18} color={theme.colors.accentInk} filled />
                <AppText variant="caption" style={{ color: theme.colors.accentInk, fontWeight: '700' }}>25 kg or jumbo bags?</AppText>
              </View>
            </View>
          </Float>
        </Animated.View>
      </View>
    );
  }
  // Ship slide: the vessel and the route fill sail along as the page settles into view.
  const track = width - 48 - 36;
  const arrive = scrollX.interpolate({ inputRange: [(index - 1) * width, index * width], outputRange: [0, 1], extrapolate: 'clamp' });
  const reach = track * 0.62;
  return (
    <View style={[styles.art, { justifyContent: 'center' }]}>
      <View style={styles.card}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <AppText variant="label">Karachi</AppText>
          <AppText variant="label">Jebel Ali</AppText>
        </View>
        <View style={{ height: 40, justifyContent: 'center' }}>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: theme.colors.primarySoft }} />
          <View style={{ position: 'absolute', height: 4, width: reach, borderRadius: 2, overflow: 'hidden' }}>
            <Animated.View style={{ flex: 1, backgroundColor: theme.colors.primary, transform: [{ translateX: arrive.interpolate({ inputRange: [0, 1], outputRange: [-reach, 0] }) }] }} />
          </View>
          <Animated.View
            style={{
              position: 'absolute',
              left: -18,
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: theme.colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
              ...theme.shadows.card,
              transform: [{ translateX: arrive.interpolate({ inputRange: [0, 1], outputRange: [0, reach] }) }],
            }}
          >
            <Float amplitude={4} tilt={6} duration={1200}>
              <Icon name="ship" size={20} color={theme.colors.accentInk} filled />
            </Float>
          </Animated.View>
        </View>
        <AppText variant="caption" muted>MK-2041 · in transit · arrives in 4 days</AppText>
      </View>
    </View>
  );
}

/** First-run intro: three swipeable slides with parallax art and a morphing page indicator. */
export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { role } = getAppConfig();
  const slides = SLIDES[role === 'SUPPLIER' ? 'SUPPLIER' : 'BUYER'];
  const [scrollX] = useState(() => new Animated.Value(0));
  const [page, setPage] = useState(0);
  const [pager, setPager] = useState<{ scrollTo: (o: { x: number; animated: boolean }) => void } | null>(null);
  const last = page === slides.length - 1;

  const finish = () => {
    haptic.success();
    void setOnboarded(true);
    router.replace('/(auth)/welcome');
  };
  const next = () => {
    if (last) return finish();
    haptic.firm();
    pager?.scrollTo({ x: (page + 1) * width, animated: true });
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20 }]}>
      <StatusBar style="light" />
      <Animated.View style={[styles.circleA, { transform: [{ translateX: scrollX.interpolate({ inputRange: [0, width * 2], outputRange: [0, -width * 0.35] }) }] }]}>
        <Float amplitude={28} duration={4200} style={{ flex: 1 }}><View style={styles.fillA} /></Float>
      </Animated.View>
      <Animated.View style={[styles.circleB, { transform: [{ translateX: scrollX.interpolate({ inputRange: [0, width * 2], outputRange: [0, width * 0.5] }) }] }]}>
        <Float amplitude={22} duration={3400} delay={400} style={{ flex: 1 }}><View style={styles.fillB} /></Float>
      </Animated.View>

      <View style={styles.top}>
        <LogoLockup height={40} />
        {!last ? (
          <Pressable accessibilityRole="button" onPress={finish} hitSlop={12}>
            <AppText variant="label" style={{ color: theme.colors.onDark }}>Skip</AppText>
          </Pressable>
        ) : null}
      </View>

      <Animated.ScrollView
        ref={(r) => setPager(r as never)}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
        onMomentumScrollEnd={(e) => {
          const p = Math.round(e.nativeEvent.contentOffset.x / width);
          if (p !== page) {
            haptic.select();
            setPage(p);
          }
        }}
        style={{ flex: 1 }}
      >
        {slides.map((s, i) => {
          const range = [(i - 1) * width, i * width, (i + 1) * width];
          return (
            <View key={s.title} style={{ width, paddingHorizontal: 24, justifyContent: 'center', gap: 28 }}>
              <Animated.View
                style={{
                  opacity: scrollX.interpolate({ inputRange: range, outputRange: [0, 1, 0], extrapolate: 'clamp' }),
                  transform: [
                    { translateX: scrollX.interpolate({ inputRange: range, outputRange: [width * 0.45, 0, -width * 0.45] }) },
                    { scale: scrollX.interpolate({ inputRange: range, outputRange: [0.85, 1, 0.85], extrapolate: 'clamp' }) },
                  ],
                }}
              >
                <Illustration art={s.art} scrollX={scrollX} index={i} width={width} />
              </Animated.View>
              <Animated.View
                style={{
                  gap: 12,
                  opacity: scrollX.interpolate({ inputRange: range, outputRange: [0, 1, 0], extrapolate: 'clamp' }),
                  transform: [{ translateX: scrollX.interpolate({ inputRange: range, outputRange: [width * 0.2, 0, -width * 0.2] }) }],
                }}
              >
                <AppText accessibilityRole="header" style={styles.title}>{s.title}</AppText>
                <AppText style={{ color: theme.colors.onDark, fontSize: 16, lineHeight: 24 }}>{s.body}</AppText>
              </Animated.View>
            </View>
          );
        })}
      </Animated.ScrollView>

      <View style={styles.footer}>
        <View style={styles.dots} accessibilityLabel={`Page ${page + 1} of ${slides.length}`}>
          {slides.map((_, i) => {
            const range = [(i - 1) * width, i * width, (i + 1) * width];
            return (
              <Animated.View
                key={i}
                style={[
                  styles.dot,
                  {
                    opacity: scrollX.interpolate({ inputRange: range, outputRange: [0.35, 1, 0.35], extrapolate: 'clamp' }),
                    transform: [{ scaleX: scrollX.interpolate({ inputRange: range, outputRange: [1, 3.2, 1], extrapolate: 'clamp' }) }],
                    backgroundColor: theme.colors.accent,
                  },
                ]}
              />
            );
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={next}
          style={({ pressed }) => [styles.cta, pressed && { opacity: 0.9, transform: [{ scale: 0.97 }] }]}
        >
          <AppText variant="label" style={{ color: theme.colors.accentInk, fontSize: 16 }}>{last ? 'Get started' : 'Next'}</AppText>
          <Nudge distance={6}><Icon name="next" size={20} color={theme.colors.accentInk} /></Nudge>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.primary, overflow: 'hidden' },
  circleA: { position: 'absolute', right: -130, top: 120, width: 360, height: 360 },
  circleB: { position: 'absolute', left: -100, bottom: 140, width: 240, height: 240 },
  fillA: { flex: 1, borderRadius: 180, backgroundColor: theme.colors.primaryRaised },
  fillB: { flex: 1, borderRadius: 120, backgroundColor: 'rgba(224,176,74,0.12)' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, height: 44 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { width: 30, height: 30, borderRadius: 10, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center' },
  brandText: { fontFamily: theme.fonts.display, fontSize: 20, color: '#fff' },
  art: { height: 260 },
  tile: { position: 'absolute', ...theme.shadows.float },
  badge: { position: 'absolute', right: 10, bottom: 26, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.colors.accent, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  card: { padding: 18, gap: 12, borderRadius: 26, backgroundColor: theme.colors.surface, ...theme.shadows.float },
  rule: { height: 1, backgroundColor: '#E6E9E1' },
  title: { fontFamily: theme.fonts.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.6, color: '#fff' },
  footer: { paddingHorizontal: 24, gap: 22 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 10, paddingLeft: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cta: { minHeight: 58, borderRadius: 999, backgroundColor: theme.colors.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
