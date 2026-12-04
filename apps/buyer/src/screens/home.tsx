import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppText,
  Avatar,
  Chip,
  FadeInUp,
  Icon,
  ProductArt,
  Surface,
  haptic,
  theme,
  useSessionStore,
} from '@makhzan/mobile-core';
import { Page } from '../components/Page';
import { SaveButton } from '../components/SaveButton';
import { money, useOrders, useProducts, useQuotes, type Product } from '../data/sample';
import { RouteLine } from './orders';
import { LineChart } from '../components/LineChart';
import { HOME_BOARD, changeOf, series } from '../data/prices';
import { useT, type TFn } from '../state/i18n';
import { useCurrency } from '../state/prefs';
import { ChangePill } from './prices';

const DISPLAY = theme.fonts.display;
const TABULAR = { fontVariant: ['tabular-nums' as const] };
const TILE_W = 252;
const TILE_GAP = 14;
const STEP = TILE_W + TILE_GAP;

const CROPS = [
  { label: 'Rice', emoji: '🌾', bg: '#EFE5BF', ink: '#4A3F12' },
  { label: 'Fruit', emoji: '🥭', bg: '#F7D9A0', ink: '#5A3A0C' },
  { label: 'Spices', emoji: '🌶️', bg: '#F4C7BC', ink: '#5E2418' },
  { label: 'Citrus', emoji: '🍊', bg: '#F9E3A6', ink: '#5A4210' },
] as const;

/** Stable 7-day history for the home board (so the charts do not redraw on every render). */
const HOME_SERIES = HOME_BOARD.map((c) => series(c, 7));

function greeting(t: TFn): string {
  const h = new Date().getHours();
  return t(h < 12 ? 'greet.morning' : h < 18 ? 'greet.afternoon' : 'greet.evening');
}

/* ---------- motion helpers ---------- */

/** Loops a 0 -> 1 -> 0 value. */
function useBreath(duration: number, delay = 0, native = true) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, duration, delay, native]);
  return v;
}

/** Gently bobs and tilts its child, like produce on a swell. */
function Float({ children, delay = 0, amp = 7, style }: { children: ReactNode; delay?: number; amp?: number; style?: StyleProp<ViewStyle> }) {
  const v = useBreath(2300, delay);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        style,
        {
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -amp] }) },
            { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-5deg', '5deg'] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Number that counts up once on mount. */
function Figure({ to, color, size = 64, format }: { to: number; color: string; size?: number; format?: (n: number) => string }) {
  const [v] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = v.addListener(({ value }) => setShown(Math.round(value)));
    Animated.timing(v, { toValue: to, duration: 1000, delay: 350, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => v.removeListener(id);
  }, [v, to]);
  return (
    <Text style={{ fontFamily: DISPLAY, fontSize: size, lineHeight: size * 1.05, color, ...TABULAR }}>
      {format ? format(shown) : shown}
    </Text>
  );
}

/** Pulsing "live" dot. */
function LiveDot({ color }: { color: string }) {
  const v = useBreath(900);
  return (
    <View style={{ width: 14, height: 14, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: 14,
          height: 14,
          borderRadius: 7,
          backgroundColor: color,
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.6] }) }],
        }}
      />
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
    </View>
  );
}

