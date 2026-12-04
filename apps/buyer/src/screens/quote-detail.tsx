import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Animated, Pressable, View } from 'react-native';
import {
  AppText,
  Avatar,
  Chip,
  FloatingBar,
  Icon,
  ProductArt,
  Surface,
  theme,
  useGrow,
} from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { Page } from '../components/Page';
import { QUOTES, money } from '../data/sample';
import { useCurrency } from '../state/prefs';

const INCLUDED = ['Sea freight to Jebel Ali', 'Marine cargo insurance', 'Quality inspection report', 'Export documents'];

function TimeBar({ used }: { used: number }) {
  const grow = useGrow(used);
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
      <Animated.View style={{ height: 8, borderRadius: 4, backgroundColor: theme.colors.accent, width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

function Line({ k, v, strong, last }: { k: string; v: string; strong?: boolean; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: '#EEEDE4' }}>
      <AppText variant="label" muted={!strong} style={strong ? { fontSize: 16 } : undefined}>{k}</AppText>
      <AppText style={strong ? { fontFamily: theme.fonts.display, fontSize: 22, color: theme.colors.primary } : { fontWeight: '600' }}>{v}</AppText>
    </View>
  );
}

export default function QuoteDetailScreen() {
  useCurrency();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = QUOTES.find((x) => x.id === id && x.status === 'ready') ?? QUOTES[0]!;
  const router = useRouter();
  const go = (path: string) => router.push(path as never);

  const goods = q.qty * q.product.priceFrom;
  const extras = q.total - goods;
  const freight = Math.round(extras * 0.8);
  const insurance = extras - freight;
  const advance = Math.round(q.total * 0.3);

  const accept = () =>
    Alert.alert('Accept this offer?', `You are agreeing to buy ${q.qty} MT for ${money(q.total)}. The supplier will confirm your order.`, [
      { text: 'Not yet', style: 'cancel' },
      { text: 'Accept offer', onPress: () => router.replace('/orders' as never) },
    ]);
  const decline = () =>
    Alert.alert('Decline this offer?', 'The supplier will be told you are not going ahead.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Decline', style: 'destructive', onPress: () => router.back() },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Page bottomSpace={150}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <BackButton />
          <Chip label={q.left} tone="gold" />
        </View>

        <Surface dark style={{ padding: 22, gap: 6, overflow: 'hidden', borderRadius: 32 }}>
          <View style={{ position: 'absolute', right: -50, top: -60, width: 230, height: 230, borderRadius: 115, backgroundColor: theme.colors.primaryRaised }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <ProductArt kind={q.product.kind} size={48} />
            <View style={{ flex: 1 }}>
              <AppText variant="label" style={{ color: '#fff' }} numberOfLines={1}>{q.product.name.split(',')[0]}</AppText>
              <AppText variant="caption" style={{ color: theme.colors.onDark }}>{q.qty} MT · {q.terms} Jebel Ali</AppText>
            </View>
          </View>
          <AppText variant="caption" style={{ marginTop: 10, color: '#A9C9B8', fontWeight: '700', letterSpacing: 1.2 }}>TOTAL OFFER</AppText>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 52, lineHeight: 58, color: '#fff' }}>{money(q.total)}</AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppText variant="caption" style={{ color: theme.colors.onDark }}>{money(q.product.priceFrom)} per MT</AppText>
            <View style={{ height: 24, paddingHorizontal: 10, borderRadius: 12, backgroundColor: 'rgba(224,176,74,0.22)', justifyContent: 'center' }}>
              <AppText variant="caption" style={{ color: theme.colors.accent, fontWeight: '700' }}>3% below market</AppText>
            </View>
          </View>
          <View style={{ marginTop: 14, gap: 6 }}>
            <TimeBar used={q.used} />
            <AppText variant="caption" style={{ color: theme.colors.onDark }}>Offer valid for 7 days · {q.left}</AppText>
          </View>
        </Surface>

        <Surface style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
          <Avatar initials={q.product.initials} size={50} />
          <View style={{ flex: 1 }}>
            <AppText variant="label" style={{ fontSize: 16 }}>{q.product.supplier}</AppText>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Icon name="shield" size={14} filled color={theme.colors.leaf} />
              <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '600' }}>Verified · {q.product.city}</AppText>
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Message supplier" onPress={() => go('/messages')} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="chat" size={21} color={theme.colors.primary} />
          </Pressable>
        </Surface>

        <View>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, marginBottom: 10 }} accessibilityRole="header">Offer breakdown</AppText>
          <Surface style={{ paddingVertical: 2 }}>
            <Line k={`Goods (${q.qty} MT)`} v={money(goods)} />
            <Line k="Freight to Jebel Ali" v={money(freight)} />
            <Line k="Insurance" v={money(insurance)} />
            <Line k="Total" v={money(q.total)} strong last />
          </Surface>
        </View>

        <View>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, marginBottom: 10 }} accessibilityRole="header">Payment and delivery</AppText>
          <Surface style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1, padding: 12, borderRadius: 18, backgroundColor: theme.colors.primarySoft }}>
                <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '700' }}>ON ACCEPTING · 30%</AppText>
                <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, lineHeight: 28, color: theme.colors.primary }}>{money(advance)}</AppText>
              </View>
              <View style={{ flex: 1, padding: 12, borderRadius: 18, backgroundColor: theme.colors.accentSoft }}>
                <AppText variant="caption" style={{ color: theme.colors.accentInk, fontWeight: '700' }}>ON B/L · 70%</AppText>
                <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, lineHeight: 28, color: theme.colors.accentInk }}>{money(q.total - advance)}</AppText>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icon name="time" size={20} color={theme.colors.primary} />
                <View><AppText variant="caption" muted>Ready to ship</AppText><AppText variant="label">18 Jan 2027</AppText></View>
              </View>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icon name="ship" size={20} color={theme.colors.primary} />
                <View><AppText variant="caption" muted>Route</AppText><AppText variant="label">Karachi – Jebel Ali</AppText></View>
              </View>
            </View>
          </Surface>
        </View>

        <View>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, marginBottom: 10 }} accessibilityRole="header">What is included</AppText>
          <Surface style={{ gap: 12 }}>
            {INCLUDED.map((t) => (
              <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="check" size={14} color="#fff" />
                </View>
                <AppText>{t}</AppText>
              </View>
            ))}
          </Surface>
        </View>

        <Pressable accessibilityRole="button" onPress={() => go('/messages')} style={{ height: 54, borderRadius: 27, borderWidth: 1.5, borderColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
          <Icon name="chat" size={20} color={theme.colors.primary} />
          <AppText variant="label" style={{ color: theme.colors.primary }}>Ask or negotiate</AppText>
        </Pressable>
      </Page>

      <FloatingBar>
        <Pressable accessibilityRole="button" onPress={decline} style={{ width: 112, height: 56, borderRadius: 28, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center' }}>
          <AppText variant="label" style={{ fontSize: 15 }}>Decline</AppText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={accept} style={{ flex: 1, height: 56, borderRadius: 28, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
          <Icon name="check" size={20} color="#fff" />
          <AppText style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Accept offer</AppText>
        </Pressable>
      </FloatingBar>
    </View>
  );
}
