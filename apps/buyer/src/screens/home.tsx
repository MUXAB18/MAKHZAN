import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { AppText, Icon, ProductArt, theme, useSessionStore } from '@makhzan/mobile-core';
import { Page } from '../components/Page';
import { ORDERS, PRODUCTS, QUOTES, money, type Product } from '../data/sample';
import { RouteLine } from './orders';

const INK = theme.colors.text;
const RULE = '#DAD7C8';
const TABULAR = { fontVariant: ['tabular-nums' as const] };

const CATEGORY_BLOCKS = [
  { label: 'Rice', emoji: '🌾', bg: '#EAD99A', height: 168 },
  { label: 'Fruit', emoji: '🥭', bg: '#F2B872', height: 208 },
  { label: 'Spices', emoji: '🌶️', bg: '#E9A08F', height: 208 },
  { label: 'Citrus', emoji: '🍊', bg: '#F0D36A', height: 168 },
] as const;

/** Seven-day price history per commodity (indicative), drawn as a bar sparkline. */
const BOARD = [
  { label: 'Basmati 1121', price: 1185, change: 2.4, trend: [5, 5, 6, 5, 7, 7, 8] },
  { label: 'Sindhri mango', price: 980, change: -1.1, trend: [8, 7, 7, 6, 7, 6, 6] },
  { label: 'Red chilli', price: 2200, change: 0.6, trend: [5, 6, 5, 6, 6, 7, 6] },
  { label: 'Kinnow citrus', price: 640, change: 3.2, trend: [3, 4, 4, 5, 5, 6, 7] },
] as const;

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

const display = (size: number, extra: object = {}) => ({
  fontFamily: theme.fonts.display,
  fontSize: size,
  lineHeight: Math.round(size * 1.08),
  letterSpacing: -size * 0.02,
  ...extra,
});

/** Number that counts up once on mount. */
function Figure({ to, color }: { to: number; color: string }) {
  const [v] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = v.addListener(({ value }) => setShown(Math.round(value)));
    Animated.timing(v, { toValue: to, duration: 900, delay: 350, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => v.removeListener(id);
  }, [v, to]);
  return <Text style={{ ...display(58), ...TABULAR, color }}>{shown}</Text>;
}

function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', borderBottomWidth: 2, borderBottomColor: INK, paddingBottom: 8 }}>
      <AppText accessibilityRole="header" style={display(24)}>{title}</AppText>
      {action ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10}>
          <AppText variant="label" style={{ color: theme.colors.primary, fontSize: 14 }}>{action} →</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

function Spark({ data, up }: { data: readonly number[]; up: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 26 }}>
      {data.map((n, i) => (
        <View key={i} style={{ width: 5, height: n * 3, borderRadius: 1, backgroundColor: i === data.length - 1 ? (up ? theme.colors.leaf : theme.colors.danger) : '#CFCDBE' }} />
      ))}
    </View>
  );
}

function LeadProduct({ p, onPress }: { p: Product; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={p.name} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
      <View style={{ height: 230, borderRadius: 6, overflow: 'hidden' }}>
        <ProductArt kind={p.kind} />
        <View style={{ position: 'absolute', left: 0, bottom: 0, backgroundColor: INK, paddingHorizontal: 14, paddingVertical: 8 }}>
          <AppText variant="caption" style={{ color: '#fff', fontWeight: '700', letterSpacing: 1 }}>
            {p.tag ? p.tag.toUpperCase() : 'FEATURED'}
          </AppText>
        </View>
      </View>
      <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 16 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <AppText style={display(24)} numberOfLines={2}>{p.name.split(',')[0]}</AppText>
          <AppText variant="caption" muted>{p.supplier} · {p.city} · MOQ {p.moq} MT</AppText>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <AppText style={{ ...display(28), ...TABULAR, color: theme.colors.primary }}>{money(p.priceFrom)}</AppText>
          <AppText variant="caption" muted>per MT</AppText>
        </View>
      </View>
    </Pressable>
  );
}