/** Endless price marquee: the commodity tape of the trading floor. */
function Ticker({ onPress }: { onPress: () => void }) {
  const t = useT();
  const [w, setW] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!w) return;
    x.setValue(0);
    const loop = Animated.loop(Animated.timing(x, { toValue: -w, duration: w * 38, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [w, x]);

  const items = HOME_BOARD.map((m) => {
    const change = changeOf(m, 7);
    const up = change >= 0;
    return (
      <View key={m.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 26 }}>
        <AppText variant="caption" style={{ color: theme.colors.onDark, fontWeight: '700' }}>{m.label}</AppText>
        <AppText variant="caption" style={{ color: '#fff', fontWeight: '800', ...TABULAR }}>{money(m.price)}</AppText>
        <AppText variant="caption" style={{ color: up ? '#7FD6A0' : '#F29D8F', fontWeight: '800' }}>
          {up ? '▲' : '▼'} {Math.abs(change).toFixed(1)}%
        </AppText>
      </View>
    );
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Live commodity prices"
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={{ height: 42, borderRadius: 21, backgroundColor: theme.colors.primary, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' }}
    >
      <View style={{ height: '100%', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.colors.primaryRaised, zIndex: 2 }}>
        <LiveDot color={theme.colors.accent} />
        <AppText variant="caption" style={{ color: theme.colors.accent, fontWeight: '800', letterSpacing: 1.2 }}>{t('home.live')}</AppText>
      </View>
      <View style={{ flex: 1, overflow: 'hidden', paddingLeft: 14 }}>
        <Animated.View style={{ flexDirection: 'row', transform: [{ translateX: x }] }}>
          <View style={{ flexDirection: 'row' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>{items}</View>
          <View style={{ flexDirection: 'row' }}>{items}</View>
        </Animated.View>
      </View>
    </Pressable>
  );
}

function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
      <AppText accessibilityRole="header" style={{ fontFamily: DISPLAY, fontSize: 24, lineHeight: 30 }}>
        {title}
      </AppText>
      {action ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <AppText variant="label" style={{ color: theme.colors.primary, fontSize: 14 }}>{action}</AppText>
          <Icon name="next" size={16} color={theme.colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

function RoundButton({ icon, label, onPress, badge }: { icon: 'chat' | 'bell'; label: string; onPress: () => void; badge?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: pressed ? 0.92 : 1 }],
        ...theme.shadows.card,
      })}
    >
      <Icon name={icon} size={22} color={theme.colors.text} />
      {badge ? (
        <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: theme.colors.background }}>
          <Text style={{ fontSize: 11, fontWeight: '800', color: theme.colors.accentInk }}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function ProductTile({ p, onPress }: { p: Product; onPress: () => void }) {
  return (
    <View style={{ width: TILE_W }}>
      <Surface onPress={onPress} accessibilityLabel={p.name} style={{ padding: 8 }}>
        <View style={{ height: 150, borderRadius: 22, overflow: 'hidden' }}>
          <ProductArt kind={p.kind} emojiSize={76} ringSize={124} />
          <SaveButton />
          {p.tag ? (
            <View style={{ position: 'absolute', left: 10, top: 10 }}>
              <Chip label={p.tag} tone="gold" />
            </View>
          ) : null}
        </View>
        <View style={{ padding: 8, gap: 6 }}>
          <AppText style={{ fontFamily: DISPLAY, fontSize: 18, lineHeight: 24 }} numberOfLines={1}>
            {p.name.split(',')[0]}
          </AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="shield" size={14} filled color={theme.colors.leaf} />
            <AppText variant="caption" muted numberOfLines={1} style={{ flex: 1 }}>{p.supplier}</AppText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <AppText style={{ fontFamily: DISPLAY, fontSize: 24, lineHeight: 28, color: theme.colors.primary, ...TABULAR }}>
              {money(p.priceFrom)}
              <AppText variant="caption" muted> / MT</AppText>
            </AppText>
            <Chip label={`MOQ ${p.moq}`} tone="green" />
          </View>
        </View>
      </Surface>
    </View>
  );
}

/** Snapping carousel: the centred card grows, its neighbours recede, and the dots stretch. */
function FeaturedCarousel({ products: PRODUCTS, onOpen }: { products: Product[]; onOpen: (id: string) => void }) {
  const [x] = useState(() => new Animated.Value(0));
  return (
    <View style={{ gap: 12 }}>
      <Animated.ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={STEP}
        decelerationRate="fast"
        style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 10, gap: TILE_GAP }}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: true })}
      >
        {PRODUCTS.map((p, i) => {
          const range = [(i - 1) * STEP, i * STEP, (i + 1) * STEP];
          return (
            <Animated.View
              key={p.id}
              style={{
                opacity: x.interpolate({ inputRange: range, outputRange: [0.72, 1, 0.72], extrapolate: 'clamp' }),
                transform: [{ scale: x.interpolate({ inputRange: range, outputRange: [0.93, 1, 0.93], extrapolate: 'clamp' }) }],
              }}
            >
              <ProductTile p={p} onPress={() => onOpen(p.id)} />
            </Animated.View>
          );
        })}
      </Animated.ScrollView>
      {PRODUCTS.length > 1 ? <View style={{ alignSelf: 'center', flexDirection: 'row', gap: 8 }}>
        {PRODUCTS.map((p) => (
          <View key={p.id} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.primary, opacity: 0.22 }} />
        ))}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: theme.colors.primary,
            transform: [
              {
                translateX: x.interpolate({
                  inputRange: [0, STEP * (PRODUCTS.length - 1)],
                  outputRange: [0, 14 * (PRODUCTS.length - 1)],
                  extrapolate: 'clamp',
                }),
              },
              {
                scaleX: x.interpolate({
                  inputRange: Array.from({ length: (PRODUCTS.length - 1) * 2 + 1 }, (_, k) => (k * STEP) / 2),
                  outputRange: Array.from({ length: (PRODUCTS.length - 1) * 2 + 1 }, (_, k) => (k % 2 === 0 ? 1 : 3.4)),
                  extrapolate: 'clamp',
                }),
              },
            ],
          }}
        />
      </View> : null}
    </View>
  );
}