function ProductRow({ p, onPress, last }: { p: Product; onPress: () => void; last: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={p.name} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: RULE, opacity: pressed ? 0.7 : 1 })}>
      <ProductArt kind={p.kind} size={58} style={{ borderRadius: 6 }} />
      <View style={{ flex: 1 }}>
        <AppText variant="label" numberOfLines={1} style={{ fontSize: 16 }}>{p.name.split(',')[0]}</AppText>
        <AppText variant="caption" muted numberOfLines={1}>{p.supplier} · {p.leadTime}</AppText>
      </View>
      <AppText style={{ ...display(20), ...TABULAR }}>{money(p.priceFrom)}</AppText>
    </Pressable>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const user = useSessionStore((s) => s.user);
  const name = user?.email?.split('@')[0] ?? 'there';
  const go = (path: string) => router.push(path as never);

  const ready = QUOTES.filter((q) => q.status === 'ready');
  const inTransit = ORDERS.filter((o) => o.status === 'In transit');
  const delivered = ORDERS.filter((o) => o.status === 'Delivered');
  const urgent = ready.find((q) => q.urgent) ?? ready[0];
  const live = inTransit[0];
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const [lead, ...rest] = PRODUCTS;

  return (
    <Page>
      {/* Masthead */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <AppText style={{ ...display(15), letterSpacing: 3, color: theme.colors.primary }}>MAKHZAN</AppText>
          <AppText variant="caption" muted style={{ marginTop: 2 }}>{today.toUpperCase()}</AppText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Messages" onPress={() => go('/messages')} hitSlop={10}>
            <Icon name="chat" size={26} color={INK} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Notifications, 3 unread" onPress={() => go('/notifications')} hitSlop={10}>
            <Icon name="bell" size={26} color={INK} />
            <View style={{ position: 'absolute', top: -5, right: -7, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.colors.accentInk }}>3</Text>
            </View>
          </Pressable>
        </View>
      </View>

      {/* Editorial headline */}
      <View style={{ gap: 10, marginTop: 4 }}>
        <Text style={{ ...display(46), color: INK }}>
          {greeting()},{'\n'}
          <Text style={{ color: theme.colors.leaf }}>{name}.</Text>
        </Text>
        <AppText style={{ fontSize: 16, lineHeight: 24, color: theme.colors.textMuted }}>
          <AppText style={{ fontWeight: '700', color: INK }}>{ready.length} quotes</AppText> need your answer
          {live ? (
            <>
              {' '}and <AppText style={{ fontWeight: '700', color: INK }}>{live.id}</AppText> lands {live.eta}.
            </>
          ) : '.'}
        </AppText>
      </View>

      {/* Search */}
      <Pressable accessibilityRole="search" accessibilityLabel="Search products" onPress={() => go('/explore')} style={({ pressed }) => ({ height: 56, borderRadius: 8, borderWidth: 2, borderColor: INK, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12, backgroundColor: pressed ? theme.colors.primarySoft : 'transparent' })}>
        <Icon name="search" size={22} color={INK} />
        <AppText style={{ flex: 1, color: theme.colors.textMuted, fontSize: 16 }}>Search 1121 Basmati, Sindhri…</AppText>
        <AppText variant="label" style={{ color: theme.colors.primary }}>Filters</AppText>
      </Pressable>

      {/* The desk: one ledger instead of separate cards */}
      <View style={{ marginHorizontal: -20, backgroundColor: theme.colors.primary, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 22 }}>
        <AppText variant="caption" style={{ color: theme.colors.accent, fontWeight: '800', letterSpacing: 2 }}>YOUR DESK</AppText>
        <View style={{ flexDirection: 'row', marginTop: 12 }}>
          {[
            { n: ready.length, label: 'Quotes\nto answer', color: theme.colors.accent },
            { n: inTransit.length, label: 'Orders\nin transit', color: '#fff' },
            { n: delivered.length, label: 'Delivered\nthis month', color: '#fff' },
          ].map((s, i) => (
            <View key={s.label} style={{ flex: 1, paddingLeft: i === 0 ? 0 : 16, borderLeftWidth: i === 0 ? 0 : 1, borderLeftColor: 'rgba(255,255,255,0.18)' }}>
              <Figure to={s.n} color={s.color} />
              <AppText variant="caption" style={{ color: theme.colors.onDark, marginTop: 2 }}>{s.label}</AppText>
            </View>
          ))}
        </View>

        {urgent ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Review the most urgent quotation" onPress={() => go(`/quote/${urgent.id}`)} style={({ pressed }) => ({ marginTop: 22, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.18)', opacity: pressed ? 0.8 : 1 })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <ProductArt kind={urgent.product.kind} size={48} style={{ borderRadius: 6 }} />
              <View style={{ flex: 1 }}>
                <AppText variant="label" style={{ color: '#fff' }} numberOfLines={1}>{urgent.product.name.split(',')[0]} · {urgent.qty} MT</AppText>
                <AppText variant="caption" style={{ color: theme.colors.accent, fontWeight: '700' }}>{urgent.left}</AppText>
              </View>
              <View style={{ height: 44, paddingHorizontal: 18, borderRadius: 4, backgroundColor: theme.colors.accent, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <AppText style={{ color: theme.colors.accentInk, fontWeight: '800' }}>Review</AppText>
                <Icon name="next" size={16} color={theme.colors.accentInk} />
              </View>
            </View>
            <View style={{ marginTop: 14, height: 4, backgroundColor: 'rgba(255,255,255,0.15)' }}>
              <View style={{ width: `${Math.round(urgent.used * 100)}%`, height: 4, backgroundColor: theme.colors.accent }} />
            </View>
          </Pressable>
        ) : null}
      </View>

      {/* Shipment strip */}
      {live ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Track order ${live.id}`} onPress={() => go(`/order/${live.id}`)} style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <AppText style={display(20)}>On the water · {live.id}</AppText>
            <AppText variant="caption" muted>ETA {live.eta}</AppText>
          </View>
          <RouteLine progress={live.progress} light />
        </Pressable>
      ) : null}

      {/* Categories: a staggered mosaic */}
      <View style={{ gap: 14 }}>
        <SectionHead title="Browse by crop" action="All products" onAction={() => go('/explore')} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {[[0, 1], [3, 2]].map((col, ci) => (
            <View key={ci} style={{ flex: 1, gap: 12 }}>
              {col.map((idx) => {
                const c = CATEGORY_BLOCKS[idx]!;
                const count = PRODUCTS.filter((p) => p.category === c.label).length;
                return (
                  <Pressable key={c.label} accessibilityRole="button" accessibilityLabel={`${c.label}, ${count} listings`} onPress={() => go('/explore')} style={({ pressed }) => ({ height: c.height, borderRadius: 6, backgroundColor: c.bg, padding: 14, overflow: 'hidden', justifyContent: 'space-between', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                    <Text style={{ position: 'absolute', right: -14, bottom: -16, fontSize: 92, transform: [{ rotate: '-14deg' }] }}>{c.emoji}</Text>
                    <AppText variant="caption" style={{ fontWeight: '800', letterSpacing: 1.5, color: INK }}>{String(count).padStart(2, '0')}</AppText>
                    <AppText style={display(28, { color: INK })}>{c.label}</AppText>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      {/* Featured: one lead, then a ruled list */}
      <View style={{ gap: 14 }}>
        <SectionHead title="Worth a look" action="See all" onAction={() => go('/explore')} />
        {lead ? <LeadProduct p={lead} onPress={() => go(`/product/${lead.id}`)} /> : null}
        <View>
          {rest.map((p, i) => (
            <ProductRow key={p.id} p={p} last={i === rest.length - 1} onPress={() => go(`/product/${p.id}`)} />
          ))}
        </View>
      </View>

      {/* Price board */}
      <View style={{ gap: 4 }}>
        <SectionHead title="Price board" />
        <View style={{ flexDirection: 'row', paddingVertical: 8 }}>
          <AppText variant="caption" muted style={{ flex: 1, fontWeight: '700', letterSpacing: 1 }}>COMMODITY</AppText>
          <AppText variant="caption" muted style={{ width: 70, fontWeight: '700', letterSpacing: 1 }}>7 DAYS</AppText>
          <AppText variant="caption" muted style={{ width: 92, textAlign: 'right', fontWeight: '700', letterSpacing: 1 }}>USD / MT</AppText>
        </View>
        {BOARD.map((m) => {
          const up = m.change >= 0;
          return (
            <View key={m.label} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: RULE }}>
              <AppText variant="label" style={{ flex: 1 }}>{m.label}</AppText>
              <View style={{ width: 70 }}>
                <Spark data={m.trend} up={up} />
              </View>
              <View style={{ width: 92, alignItems: 'flex-end' }}>
                <AppText style={{ ...display(19), ...TABULAR }}>{money(m.price)}</AppText>
                <AppText variant="caption" style={{ fontWeight: '800', color: up ? theme.colors.success : theme.colors.danger }}>
                  {up ? '+' : '−'}{Math.abs(m.change)}%
                </AppText>
              </View>
            </View>
          );
        })}
        <AppText variant="caption" muted style={{ marginTop: 8 }}>Indicative prices from recent supplier quotes.</AppText>
      </View>
    </Page>
  );
}