export default function HomeScreen() {
  const currency = useCurrency();
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useSessionStore((s) => s.user);
  const name = user?.email?.split('@')[0] ?? 'there';
  const go = (path: string) => router.push(path as never);
  const [scrollY] = useState(() => new Animated.Value(0));

  const PRODUCTS = useProducts().data;
  const QUOTES = useQuotes().data;
  const ORDERS = useOrders().data;
  const ready = QUOTES.filter((q) => q.status === 'ready');
  const inTransit = ORDERS.filter((o) => o.status === 'In transit');
  const delivered = ORDERS.filter((o) => o.status === 'Delivered');
  const urgent = ready.find((q) => q.urgent) ?? ready[0];
  const live = inTransit[0];
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  const heroShift = scrollY.interpolate({ inputRange: [0, 400], outputRange: [0, 40], extrapolate: 'clamp' });
  const orbShift = scrollY.interpolate({ inputRange: [0, 400], outputRange: [0, 90], extrapolate: 'clamp' });
  const compactOpacity = scrollY.interpolate({ inputRange: [60, 120], outputRange: [0, 1], extrapolate: 'clamp' });
  const compactShift = scrollY.interpolate({ inputRange: [60, 120], outputRange: [-12, 0], extrapolate: 'clamp' });

  const compactHeader = (
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        paddingTop: insets.top + 6,
        paddingBottom: 10,
        paddingHorizontal: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'rgba(246,244,236,0.96)',
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
        opacity: compactOpacity,
        transform: [{ translateY: compactShift }],
      }}
    >
      <Pressable accessibilityRole="button" accessibilityLabel="Open account" onPress={() => go('/profile')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar initials={name.slice(0, 2).toUpperCase()} size={34} gold />
        <AppText style={{ fontFamily: DISPLAY, fontSize: 20, lineHeight: 26, color: theme.colors.primary }}>Makhzan</AppText>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Notifications, 3 unread" onPress={() => go('/notifications')} hitSlop={10}>
        <Icon name="bell" size={24} color={theme.colors.text} />
        <View style={{ position: 'absolute', top: -3, right: -4, width: 12, height: 12, borderRadius: 6, backgroundColor: theme.colors.accent, borderWidth: 2, borderColor: theme.colors.background }} />
      </Pressable>
    </Animated.View>
  );

  return (
    <Page bottomSpace={170} scrollY={scrollY} overlay={compactHeader}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open account" onPress={() => go('/profile')}>
          <Avatar initials={name.slice(0, 2).toUpperCase()} size={48} gold />
        </Pressable>
        <View style={{ flex: 1 }}>
          <AppText variant="caption" muted>{today}</AppText>
          <AppText accessibilityRole="header" style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 28 }} numberOfLines={1}>
            {greeting(t)}, <AppText style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 28, color: theme.colors.leaf }}>{name}</AppText>
          </AppText>
        </View>
        <RoundButton icon="chat" label="Messages" onPress={() => go('/messages')} />
        <RoundButton icon="bell" label="Notifications, 3 unread" onPress={() => go('/notifications')} badge={3} />
      </View>

      {/* Search */}
      <Pressable
        accessibilityRole="search"
        accessibilityLabel="Search products"
        onPress={() => {
          haptic.tap();
          go('/explore');
        }}
        style={({ pressed }) => ({ height: 58, borderRadius: 29, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 6, gap: 10, transform: [{ scale: pressed ? 0.98 : 1 }], ...theme.shadows.card })}
      >
        <Icon name="search" size={22} color={theme.colors.textMuted} />
        <AppText style={{ flex: 1, color: theme.colors.textMuted, fontSize: 16 }} numberOfLines={1}>{t('home.search')}</AppText>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="filter" size={22} color="#fff" />
        </View>
      </Pressable>

      {/* Live price tape */}
      <Ticker onPress={() => go('/prices')} />

      {/* Desk hero (parallax) */}
      <Animated.View style={{ transform: [{ translateY: heroShift }] }}>
        <Surface dark style={{ padding: 22, gap: 18, overflow: 'hidden', borderRadius: 32 }}>
          <Animated.View style={{ position: 'absolute', right: -60, top: -70, width: 240, height: 240, borderRadius: 120, backgroundColor: theme.colors.primaryRaised, transform: [{ translateY: orbShift }] }} />
          <Animated.View style={{ position: 'absolute', left: -50, bottom: -80, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(224,176,74,0.12)', transform: [{ translateY: Animated.multiply(orbShift, -0.5) }] }} />
          <Float style={{ position: 'absolute', right: 22, top: 18 }} amp={8}>
            <Text style={{ fontSize: 44 }}>🌾</Text>
          </Float>
          <Float style={{ position: 'absolute', right: 74, top: 62 }} amp={6} delay={500}>
            <Text style={{ fontSize: 28, opacity: 0.9 }}>🥭</Text>
          </Float>

          <Pressable accessibilityRole="button" accessibilityLabel="Open quotes" onPress={() => go('/quotes')} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
            <Figure to={ready.length} color={theme.colors.accent} size={76} />
            <View style={{ paddingBottom: 8, flex: 1 }}>
              <AppText style={{ fontFamily: DISPLAY, fontSize: 20, lineHeight: 24, color: '#fff' }}>{t('home.need1')}</AppText>
              <AppText style={{ fontFamily: DISPLAY, fontSize: 20, lineHeight: 24, color: '#fff' }}>{t('home.need2')}</AppText>
            </View>
          </Pressable>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[
              { n: inTransit.length, label: t('home.inTransit') },
              { n: delivered.length, label: t('home.delivered') },
              { n: ORDERS.length, label: t('home.allOrders') },
            ].map((s, i) => (
              <FadeInUp key={s.label} index={4 + i} style={{ flex: 1 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${s.n} ${s.label}`}
                  onPress={() => {
                    haptic.tap();
                    go('/orders');
                  }}
                  style={({ pressed }) => ({ borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: pressed ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.08)', transform: [{ scale: pressed ? 0.96 : 1 }] })}
                >
                  <Figure to={s.n} color="#fff" size={28} />
                  <AppText variant="caption" style={{ color: theme.colors.onDark }}>{s.label}</AppText>
                </Pressable>
              </FadeInUp>
            ))}
          </View>

          {urgent ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Review the most urgent quotation"
              onPress={() => {
                haptic.tap();
                go(`/quote/${urgent.id}`);
              }}
              style={({ pressed }) => ({ borderRadius: 24, padding: 12, backgroundColor: '#fff', gap: 12, transform: [{ scale: pressed ? 0.98 : 1 }] })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <ProductArt kind={urgent.product.kind} size={52} />
                <View style={{ flex: 1 }}>
                  <AppText style={{ fontFamily: DISPLAY, fontSize: 17, lineHeight: 22 }} numberOfLines={1}>
                    {urgent.product.name.split(',')[0]} · {urgent.qty} MT
                  </AppText>
                  <AppText variant="caption" style={{ color: theme.colors.danger, fontWeight: '700' }}>{t('home.expires')} {urgent.left}</AppText>
                </View>
                <View style={{ height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: theme.colors.primary, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <AppText variant="label" style={{ color: '#fff' }}>{t('home.review')}</AppText>
                  <Icon name="next" size={16} color="#fff" />
                </View>
              </View>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.colors.primarySoft, overflow: 'hidden' }}>
                <View style={{ width: `${Math.round(urgent.used * 100)}%`, height: 6, borderRadius: 3, backgroundColor: theme.colors.accent }} />
              </View>
            </Pressable>
          ) : null}
        </Surface>
      </Animated.View>

      {/* Live shipment */}
      {live ? (
        <Surface onPress={() => go(`/order/${live.id}`)} accessibilityLabel={`Track order ${live.id}`} style={{ gap: 14, padding: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <LiveDot color={theme.colors.leaf} />
              <AppText variant="caption" style={{ fontWeight: '800', letterSpacing: 1, color: theme.colors.primary }}>
                {live.id} · {t('home.onWater')}
              </AppText>
            </View>
            <Chip label={`${t('home.eta')} ${live.eta}`} tone="gold" />
          </View>
          <RouteLine progress={live.progress} light />
        </Surface>
      ) : null}

      {/* Crops */}
      <SectionHead title={t('home.crops')} action={t('home.allProducts')} onAction={() => go('/explore')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
        {CROPS.map((c, i) => {
          const items = PRODUCTS.filter((p) => p.category === c.label);
          const from = items.length ? Math.min(...items.map((p) => p.priceFrom)) : null;
          return (
            <FadeInUp key={c.label} index={i + 3}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${c.label}, ${items.length} listings`}
                onPress={() => {
                  haptic.select();
                  go('/explore');
                }}
                style={({ pressed }) => ({ width: 140, height: 156, borderRadius: 28, backgroundColor: c.bg, padding: 16, justifyContent: 'space-between', transform: [{ scale: pressed ? 0.95 : 1 }] })}
              >
                <Float amp={5} delay={i * 350}>
                  <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 28 }}>{c.emoji}</Text>
                  </View>
                </Float>
                <View>
                  <AppText style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 26, color: c.ink }}>{t(`crop.${c.label}` as 'crop.Rice')}</AppText>
                  <AppText variant="caption" style={{ color: c.ink, fontWeight: '700', opacity: 0.75 }}>{from === null ? '—' : `${t('home.from')} ${money(from)}`}</AppText>
                </View>
              </Pressable>
            </FadeInUp>
          );
        })}
      </ScrollView>

      {/* Featured */}
      <SectionHead title={t('home.worth')} action={t('home.seeAll')} onAction={() => go('/explore')} />
      <FeaturedCarousel products={PRODUCTS} onOpen={(id) => go(`/product/${id}`)} />

      {/* Price board */}
      <SectionHead title={t('pb.title')} action={t('home.seeAll')} onAction={() => go('/prices')} />
      <Surface onPress={() => go('/prices')} accessibilityLabel={t('pb.openFull')} style={{ padding: 8, gap: 2 }}>
        {HOME_BOARD.map((m, i) => {
          const change = changeOf(m, 7);
          const color = change >= 0 ? theme.colors.leaf : theme.colors.danger;
          return (
            <View
              key={m.id}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 8, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: '#EEEDE4' }}
            >
              <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: m.tint, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 24 }}>{m.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <AppText style={{ fontFamily: DISPLAY, fontSize: 16, lineHeight: 21 }} numberOfLines={1}>{m.label}</AppText>
                <AppText variant="caption" muted numberOfLines={1}>{m.grade}</AppText>
              </View>
              <LineChart data={HOME_SERIES[i]!} width={58} height={32} color={color} area={false} strokeWidth={2} delay={500 + i * 140} />
              <View style={{ width: 82, alignItems: 'flex-end', gap: 4 }}>
                <Figure to={m.price} color={theme.colors.text} size={18} format={money} />
                <ChangePill value={change} compact />
              </View>
            </View>
          );
        })}
        <View style={{ marginTop: 4, height: 46, borderRadius: 23, backgroundColor: theme.colors.primarySoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <AppText variant="label" style={{ color: theme.colors.primary, fontSize: 14 }}>{t('pb.openFull')}</AppText>
          <Icon name="next" size={16} color={theme.colors.primary} />
        </View>
      </Surface>
      <AppText variant="caption" muted style={{ textAlign: 'center' }}>
        {t('pb.note', { c: currency })}
      </AppText>
    </Page>
  );
}
